import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  authenticateAdmin,
  checkRateLimit,
  claimFirstRunAdmin,
  getAdminAuthMode,
  hashPassword,
  issueAdminToken,
  requireAdmin,
  requireRole,
  resetRateLimit,
} from './server/auth.ts';
import {
  db,
  getOrderHistory,
  getSiteSettings,
  hydrateOrderRow,
  initDatabase,
  mapCategoryRow,
  mapDiscountRow,
  mapProductRow,
  normalizePhone,
  normalizePhoneDigits,
  UPLOADS_DIR,
} from './server/db.ts';
import type {
  AdminRole,
  OrderItemRecord,
  OrderStatus,
  ProductSizeOption,
} from './src/types/store.ts';

dotenv.config();
initDatabase();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_AVAILABILITY = new Set(['in_stock', 'low_stock', 'out_of_stock', 'upon_request']);
const ALLOWED_ORDER_STATUS = new Set<OrderStatus>([
  'NEW',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);
const ALLOWED_REVIEW_STATUS = new Set(['pending', 'approved', 'rejected']);
const ALLOWED_ADMIN_ROLES = new Set<AdminRole>(['super_admin', 'manager', 'staff']);

function isSafeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/') || trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return base || `item-${crypto.randomBytes(4).toString('hex')}`;
}

function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function computeDiscount(codeInput: string, subtotal: number): {
  valid: boolean;
  code: string;
  discountAmount: number;
  discountId: number | null;
  error?: string;
} {
  const code = codeInput.trim().toUpperCase().slice(0, 40);
  if (!code) {
    return { valid: true, code: '', discountAmount: 0, discountId: null };
  }
  const row = db
    .prepare('SELECT * FROM discounts WHERE UPPER(code) = ? AND is_active = 1')
    .get(code) as Record<string, unknown> | undefined;
  if (!row) {
    return { valid: false, code, discountAmount: 0, discountId: null, error: 'Discount code is invalid or inactive.' };
  }
  const discount = mapDiscountRow(row);
  if (subtotal < discount.min_order_jod) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      discountId: null,
      error: `Minimum order of ${discount.min_order_jod.toFixed(2)} JOD required for ${discount.code}.`,
    };
  }
  let amount = 0;
  if (discount.type === 'percent') {
    amount = Number(((subtotal * Math.min(100, Math.max(0, discount.value))) / 100).toFixed(2));
  } else {
    amount = Number(Math.min(subtotal, Math.max(0, discount.value)).toFixed(2));
  }
  return { valid: true, code: discount.code, discountAmount: amount, discountId: discount.id };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  // Securely serve uploaded product/CMS images with path confinement
  app.get('/uploads/:filename', (req, res) => {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) {
      res.status(400).send('Invalid file name');
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).send('Forbidden');
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // =========================================================================
  // SEO: robots.txt & dynamic sitemap.xml
  // =========================================================================
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const staticPaths = [
      '/',
      '/shop',
      '/track-order',
      '/about',
      '/contact',
      '/privacy-policy',
      '/shipping-policy',
      '/return-policy',
    ];
    const categories = db.prepare('SELECT slug FROM categories WHERE is_active = 1').all() as {
      slug: string;
    }[];
    const products = db
      .prepare('SELECT slug, updated_at FROM products WHERE is_active = 1')
      .all() as { slug: string; updated_at: string }[];

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc></url>`),
      ...categories.map((c) => `<url><loc>${baseUrl}/category/${encodeURIComponent(c.slug)}</loc></url>`),
      ...products.map(
        (p) =>
          `<url><loc>${baseUrl}/product/${encodeURIComponent(p.slug)}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`
      ),
    ];

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
      );
  });

  // =========================================================================
  // PUBLIC STOREFRONT API
  // =========================================================================
  app.get('/api/bootstrap', (_req, res) => {
    const catRows = db
      .prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC')
      .all() as Record<string, unknown>[];
    const categories = catRows.map(mapCategoryRow);
    const settings = getSiteSettings();
    const reviewRows = db
      .prepare("SELECT * FROM reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 30")
      .all() as Record<string, unknown>[];
    const approvedReviews = reviewRows.map((r) => ({
      id: Number(r.id),
      customer_name: String(r.customer_name),
      rating: Number(r.rating),
      comment_ar: String(r.comment_ar || ''),
      comment_en: String(r.comment_en || ''),
      product_id: r.product_id ? Number(r.product_id) : null,
      is_verified: Boolean(r.is_verified),
      status: String(r.status),
      created_at: String(r.created_at),
    }));

    const activeDemoDiscounts = db
      .prepare('SELECT code, description_ar, description_en, type, value, min_order_jod FROM discounts WHERE is_active = 1 AND is_demo = 1')
      .all();

    res.json({ categories, settings, approvedReviews, activeDemoDiscounts });
  });

  app.get('/api/products', (req, res) => {
    const search = cleanStr(req.query.search, 120);
    const category = cleanStr(req.query.category, 80);
    const subcategory = cleanStr(req.query.subcategory, 80);
    const family = cleanStr(req.query.family, 80);
    const size = cleanStr(req.query.size, 40);
    const availability = cleanStr(req.query.availability, 40);
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const bestseller = req.query.bestseller === '1' || req.query.bestseller === 'true';
    const promotional = req.query.promotional === '1' || req.query.promotional === 'true';
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
    const sort = cleanStr(req.query.sort, 30);

    const conditions: string[] = ['is_active = 1'];
    const params: unknown[] = [];

    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        '(name_ar LIKE ? OR name_en LIKE ? OR description_ar LIKE ? OR description_en LIKE ? OR fragrance_family_ar LIKE ? OR fragrance_family_en LIKE ? OR subcategory_ar LIKE ? OR subcategory_en LIKE ?)'
      );
      params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }
    if (category) {
      conditions.push('category_slug = ?');
      params.push(category);
    }
    if (subcategory) {
      conditions.push('(subcategory_ar = ? OR subcategory_en = ?)');
      params.push(subcategory, subcategory);
    }
    if (family) {
      conditions.push('(fragrance_family_ar = ? OR fragrance_family_en = ?)');
      params.push(family, family);
    }
    if (availability && ALLOWED_AVAILABILITY.has(availability)) {
      conditions.push('availability_status = ?');
      params.push(availability);
    }
    if (featured) conditions.push('is_featured = 1');
    if (bestseller) conditions.push('is_bestseller = 1');
    if (promotional) conditions.push('is_promotional = 1');
    if (minPrice !== null && Number.isFinite(minPrice) && minPrice >= 0) {
      conditions.push('price_jod >= ?');
      params.push(minPrice);
    }
    if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice >= 0) {
      conditions.push('price_jod <= ?');
      params.push(maxPrice);
    }

    let orderClause = 'ORDER BY created_at DESC, id DESC';
    if (sort === 'price_asc') orderClause = 'ORDER BY price_jod ASC, id DESC';
    else if (sort === 'price_desc') orderClause = 'ORDER BY price_jod DESC, id DESC';
    else if (sort === 'popularity') orderClause = 'ORDER BY is_bestseller DESC, views_count DESC, id DESC';

    const rows = db
      .prepare(`SELECT * FROM products WHERE ${conditions.join(' AND ')} ${orderClause}`)
      .all(...params) as Record<string, unknown>[];

    let products = rows.map(mapProductRow);
    if (size) {
      const sizeLower = size.toLowerCase();
      products = products.filter(
        (p) =>
          p.volume_label.toLowerCase().includes(sizeLower) ||
          p.sizes.some((s) => s.label.toLowerCase() === sizeLower)
      );
    }

    res.json({ products });
  });

  app.get('/api/products/:slug', (req, res) => {
    const slug = cleanStr(req.params.slug, 120);
    const row = db
      .prepare('SELECT * FROM products WHERE slug = ? AND is_active = 1')
      .get(slug) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    db.prepare('UPDATE products SET views_count = views_count + 1 WHERE id = ?').run(row.id);
    const product = mapProductRow({ ...row, views_count: Number(row.views_count || 0) + 1 });

    const relatedRows = db
      .prepare(
        'SELECT * FROM products WHERE category_slug = ? AND id != ? AND is_active = 1 ORDER BY is_featured DESC, id DESC LIMIT 4'
      )
      .all(product.category_slug, product.id) as Record<string, unknown>[];

    res.json({ product, related: relatedRows.map(mapProductRow) });
  });

  // Server-side Discount Code Validation
  app.post('/api/discounts/validate', (req, res) => {
    const code = cleanStr(req.body?.code, 40);
    const subtotal = Math.max(0, Number(req.body?.subtotal || 0));
    const check = computeDiscount(code, subtotal);
    if (!check.valid || !check.code) {
      res.status(400).json({ error: check.error || 'Invalid discount code.' });
      return;
    }
    res.json({
      code: check.code,
      discount_amount_jod: check.discountAmount,
    });
  });

  // Direct Website Order Submission (Server-Side Price/Total Calculation + Duplicate Prevention)
  app.post('/api/orders', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`order:${ip}`, 25, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many order submissions. Please wait a few minutes.' });
      return;
    }

    const customerName = cleanStr(req.body?.customer_name, 120);
    const customerPhone = cleanStr(req.body?.customer_phone, 40);
    const city = cleanStr(req.body?.city, 100);
    const area = cleanStr(req.body?.area, 120);
    const deliveryAddress = cleanStr(req.body?.delivery_address, 400);
    const notes = cleanStr(req.body?.notes, 500);
    const discountCodeInput = cleanStr(req.body?.discount_code, 40);
    const idempotencyKey = cleanStr(req.body?.idempotency_key, 80) || null;
    const paymentMethod = req.body?.payment_method === 'cash_on_delivery' ? 'cash_on_delivery' : 'cash_on_delivery';
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    // Prevent duplicate order submission using idempotency key
    if (idempotencyKey) {
      const existingOrder = db
        .prepare('SELECT * FROM orders WHERE idempotency_key = ?')
        .get(idempotencyKey) as Record<string, unknown> | undefined;
      if (existingOrder) {
        res.status(200).json({
          order: hydrateOrderRow(existingOrder, true),
          duplicate: true,
        });
        return;
      }
    }

    const settings = getSiteSettings();
    if (!settings.contact.cod_enabled) {
      res.status(400).json({ error: 'Cash on Delivery is currently disabled by store administration.' });
      return;
    }

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!/^[+\d\s()-]{7,25}$/.test(customerPhone)) {
      res.status(400).json({ error: 'Please provide a valid phone number.' });
      return;
    }
    if (city.length < 2) {
      res.status(400).json({ error: 'Please provide your city.' });
      return;
    }
    if (area.length < 2) {
      res.status(400).json({ error: 'Please provide your area / neighborhood.' });
      return;
    }
    if (deliveryAddress.length < 4) {
      res.status(400).json({ error: 'Please provide a detailed delivery address.' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Cart must contain between 1 and 50 items.' });
      return;
    }

    // Server-side authoritative pricing & stock validation
    const verifiedItems: (OrderItemRecord & { matchedSizeIndex: number; trackStock: boolean })[] = [];
    let subtotal = 0;

    for (const item of rawItems) {
      const productId = Number(item?.productId);
      const qty = Math.floor(Number(item?.quantity));
      const size = cleanStr(item?.size, 60);

      if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(qty) || qty <= 0 || qty > 99) {
        res.status(400).json({ error: 'Invalid item or quantity in cart.' });
        return;
      }

      const productRow = db
        .prepare('SELECT * FROM products WHERE id = ? AND is_active = 1')
        .get(productId) as Record<string, unknown> | undefined;
      if (!productRow) {
        res.status(400).json({ error: `Product #${productId} is no longer available.` });
        return;
      }

      const product = mapProductRow(productRow);
      if (product.availability_status === 'out_of_stock') {
        res.status(400).json({ error: `${product.name_en} is currently out of stock.` });
        return;
      }

      const matchedSizeIndex = product.sizes.findIndex((s) => s.label === size);
      const matchedSize = matchedSizeIndex >= 0 ? product.sizes[matchedSizeIndex] : null;
      const unitPrice = matchedSize ? matchedSize.price_jod : product.price_jod;
      const availableStock = matchedSize ? matchedSize.stock : product.stock;

      if (product.availability_status !== 'upon_request' && availableStock < qty) {
        res.status(400).json({
          error: `Requested quantity (${qty}) exceeds available stock (${availableStock}) for ${product.name_en}.`,
        });
        return;
      }

      const lineTotal = Number((unitPrice * qty).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));

      verifiedItems.push({
        productId: product.id,
        name_ar: product.name_ar,
        name_en: product.name_en,
        image: product.images[0] || '',
        size: size || product.volume_label || 'Standard',
        quantity: qty,
        unit_price_jod: unitPrice,
        line_total_jod: lineTotal,
        matchedSizeIndex,
        trackStock: product.availability_status !== 'upon_request',
      });
    }

    // Server-side discount calculation
    const discountCheck = computeDiscount(discountCodeInput, subtotal);
    if (!discountCheck.valid) {
      res.status(400).json({ error: discountCheck.error });
      return;
    }
    const discountAmount = discountCheck.discountAmount;
    const discountedSubtotal = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));

    // Server-side delivery fee calculation
    let deliveryFee = Number(settings.contact.delivery_fee_jod || 0);
    if (
      settings.contact.free_delivery_threshold_jod !== null &&
      settings.contact.free_delivery_threshold_jod > 0 &&
      discountedSubtotal >= settings.contact.free_delivery_threshold_jod
    ) {
      deliveryFee = 0;
    }
    const total = Number((discountedSubtotal + deliveryFee).toFixed(2));

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const orderNumber = `ALM-${dateStamp}-${suffix}`;
    const isoNow = now.toISOString();
    const normalizedPhone = normalizePhone(customerPhone);
    const phoneKey = normalizePhoneDigits(customerPhone);

    const createdOrderId = db.transaction(() => {
      // 1. Upsert Customer
      const existingCustomer = db
        .prepare('SELECT id FROM customers WHERE phone_key = ?')
        .get(phoneKey) as { id: number } | undefined;

      let customerId: number;
      if (existingCustomer) {
        customerId = existingCustomer.id;
        db.prepare(
          `UPDATE customers SET full_name = ?, phone = ?, city = ?, area = ?, address = ?, updated_at = ? WHERE id = ?`
        ).run(customerName, normalizedPhone, city, area, deliveryAddress, isoNow, customerId);
      } else {
        const cRes = db
          .prepare(
            `INSERT INTO customers (full_name, phone, phone_key, city, area, address, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(customerName, normalizedPhone, phoneKey, city, area, deliveryAddress, isoNow, isoNow);
        customerId = Number(cRes.lastInsertRowid);
      }

      // 2. Create Order with initial status NEW
      const orderRes = db
        .prepare(
          `INSERT INTO orders (
            order_number, idempotency_key, customer_id, customer_name, customer_phone,
            city, area, delivery_address, notes, items_json, subtotal_jod, delivery_fee_jod,
            discount_code, discount_amount_jod, total_jod, payment_method, channel, status, is_demo, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, 'website', 'NEW', 0, ?, ?)`
        )
        .run(
          orderNumber,
          idempotencyKey,
          customerId,
          customerName,
          normalizedPhone,
          city,
          area,
          deliveryAddress,
          notes,
          subtotal,
          deliveryFee,
          discountCheck.code,
          discountAmount,
          total,
          paymentMethod,
          isoNow,
          isoNow
        );
      const orderId = Number(orderRes.lastInsertRowid);

      // 3. Insert Normalized Order Items & Decrement Inventory
      const insertItem = db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, product_name_ar, product_name_en, product_image,
          size_label, quantity, unit_price_jod, line_total_jod
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const item of verifiedItems) {
        insertItem.run(
          orderId,
          item.productId,
          item.name_ar,
          item.name_en,
          item.image,
          item.size,
          item.quantity,
          item.unit_price_jod,
          item.line_total_jod
        );

        if (item.trackStock) {
          const pRow = db.prepare('SELECT stock, sizes_json FROM products WHERE id = ?').get(item.productId) as
            | { stock: number; sizes_json: string }
            | undefined;
          if (pRow) {
            const sizes: ProductSizeOption[] = JSON.parse(pRow.sizes_json || '[]');
            let nextTotalStock = Math.max(0, Number(pRow.stock) - item.quantity);
            if (item.matchedSizeIndex >= 0 && sizes[item.matchedSizeIndex]) {
              sizes[item.matchedSizeIndex].stock = Math.max(
                0,
                sizes[item.matchedSizeIndex].stock - item.quantity
              );
              nextTotalStock = sizes.reduce((sum, s) => sum + Math.max(0, s.stock), 0);
            }
            const nextAvail =
              nextTotalStock === 0
                ? 'out_of_stock'
                : nextTotalStock <= 5
                ? 'low_stock'
                : 'in_stock';
            db.prepare(
              'UPDATE products SET stock = ?, sizes_json = ?, availability_status = ?, updated_at = ? WHERE id = ?'
            ).run(nextTotalStock, JSON.stringify(sizes), nextAvail, isoNow, item.productId);
          }
        }
      }

      // 4. Insert Initial Status History
      db.prepare(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, note, changed_at)
         VALUES (?, NULL, 'NEW', 'Website Checkout', 'Order placed by customer', ?)`
      ).run(orderId, isoNow);

      // 5. Increment Discount Usage
      if (discountCheck.discountId) {
        db.prepare('UPDATE discounts SET usage_count = usage_count + 1 WHERE id = ?').run(
          discountCheck.discountId
        );
      }

      return orderId;
    })();

    const savedRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(createdOrderId) as Record<
      string,
      unknown
    >;

    res.status(201).json({ order: hydrateOrderRow(savedRow, true) });
  });

  // =========================================================================
  // PUBLIC CUSTOMER ORDER TRACKING (Part 5 — Strict Order ID + Phone Match)
  // =========================================================================
  app.post('/api/orders/track', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`track:${ip}`, 30, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many tracking requests. Please try again later.' });
      return;
    }

    const orderNumber = cleanStr(req.body?.order_number, 50).toUpperCase();
    const phone = cleanStr(req.body?.phone, 40);
    if (!orderNumber || !phone) {
      res.status(400).json({ error: 'Both Order ID and phone number are required.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?')
      .get(orderNumber) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Order not found. Please verify your Order ID and phone number.' });
      return;
    }

    const storedDigits = normalizePhoneDigits(String(row.customer_phone || ''));
    const inputDigits = normalizePhoneDigits(phone);

    if (!storedDigits || storedDigits !== inputDigits) {
      res.status(404).json({ error: 'Order not found. Please verify your Order ID and phone number.' });
      return;
    }

    const hydrated = hydrateOrderRow(row, true);
    // Strict privacy: NEVER return street address, area, phone, or private notes publicly
    res.json({
      order: {
        order_number: hydrated.order_number,
        created_at: hydrated.created_at,
        subtotal_jod: hydrated.subtotal_jod,
        delivery_fee_jod: hydrated.delivery_fee_jod,
        discount_amount_jod: hydrated.discount_amount_jod,
        total_jod: hydrated.total_jod,
        payment_method: hydrated.payment_method,
        status: hydrated.status,
        items: hydrated.items,
        history: (hydrated.history || []).map((h) => ({
          id: h.id,
          order_id: h.order_id,
          previous_status: h.previous_status,
          new_status: h.new_status,
          changed_by: 'ALMANDALI',
          note: h.note,
          changed_at: h.changed_at,
        })),
      },
    });
  });

  app.post('/api/reviews', (req, res) => {
    const customerName = cleanStr(req.body?.customer_name, 100);
    const rating = Math.floor(Number(req.body?.rating));
    const commentAr = cleanStr(req.body?.comment_ar, 800);
    const commentEn = cleanStr(req.body?.comment_en, 800);
    const productId = req.body?.product_id ? Number(req.body.product_id) : null;

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    if (commentAr.length < 5 && commentEn.length < 5) {
      res.status(400).json({ error: 'Please write a short review comment.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO reviews (customer_name, rating, comment_ar, comment_en, product_id, is_verified, status, created_at)
       VALUES (?, ?, ?, ?, ?, 0, 'pending', ?)`
    ).run(customerName, rating, commentAr, commentEn, productId, now);

    res.status(201).json({ ok: true, status: 'pending' });
  });

  app.post('/api/newsletter', (req, res) => {
    const email = cleanStr(req.body?.email, 160).toLowerCase();
    const consent = Boolean(req.body?.consent);
    const language = req.body?.language === 'en' ? 'en' : 'ar';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!consent) {
      res.status(400).json({ error: 'Consent is required to subscribe.' });
      return;
    }

    try {
      db.prepare(
        'INSERT INTO newsletter_subscribers (email, consent, language, created_at) VALUES (?, 1, ?, ?)'
      ).run(email, language, new Date().toISOString());
      res.status(201).json({ ok: true });
    } catch {
      res.status(200).json({ ok: true, alreadySubscribed: true });
    }
  });

  app.post('/api/contact', (req, res) => {
    const name = cleanStr(req.body?.name, 120);
    const phone = cleanStr(req.body?.phone, 40);
    const email = cleanStr(req.body?.email, 160);
    const subject = cleanStr(req.body?.subject, 160);
    const message = cleanStr(req.body?.message, 2000);

    if (name.length < 2 || message.length < 5) {
      res.status(400).json({ error: 'Please provide your name and message.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Invalid email address.' });
      return;
    }

    db.prepare(
      `INSERT INTO contact_messages (name, phone, email, subject, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'new', ?)`
    ).run(name, phone, email, subject, message, new Date().toISOString());

    res.status(201).json({ ok: true });
  });

  // =========================================================================
  // ADMIN AUTHENTICATION API
  // =========================================================================
  app.get('/api/admin/auth/status', (_req, res) => {
    res.json(getAdminAuthMode());
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const username = cleanStr(req.body?.username, 40) || 'admin';
    const displayName = cleanStr(req.body?.display_name, 80) || 'Store Administrator';
    const result = claimFirstRunAdmin({ username, displayName, password });
    if (!result.ok || !result.user) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(issueAdminToken(result.user));
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`login:${ip}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
      return;
    }
    const mode = getAdminAuthMode();
    if (!mode.configured) {
      res.status(400).json({ error: 'Admin account has not been claimed yet.' });
      return;
    }
    const username = cleanStr(req.body?.username, 40);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const admin = authenticateAdmin(username, password);
    if (!admin) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    resetRateLimit(`login:${ip}`);
    res.json(issueAdminToken(admin));
  });

  app.get('/api/admin/auth/verify', requireAdmin, (req, res) => {
    res.json({ authenticated: true, user: req.adminUser });
  });

  // =========================================================================
  // PROTECTED ADMIN DASHBOARD API
  // =========================================================================
  app.get('/api/admin/stats', requireAdmin, (_req, res) => {
    const countByStatus = (st: OrderStatus) =>
      (db.prepare('SELECT COUNT(*) as c FROM orders WHERE status = ?').get(st) as { c: number }).c;

    const totalProducts = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
    const activeProducts = (
      db.prepare('SELECT COUNT(*) as c FROM products WHERE is_active = 1').get() as { c: number }
    ).c;
    const demoProducts = (
      db.prepare('SELECT COUNT(*) as c FROM products WHERE is_demo = 1').get() as { c: number }
    ).c;
    const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
    const totalCustomers = (db.prepare('SELECT COUNT(*) as c FROM customers').get() as { c: number }).c;

    const revenueRow = db
      .prepare("SELECT COALESCE(SUM(total_jod), 0) as rev FROM orders WHERE status != 'CANCELLED'")
      .get() as { rev: number };

    const lowStockProducts = db
      .prepare('SELECT id, name_ar, name_en, stock, slug FROM products WHERE stock <= 5 ORDER BY stock ASC LIMIT 12')
      .all();

    const pendingReviews = (
      db.prepare("SELECT COUNT(*) as c FROM reviews WHERE status = 'pending'").get() as { c: number }
    ).c;
    const unreadMessages = (
      db.prepare("SELECT COUNT(*) as c FROM contact_messages WHERE status = 'new'").get() as { c: number }
    ).c;
    const totalSubscribers = (
      db.prepare('SELECT COUNT(*) as c FROM newsletter_subscribers').get() as { c: number }
    ).c;

    // Last 7 days daily series for Admin Dashboard chart
    const dailySeries: { date: string; orders: number; revenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const dayKey = d.toISOString().slice(0, 10);
      const row = db
        .prepare(
          `SELECT COUNT(*) as cnt, COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN total_jod ELSE 0 END), 0) as rev
           FROM orders WHERE substr(created_at, 1, 10) = ?`
        )
        .get(dayKey) as { cnt: number; rev: number };
      dailySeries.push({
        date: dayKey,
        orders: Number(row.cnt || 0),
        revenue: Number(Number(row.rev || 0).toFixed(2)),
      });
    }

    res.json({
      totalProducts,
      activeProducts,
      demoProducts,
      totalOrders,
      newOrders: countByStatus('NEW'),
      confirmedOrders: countByStatus('CONFIRMED'),
      processingOrders: countByStatus('PROCESSING'),
      shippedOrders: countByStatus('SHIPPED'),
      deliveredOrders: countByStatus('DELIVERED'),
      cancelledOrders: countByStatus('CANCELLED'),
      recordedRevenueJod: Number(Number(revenueRow.rev || 0).toFixed(2)),
      totalCustomers,
      lowStockProducts,
      pendingReviews,
      unreadMessages,
      totalSubscribers,
      dailySeries,
    });
  });

  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
      return;
    }
    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Invalid image binary format.' });
      return;
    }

    const filename = `${crypto.randomBytes(12).toString('hex')}.${detected.ext}`;
    const dest = path.resolve(UPLOADS_DIR, filename);
    if (!dest.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(dest, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Products CRUD + Enable/Disable Toggle
  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all() as Record<string, unknown>[];
    res.json({ products: rows.map(mapProductRow) });
  });

  app.post('/api/admin/products', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const nameAr = cleanStr(req.body?.name_ar, 180);
    const nameEn = cleanStr(req.body?.name_en, 180);
    const categorySlug = cleanStr(req.body?.category_slug, 80);
    const priceJod = Number(req.body?.price_jod);
    const stock = Math.max(0, Math.floor(Number(req.body?.stock ?? 0)));

    if (!nameAr || !nameEn || !categorySlug || !Number.isFinite(priceJod) || priceJod < 0) {
      res.status(400).json({ error: 'Arabic name, English name, category, and valid price are required.' });
      return;
    }

    const catExists = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(categorySlug);
    if (!catExists) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    let slug = slugify(cleanStr(req.body?.slug, 90) || nameEn);
    const slugConflict = db.prepare('SELECT id FROM products WHERE slug = ?').get(slug);
    if (slugConflict) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
    const safeImages = rawImages
      .filter((u: unknown): u is string => typeof u === 'string' && isSafeUrl(u))
      .slice(0, 8);

    const rawSizes = Array.isArray(req.body?.sizes) ? req.body.sizes : [];
    const sizes: ProductSizeOption[] = rawSizes
      .map((s: Record<string, unknown>) => ({
        label: cleanStr(s?.label, 40),
        price_jod: Number(s?.price_jod),
        stock: Math.max(0, Math.floor(Number(s?.stock ?? 0))),
      }))
      .filter((s: ProductSizeOption) => s.label && Number.isFinite(s.price_jod) && s.price_jod >= 0)
      .slice(0, 12);

    const availability = ALLOWED_AVAILABILITY.has(String(req.body?.availability_status))
      ? String(req.body.availability_status)
      : stock > 0
      ? 'in_stock'
      : 'out_of_stock';

    const originalPrice =
      req.body?.original_price_jod !== null &&
      req.body?.original_price_jod !== undefined &&
      req.body?.original_price_jod !== '' &&
      Number.isFinite(Number(req.body?.original_price_jod))
        ? Number(req.body.original_price_jod)
        : null;

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO products (
          slug, name_ar, name_en, category_slug, subcategory_ar, subcategory_en,
          description_ar, description_en, price_jod, original_price_jod, volume_label,
          sizes_json, stock, availability_status, fragrance_family_ar, fragrance_family_en,
          top_notes_ar, top_notes_en, heart_notes_ar, heart_notes_en, base_notes_ar, base_notes_en,
          usage_ar, usage_en, images_json, is_active, is_featured, is_bestseller, is_promotional, is_demo,
          views_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        slug,
        nameAr,
        nameEn,
        categorySlug,
        cleanStr(req.body?.subcategory_ar, 100),
        cleanStr(req.body?.subcategory_en, 100),
        cleanStr(req.body?.description_ar, 2500),
        cleanStr(req.body?.description_en, 2500),
        priceJod,
        originalPrice,
        cleanStr(req.body?.volume_label, 60),
        JSON.stringify(sizes),
        stock,
        availability,
        cleanStr(req.body?.fragrance_family_ar, 100),
        cleanStr(req.body?.fragrance_family_en, 100),
        cleanStr(req.body?.top_notes_ar, 300),
        cleanStr(req.body?.top_notes_en, 300),
        cleanStr(req.body?.heart_notes_ar, 300),
        cleanStr(req.body?.heart_notes_en, 300),
        cleanStr(req.body?.base_notes_ar, 300),
        cleanStr(req.body?.base_notes_en, 300),
        cleanStr(req.body?.usage_ar, 500),
        cleanStr(req.body?.usage_en, 500),
        JSON.stringify(safeImages),
        req.body?.is_active !== false ? 1 : 0,
        req.body?.is_featured ? 1 : 0,
        req.body?.is_bestseller ? 1 : 0,
        req.body?.is_promotional ? 1 : 0,
        req.body?.is_demo ? 1 : 0,
        now,
        now
      );

    const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid) as Record<
      string,
      unknown
    >;
    res.status(201).json({ product: mapProductRow(created) });
  });

  app.put('/api/admin/products/:id', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const nameAr = cleanStr(req.body?.name_ar, 180);
    const nameEn = cleanStr(req.body?.name_en, 180);
    const categorySlug = cleanStr(req.body?.category_slug, 80);
    const priceJod = Number(req.body?.price_jod);
    const stock = Math.max(0, Math.floor(Number(req.body?.stock ?? 0)));

    if (!nameAr || !nameEn || !categorySlug || !Number.isFinite(priceJod) || priceJod < 0) {
      res.status(400).json({ error: 'Invalid product fields.' });
      return;
    }

    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
    const safeImages = rawImages
      .filter((u: unknown): u is string => typeof u === 'string' && isSafeUrl(u))
      .slice(0, 8);

    const rawSizes = Array.isArray(req.body?.sizes) ? req.body.sizes : [];
    const sizes: ProductSizeOption[] = rawSizes
      .map((s: Record<string, unknown>) => ({
        label: cleanStr(s?.label, 40),
        price_jod: Number(s?.price_jod),
        stock: Math.max(0, Math.floor(Number(s?.stock ?? 0))),
      }))
      .filter((s: ProductSizeOption) => s.label && Number.isFinite(s.price_jod) && s.price_jod >= 0)
      .slice(0, 12);

    const availability = ALLOWED_AVAILABILITY.has(String(req.body?.availability_status))
      ? String(req.body.availability_status)
      : 'in_stock';

    const originalPrice =
      req.body?.original_price_jod !== null &&
      req.body?.original_price_jod !== undefined &&
      req.body?.original_price_jod !== '' &&
      Number.isFinite(Number(req.body?.original_price_jod))
        ? Number(req.body.original_price_jod)
        : null;

    db.prepare(
      `UPDATE products SET
        name_ar = ?, name_en = ?, category_slug = ?, subcategory_ar = ?, subcategory_en = ?,
        description_ar = ?, description_en = ?, price_jod = ?, original_price_jod = ?, volume_label = ?,
        sizes_json = ?, stock = ?, availability_status = ?, fragrance_family_ar = ?, fragrance_family_en = ?,
        top_notes_ar = ?, top_notes_en = ?, heart_notes_ar = ?, heart_notes_en = ?, base_notes_ar = ?, base_notes_en = ?,
        usage_ar = ?, usage_en = ?, images_json = ?, is_active = ?, is_featured = ?, is_bestseller = ?, is_promotional = ?, is_demo = ?,
        updated_at = ?
      WHERE id = ?`
    ).run(
      nameAr,
      nameEn,
      categorySlug,
      cleanStr(req.body?.subcategory_ar, 100),
      cleanStr(req.body?.subcategory_en, 100),
      cleanStr(req.body?.description_ar, 2500),
      cleanStr(req.body?.description_en, 2500),
      priceJod,
      originalPrice,
      cleanStr(req.body?.volume_label, 60),
      JSON.stringify(sizes),
      stock,
      availability,
      cleanStr(req.body?.fragrance_family_ar, 100),
      cleanStr(req.body?.fragrance_family_en, 100),
      cleanStr(req.body?.top_notes_ar, 300),
      cleanStr(req.body?.top_notes_en, 300),
      cleanStr(req.body?.heart_notes_ar, 300),
      cleanStr(req.body?.heart_notes_en, 300),
      cleanStr(req.body?.base_notes_ar, 300),
      cleanStr(req.body?.base_notes_en, 300),
      cleanStr(req.body?.usage_ar, 500),
      cleanStr(req.body?.usage_en, 500),
      JSON.stringify(safeImages),
      req.body?.is_active !== false ? 1 : 0,
      req.body?.is_featured ? 1 : 0,
      req.body?.is_bestseller ? 1 : 0,
      req.body?.is_promotional ? 1 : 0,
      req.body?.is_demo ? 1 : 0,
      new Date().toISOString(),
      id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ product: mapProductRow(updated) });
  });

  app.patch('/api/admin/products/:id/toggle', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const id = Number(req.params.id);
    const isActive = req.body?.is_active ? 1 : 0;
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    db.prepare('UPDATE products SET is_active = ?, updated_at = ? WHERE id = ?').run(
      isActive,
      new Date().toISOString(),
      id
    );
    res.json({ ok: true, is_active: Boolean(isActive) });
  });

  app.delete('/api/admin/products/demo/clear', requireAdmin, requireRole('super_admin'), (_req, res) => {
    const info = db.prepare('DELETE FROM products WHERE is_demo = 1').run();
    res.json({ deleted: info.changes });
  });

  app.delete('/api/admin/products/:id', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // =========================================================================
  // ORDERS MANAGEMENT (Search, Status Filter, Date Filter, Sort, Pagination, History)
  // =========================================================================
  app.get('/api/admin/orders', requireAdmin, (req, res) => {
    const search = cleanStr(req.query.search, 100);
    const status = cleanStr(req.query.status, 30).toUpperCase();
    const dateFrom = cleanStr(req.query.dateFrom, 20);
    const dateTo = cleanStr(req.query.dateTo, 20);
    const sort = cleanStr(req.query.sort, 30);
    const page = Math.max(1, Math.floor(Number(req.query.page || 1)));
    const limit = Math.min(50, Math.max(5, Math.floor(Number(req.query.limit || 10))));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      const p = `%${search}%`;
      conditions.push(
        '(order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR city LIKE ? OR area LIKE ?)'
      );
      params.push(p, p, p, p, p);
    }
    if (status && ALLOWED_ORDER_STATUS.has(status as OrderStatus)) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      conditions.push('substr(created_at, 1, 10) >= ?');
      params.push(dateFrom);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      conditions.push('substr(created_at, 1, 10) <= ?');
      params.push(dateTo);
    }

    let orderClause = 'ORDER BY created_at DESC, id DESC';
    if (sort === 'oldest') orderClause = 'ORDER BY created_at ASC, id ASC';
    else if (sort === 'total_desc') orderClause = 'ORDER BY total_jod DESC, id DESC';
    else if (sort === 'total_asc') orderClause = 'ORDER BY total_jod ASC, id DESC';

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (
      db.prepare(`SELECT COUNT(*) as c FROM orders ${where}`).get(...params) as { c: number }
    ).c;

    const rows = db
      .prepare(`SELECT * FROM orders ${where} ${orderClause} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as Record<string, unknown>[];

    const orders = rows.map((r) => hydrateOrderRow(r, true));

    res.json({
      orders,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  });

  app.get('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: hydrateOrderRow(row, true) });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const nextStatus = cleanStr(req.body?.status, 30).toUpperCase() as OrderStatus;
    const note = cleanStr(req.body?.note, 300);

    if (!Number.isInteger(id) || id <= 0 || !ALLOWED_ORDER_STATUS.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid order ID or status.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const previousStatus = String(existing.status) as OrderStatus;
    if (previousStatus === nextStatus) {
      res.json({ order: hydrateOrderRow(existing, true) });
      return;
    }

    const changedBy = req.adminUser
      ? `${req.adminUser.displayName} (${req.adminUser.username})`
      : 'Administrator';
    const now = new Date().toISOString();

    db.transaction(() => {
      db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(
        nextStatus,
        now,
        id
      );

      db.prepare(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, note, changed_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, previousStatus, nextStatus, changedBy, note, now);

      // Restore stock if cancelling a non-cancelled order
      if (nextStatus === 'CANCELLED' && previousStatus !== 'CANCELLED') {
        const items = db
          .prepare('SELECT product_id, size_label, quantity FROM order_items WHERE order_id = ?')
          .all(id) as { product_id: number | null; size_label: string; quantity: number }[];

        for (const item of items) {
          if (!item.product_id) continue;
          const pRow = db
            .prepare('SELECT stock, sizes_json, availability_status FROM products WHERE id = ?')
            .get(item.product_id) as
            | { stock: number; sizes_json: string; availability_status: string }
            | undefined;
          if (!pRow || pRow.availability_status === 'upon_request') continue;

          const sizes: ProductSizeOption[] = JSON.parse(pRow.sizes_json || '[]');
          const sIdx = sizes.findIndex((s) => s.label === item.size_label);
          let nextTotalStock = Number(pRow.stock) + Number(item.quantity);
          if (sIdx >= 0) {
            sizes[sIdx].stock += Number(item.quantity);
            nextTotalStock = sizes.reduce((sum, s) => sum + Math.max(0, s.stock), 0);
          }
          const nextAvail = nextTotalStock > 5 ? 'in_stock' : 'low_stock';
          db.prepare(
            'UPDATE products SET stock = ?, sizes_json = ?, availability_status = ?, updated_at = ? WHERE id = ?'
          ).run(nextTotalStock, JSON.stringify(sizes), nextAvail, now, item.product_id);
        }
      }
    })();

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ order: hydrateOrderRow(updated, true), history: getOrderHistory(id) });
  });

  // =========================================================================
  // CUSTOMER MANAGEMENT (Aggregated from Real Orders)
  // =========================================================================
  app.get('/api/admin/customers', requireAdmin, (req, res) => {
    const search = cleanStr(req.query.search, 100);
    const params: unknown[] = [];
    let where = '';
    if (search) {
      const p = `%${search}%`;
      where = 'WHERE c.full_name LIKE ? OR c.phone LIKE ? OR c.city LIKE ?';
      params.push(p, p, p);
    }

    const rows = db
      .prepare(
        `SELECT
          c.id,
          c.full_name,
          c.phone,
          c.city,
          c.area,
          COUNT(o.id) AS total_orders,
          COALESCE(SUM(CASE WHEN o.status != 'CANCELLED' THEN o.total_jod ELSE 0 END), 0) AS total_spent_jod,
          COALESCE(MAX(o.created_at), c.created_at) AS last_order_date
         FROM customers c
         LEFT JOIN orders o ON o.customer_id = c.id
         ${where}
         GROUP BY c.id
         ORDER BY last_order_date DESC`
      )
      .all(...params) as Record<string, unknown>[];

    res.json({
      customers: rows.map((r) => ({
        id: Number(r.id),
        full_name: String(r.full_name),
        phone: String(r.phone),
        city: String(r.city || ''),
        area: String(r.area || ''),
        total_orders: Number(r.total_orders || 0),
        total_spent_jod: Number(Number(r.total_spent_jod || 0).toFixed(2)),
        last_order_date: String(r.last_order_date),
      })),
    });
  });

  // =========================================================================
  // DISCOUNTS MANAGEMENT
  // =========================================================================
  app.get('/api/admin/discounts', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM discounts ORDER BY id DESC').all() as Record<string, unknown>[];
    res.json({ discounts: rows.map(mapDiscountRow) });
  });

  app.post('/api/admin/discounts', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const code = cleanStr(req.body?.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const type = req.body?.type === 'fixed' ? 'fixed' : 'percent';
    const value = Number(req.body?.value);
    const minOrder = Math.max(0, Number(req.body?.min_order_jod || 0));

    if (code.length < 3 || !Number.isFinite(value) || value <= 0) {
      res.status(400).json({ error: 'Valid discount code (min 3 chars) and positive value are required.' });
      return;
    }
    if (type === 'percent' && value > 95) {
      res.status(400).json({ error: 'Percentage discount cannot exceed 95%.' });
      return;
    }

    try {
      const info = db
        .prepare(
          `INSERT INTO discounts (code, description_ar, description_en, type, value, min_order_jod, is_active, is_demo, usage_count, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, ?)`
        )
        .run(
          code,
          cleanStr(req.body?.description_ar, 200),
          cleanStr(req.body?.description_en, 200),
          type,
          value,
          minOrder,
          req.body?.is_demo ? 1 : 0,
          new Date().toISOString()
        );
      const row = db.prepare('SELECT * FROM discounts WHERE id = ?').get(info.lastInsertRowid) as Record<
        string,
        unknown
      >;
      res.status(201).json({ discount: mapDiscountRow(row) });
    } catch {
      res.status(400).json({ error: 'Discount code already exists.' });
    }
  });

  app.patch('/api/admin/discounts/:id', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const id = Number(req.params.id);
    const isActive = req.body?.is_active ? 1 : 0;
    db.prepare('UPDATE discounts SET is_active = ? WHERE id = ?').run(isActive, id);
    res.json({ ok: true });
  });

  app.delete('/api/admin/discounts/:id', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM discounts WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN USERS & RBAC MANAGEMENT (super_admin only)
  // =========================================================================
  app.get('/api/admin/users', requireAdmin, requireRole('super_admin'), (_req, res) => {
    const rows = db
      .prepare('SELECT id, username, display_name, role, is_active, created_at FROM admin_users ORDER BY id ASC')
      .all() as Record<string, unknown>[];
    res.json({
      users: rows.map((r) => ({
        id: Number(r.id),
        username: String(r.username),
        display_name: String(r.display_name),
        role: String(r.role),
        is_active: Boolean(r.is_active),
        created_at: String(r.created_at),
      })),
    });
  });

  app.post('/api/admin/users', requireAdmin, requireRole('super_admin'), (req, res) => {
    const username = cleanStr(req.body?.username, 40).toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const displayName = cleanStr(req.body?.display_name, 80);
    const role = ALLOWED_ADMIN_ROLES.has(req.body?.role) ? (req.body.role as AdminRole) : 'staff';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || displayName.length < 2 || password.length < 8) {
      res.status(400).json({ error: 'Username (min 3 chars), display name, and password (min 8 chars) required.' });
      return;
    }

    try {
      const info = db
        .prepare(
          `INSERT INTO admin_users (username, display_name, role, password_hash, is_active, created_at)
           VALUES (?, ?, ?, ?, 1, ?)`
        )
        .run(username, displayName, role, hashPassword(password), new Date().toISOString());
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(400).json({ error: 'Username already exists.' });
    }
  });

  // Categories CMS
  app.put('/api/admin/categories/:slug', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const slug = cleanStr(req.params.slug, 80);
    const existing = db.prepare('SELECT * FROM categories WHERE slug = ?').get(slug);
    if (!existing) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const imageUrl = cleanStr(req.body?.image_url, 400);
    if (imageUrl && !isSafeUrl(imageUrl)) {
      res.status(400).json({ error: 'Invalid image URL.' });
      return;
    }

    db.prepare(
      `UPDATE categories SET name_ar = ?, name_en = ?, description_ar = ?, description_en = ?, image_url = ? WHERE slug = ?`
    ).run(
      cleanStr(req.body?.name_ar, 120),
      cleanStr(req.body?.name_en, 120),
      cleanStr(req.body?.description_ar, 500),
      cleanStr(req.body?.description_en, 500),
      imageUrl,
      slug
    );

    const updated = db.prepare('SELECT * FROM categories WHERE slug = ?').get(slug) as Record<
      string,
      unknown
    >;
    res.json({ category: mapCategoryRow(updated) });
  });

  // Store Settings & Content CMS
  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({ settings: getSiteSettings() });
  });

  app.put('/api/admin/settings', requireAdmin, requireRole('super_admin', 'manager'), (req, res) => {
    const current = getSiteSettings();
    const incoming = req.body?.settings;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }

    const next = {
      hero: {
        headline_en: cleanStr(incoming.hero?.headline_en, 160) || current.hero.headline_en,
        headline_ar: cleanStr(incoming.hero?.headline_ar, 160) || current.hero.headline_ar,
        subtitle_en: cleanStr(incoming.hero?.subtitle_en, 300) || current.hero.subtitle_en,
        subtitle_ar: cleanStr(incoming.hero?.subtitle_ar, 300) || current.hero.subtitle_ar,
        image_url:
          incoming.hero?.image_url && isSafeUrl(incoming.hero.image_url)
            ? incoming.hero.image_url
            : current.hero.image_url,
      },
      brandStory: {
        headline_en: cleanStr(incoming.brandStory?.headline_en, 160) || current.brandStory.headline_en,
        headline_ar: cleanStr(incoming.brandStory?.headline_ar, 160) || current.brandStory.headline_ar,
        body_en: cleanStr(incoming.brandStory?.body_en, 2000),
        body_ar: cleanStr(incoming.brandStory?.body_ar, 2000),
        secondary_en: cleanStr(incoming.brandStory?.secondary_en, 1500),
        secondary_ar: cleanStr(incoming.brandStory?.secondary_ar, 1500),
        image_url:
          incoming.brandStory?.image_url && isSafeUrl(incoming.brandStory.image_url)
            ? incoming.brandStory.image_url
            : current.brandStory.image_url,
      },
      offers: {
        section_title_ar: cleanStr(incoming.offers?.section_title_ar, 160) || current.offers.section_title_ar,
        section_title_en: cleanStr(incoming.offers?.section_title_en, 160) || current.offers.section_title_en,
        section_subtitle_ar: cleanStr(incoming.offers?.section_subtitle_ar, 400),
        section_subtitle_en: cleanStr(incoming.offers?.section_subtitle_en, 400),
        items: Array.isArray(incoming.offers?.items)
          ? incoming.offers.items.slice(0, 6).map((item: Record<string, unknown>, idx: number) => ({
              id: cleanStr(item?.id, 40) || `offer-${idx + 1}`,
              title_ar: cleanStr(item?.title_ar, 160),
              title_en: cleanStr(item?.title_en, 160),
              subtitle_ar: cleanStr(item?.subtitle_ar, 350),
              subtitle_en: cleanStr(item?.subtitle_en, 350),
              cta_ar: cleanStr(item?.cta_ar, 60) || 'استكشف',
              cta_en: cleanStr(item?.cta_en, 60) || 'Explore',
              link: typeof item?.link === 'string' && isSafeUrl(item.link) ? item.link : '/shop',
              image_url:
                typeof item?.image_url === 'string' && isSafeUrl(item.image_url)
                  ? item.image_url
                  : current.hero.image_url,
              active: Boolean(item?.active),
            }))
          : current.offers.items,
      },
      gallery: Array.isArray(incoming.gallery)
        ? incoming.gallery
            .slice(0, 12)
            .filter((g: Record<string, unknown>) => typeof g?.image_url === 'string' && isSafeUrl(g.image_url))
            .map((g: Record<string, unknown>, idx: number) => ({
              id: cleanStr(g?.id, 40) || `gal-${idx + 1}`,
              image_url: String(g.image_url),
              caption_ar: cleanStr(g?.caption_ar, 200),
              caption_en: cleanStr(g?.caption_en, 200),
            }))
        : current.gallery,
      contact: {
        country_ar: cleanStr(incoming.contact?.country_ar, 100) || current.contact.country_ar,
        country_en: cleanStr(incoming.contact?.country_en, 100) || current.contact.country_en,
        address_ar: cleanStr(incoming.contact?.address_ar, 300),
        address_en: cleanStr(incoming.contact?.address_en, 300),
        hours_ar: cleanStr(incoming.contact?.hours_ar, 300),
        hours_en: cleanStr(incoming.contact?.hours_en, 300),
        phone: cleanStr(incoming.contact?.phone, 40) || '+962780093693',
        whatsapp_number: cleanStr(incoming.contact?.whatsapp_number, 40) || '+962780093693',
        whatsapp_url:
          incoming.contact?.whatsapp_url && isSafeUrl(incoming.contact.whatsapp_url)
            ? incoming.contact.whatsapp_url
            : 'https://wa.me/962780093693',
        maps_url:
          incoming.contact?.maps_url && isSafeUrl(incoming.contact.maps_url)
            ? incoming.contact.maps_url
            : 'https://maps.app.goo.gl/5hE8aiZRMnL6Uj1q9',
        email: cleanStr(incoming.contact?.email, 160),
        instagram_url:
          incoming.contact?.instagram_url && isSafeUrl(incoming.contact.instagram_url)
            ? incoming.contact.instagram_url
            : '',
        youtube_url:
          incoming.contact?.youtube_url && isSafeUrl(incoming.contact.youtube_url)
            ? incoming.contact.youtube_url
            : '',
        delivery_fee_jod: Math.max(0, Number(incoming.contact?.delivery_fee_jod ?? 0) || 0),
        free_delivery_threshold_jod:
          incoming.contact?.free_delivery_threshold_jod !== null &&
          incoming.contact?.free_delivery_threshold_jod !== undefined &&
          incoming.contact?.free_delivery_threshold_jod !== ''
            ? Math.max(0, Number(incoming.contact.free_delivery_threshold_jod))
            : null,
        cod_enabled: incoming.contact?.cod_enabled !== false,
        online_payment_enabled: false,
        online_payment_provider: cleanStr(incoming.contact?.online_payment_provider, 100),
      },
      policies: {
        privacy_ar: cleanStr(incoming.policies?.privacy_ar, 6000),
        privacy_en: cleanStr(incoming.policies?.privacy_en, 6000),
        shipping_ar: cleanStr(incoming.policies?.shipping_ar, 6000),
        shipping_en: cleanStr(incoming.policies?.shipping_en, 6000),
        returns_ar: cleanStr(incoming.policies?.returns_ar, 6000),
        returns_en: cleanStr(incoming.policies?.returns_en, 6000),
      },
    };

    db.prepare(
      'INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at'
    ).run('main', JSON.stringify(next), new Date().toISOString());

    res.json({ settings: next });
  });

  // Reviews Moderation
  app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM reviews ORDER BY created_at DESC').all() as Record<
      string,
      unknown
    >[];
    res.json({
      reviews: rows.map((r) => ({
        id: Number(r.id),
        customer_name: String(r.customer_name),
        rating: Number(r.rating),
        comment_ar: String(r.comment_ar || ''),
        comment_en: String(r.comment_en || ''),
        product_id: r.product_id ? Number(r.product_id) : null,
        is_verified: Boolean(r.is_verified),
        status: String(r.status),
        created_at: String(r.created_at),
      })),
    });
  });

  app.post('/api/admin/reviews', requireAdmin, (req, res) => {
    const customerName = cleanStr(req.body?.customer_name, 100);
    const rating = Math.min(5, Math.max(1, Math.floor(Number(req.body?.rating || 5))));
    const commentAr = cleanStr(req.body?.comment_ar, 800);
    const commentEn = cleanStr(req.body?.comment_en, 800);
    const status = ALLOWED_REVIEW_STATUS.has(String(req.body?.status)) ? String(req.body.status) : 'approved';
    const isVerified = req.body?.is_verified !== false ? 1 : 0;

    if (customerName.length < 2 || (!commentAr && !commentEn)) {
      res.status(400).json({ error: 'Customer name and review comment are required.' });
      return;
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO reviews (customer_name, rating, comment_ar, comment_en, product_id, is_verified, status, created_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`
      )
      .run(customerName, rating, commentAr, commentEn, isVerified, status, now);

    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const status = ALLOWED_REVIEW_STATUS.has(String(req.body?.status)) ? String(req.body.status) : 'pending';
    const isVerified = req.body?.is_verified ? 1 : 0;
    const rating = Math.min(5, Math.max(1, Math.floor(Number(req.body?.rating || 5))));
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }

    db.prepare(
      `UPDATE reviews SET customer_name = ?, rating = ?, comment_ar = ?, comment_en = ?, is_verified = ?, status = ? WHERE id = ?`
    ).run(
      cleanStr(req.body?.customer_name, 100),
      rating,
      cleanStr(req.body?.comment_ar, 800),
      cleanStr(req.body?.comment_en, 800),
      isVerified,
      status,
      id
    );
    res.json({ ok: true });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }
    db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // Contact Messages & Newsletter Subscribers
  app.get('/api/admin/messages', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();
    res.json({ messages: rows });
  });

  app.patch('/api/admin/messages/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const status = ['new', 'read', 'resolved'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'read';
    db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, id);
    res.json({ ok: true });
  });

  app.get('/api/admin/subscribers', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC').all();
    res.json({ subscribers: rows });
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS + SPA FALLBACK
  // =========================================================================
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ALMANDALI PERFUME & INCENSE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
