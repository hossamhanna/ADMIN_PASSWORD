import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  Category,
  DiscountRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  Product,
  SiteSettings,
} from '../src/types/store.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'almandali.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const ASSETS = {
  hero: '/src/assets/images/hero_almandali_luxury_1796085141638.jpg',
  mens: '/src/assets/images/cat_mens_perfume_1796085140181.jpg',
  womens: '/src/assets/images/cat_womens_perfume_1796085141635.jpg',
  oud: '/src/assets/images/cat_oud_bakhoor_1796085141754.jpg',
  mists: '/src/assets/images/cat_body_hair_mist_1796085143321.jpg',
  gifts: '/src/assets/images/cat_luxury_gift_set_1796085144354.jpg',
};

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '').replace(/^00/, '+');
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  // Normalize Jordan local 07XXXXXXXX vs 9627XXXXXXXX to last 9 digits for reliable tracking match
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'super_admin',
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      slug TEXT PRIMARY KEY,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      subcategories_json TEXT NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      subcategory_ar TEXT NOT NULL DEFAULT '',
      subcategory_en TEXT NOT NULL DEFAULT '',
      description_ar TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      price_jod REAL NOT NULL DEFAULT 0,
      original_price_jod REAL,
      volume_label TEXT NOT NULL DEFAULT '',
      sizes_json TEXT NOT NULL DEFAULT '[]',
      stock INTEGER NOT NULL DEFAULT 0,
      availability_status TEXT NOT NULL DEFAULT 'in_stock',
      fragrance_family_ar TEXT NOT NULL DEFAULT '',
      fragrance_family_en TEXT NOT NULL DEFAULT '',
      top_notes_ar TEXT NOT NULL DEFAULT '',
      top_notes_en TEXT NOT NULL DEFAULT '',
      heart_notes_ar TEXT NOT NULL DEFAULT '',
      heart_notes_en TEXT NOT NULL DEFAULT '',
      base_notes_ar TEXT NOT NULL DEFAULT '',
      base_notes_en TEXT NOT NULL DEFAULT '',
      usage_ar TEXT NOT NULL DEFAULT '',
      usage_en TEXT NOT NULL DEFAULT '',
      images_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      is_promotional INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      phone_key TEXT UNIQUE NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      area TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      idempotency_key TEXT UNIQUE,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      area TEXT NOT NULL DEFAULT '',
      delivery_address TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL DEFAULT '[]',
      subtotal_jod REAL NOT NULL,
      delivery_fee_jod REAL NOT NULL DEFAULT 0,
      discount_code TEXT NOT NULL DEFAULT '',
      discount_amount_jod REAL NOT NULL DEFAULT 0,
      total_jod REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery',
      channel TEXT NOT NULL DEFAULT 'website',
      status TEXT NOT NULL DEFAULT 'NEW',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER,
      product_name_ar TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      product_image TEXT NOT NULL DEFAULT '',
      size_label TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price_jod REAL NOT NULL,
      line_total_jod REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      changed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      description_ar TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'percent',
      value REAL NOT NULL DEFAULT 0,
      min_order_jod REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      usage_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment_ar TEXT NOT NULL DEFAULT '',
      comment_en TEXT NOT NULL DEFAULT '',
      product_id INTEGER,
      is_verified INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      consent INTEGER NOT NULL DEFAULT 1,
      language TEXT NOT NULL DEFAULT 'ar',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );
  `);

  // Safe schema evolution for databases created before upgrade
  ensureColumn('products', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('orders', 'idempotency_key', 'TEXT');
  ensureColumn('orders', 'customer_id', 'INTEGER');
  ensureColumn('orders', 'city', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'area', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'discount_code', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('orders', 'discount_amount_jod', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('orders', 'payment_method', "TEXT NOT NULL DEFAULT 'cash_on_delivery'");
  ensureColumn('orders', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');

  // Migrate legacy lowercase statuses if any exist
  db.exec(`
    UPDATE orders SET status = 'NEW' WHERE status = 'pending';
    UPDATE orders SET status = 'CONFIRMED' WHERE status = 'confirmed';
    UPDATE orders SET status = 'PROCESSING' WHERE status = 'processing';
    UPDATE orders SET status = 'SHIPPED' WHERE status = 'shipped';
    UPDATE orders SET status = 'DELIVERED' WHERE status = 'completed';
    UPDATE orders SET status = 'CANCELLED' WHERE status = 'cancelled';
  `);

  // Migrate legacy single admin_auth password into admin_users table
  const legacyAuth = db.prepare('SELECT password_hash, created_at FROM admin_auth WHERE id = 1').get() as
    | { password_hash: string; created_at: string }
    | undefined;
  const adminUsersCount = (db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number }).c;
  if (legacyAuth && adminUsersCount === 0) {
    db.prepare(
      `INSERT INTO admin_users (username, display_name, role, password_hash, is_active, created_at)
       VALUES ('admin', 'Store Administrator', 'super_admin', ?, 1, ?)`
    ).run(legacyAuth.password_hash, legacyAuth.created_at);
  }

  // Indexes for fast lookups & relational integrity
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug);
    CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);
    CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency ON orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_history_order ON order_status_history(order_id);
    CREATE INDEX IF NOT EXISTS idx_customers_phone_key ON customers(phone_key);
  `);

  seedCategories();
  seedSettings();
  seedDemoProducts();
  seedDemoDiscounts();
  seedDemoOrders();
}

function seedCategories(): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (count > 0) return;

  const initialCategories = [
    {
      slug: 'mens-perfumes',
      name_ar: 'عطور رجالية',
      name_en: "Men's Perfumes",
      description_ar: 'تشكيلة مختارة من العطور الرجالية اليومية، الفاخرة، الخشبية، الشرقية والمسائية.',
      description_en: 'Curated masculine fragrances across everyday, luxury, fresh, woody, oriental, and evening compositions.',
      subcategories: [
        { slug: 'everyday', ar: 'عطور يومية', en: 'Everyday Fragrances' },
        { slug: 'luxury', ar: 'عطور فاخرة', en: 'Luxury Fragrances' },
        { slug: 'fresh', ar: 'عطور منعشة', en: 'Fresh Fragrances' },
        { slug: 'woody', ar: 'عطور خشبية', en: 'Woody Fragrances' },
        { slug: 'oriental', ar: 'عطور شرقية', en: 'Oriental Fragrances' },
        { slug: 'evening', ar: 'عطور مسائية', en: 'Evening Fragrances' },
      ],
      image_url: ASSETS.mens,
      sort_order: 1,
    },
    {
      slug: 'womens-perfumes',
      name_ar: 'عطور نسائية',
      name_en: "Women's Perfumes",
      description_ar: 'باقة أنيقة من العطور النسائية الزهرية، الحلوة، المنعشة، الشرقية وعطور المناسبات الخاصة.',
      description_en: 'Refined feminine fragrances spanning floral, sweet, fresh, elegant, oriental, and special occasion scents.',
      subcategories: [
        { slug: 'floral', ar: 'عطور زهرية', en: 'Floral Fragrances' },
        { slug: 'sweet', ar: 'عطور حلوة', en: 'Sweet Fragrances' },
        { slug: 'fresh', ar: 'عطور منعشة', en: 'Fresh Fragrances' },
        { slug: 'elegant', ar: 'عطور أنيقة', en: 'Elegant Fragrances' },
        { slug: 'oriental', ar: 'عطور شرقية', en: 'Oriental Fragrances' },
        { slug: 'occasion', ar: 'عطور المناسبات الخاصة', en: 'Special Occasion Fragrances' },
      ],
      image_url: ASSETS.womens,
      sort_order: 2,
    },
    {
      slug: 'oriental-perfumes',
      name_ar: 'عطور شرقية',
      name_en: 'Oriental Perfumes',
      description_ar: 'أصالة العطور الشرقية بتدرجات العود، المسك، العنبر، الزعفران والتركيبات المركّزة.',
      description_en: 'Authentic oriental perfumery featuring oud, musk, amber, saffron, and concentrated fragrance blends.',
      subcategories: [
        { slug: 'oud', ar: 'عطور العود', en: 'Oud Fragrances' },
        { slug: 'musk', ar: 'عطور المسك', en: 'Musk Fragrances' },
        { slug: 'amber', ar: 'عطور العنبر', en: 'Amber Fragrances' },
        { slug: 'saffron', ar: 'عطور الزعفران', en: 'Saffron Fragrances' },
        { slug: 'concentrated', ar: 'عطور مركّزة', en: 'Concentrated Fragrances' },
      ],
      image_url: ASSETS.hero,
      sort_order: 3,
    },
    {
      slug: 'oud-bakhoor',
      name_ar: 'العود والبخور',
      name_en: 'Oud & Bakhoor',
      description_ar: 'العود، البخور، المعمول، خلطات البخور، رقائق العود وإكسسوارات التبخير عند توفرها.',
      description_en: 'Oud, bakhoor, maamoul, incense blends, oud chips, and incense accessories when available.',
      subcategories: [
        { slug: 'oud', ar: 'عود', en: 'Oud' },
        { slug: 'bakhoor', ar: 'بخور', en: 'Bakhoor' },
        { slug: 'maamoul', ar: 'معمول', en: 'Maamoul' },
        { slug: 'incense-blends', ar: 'خلطات البخور', en: 'Incense Blends' },
        { slug: 'oud-chips', ar: 'رقائق العود', en: 'Oud Chips' },
        { slug: 'accessories', ar: 'إكسسوارات البخور', en: 'Incense Accessories' },
      ],
      image_url: ASSETS.oud,
      sort_order: 4,
    },
    {
      slug: 'body-hair-mists',
      name_ar: 'معطرات الجسم والشعر',
      name_en: 'Body & Hair Mists',
      description_ar: 'معطرات الجسم، معطرات الشعر، عطور الجسم، معطرات الأقمشة وبخاخات التعطير.',
      description_en: 'Body mists, hair mists, body fragrances, fabric sprays, and everyday perfume sprays.',
      subcategories: [
        { slug: 'body-mist', ar: 'معطر جسم', en: 'Body Mist' },
        { slug: 'hair-mist', ar: 'معطر شعر', en: 'Hair Mist' },
        { slug: 'body-fragrances', ar: 'عطور الجسم', en: 'Body Fragrances' },
        { slug: 'fabric-fragrances', ar: 'معطرات الأقمشة', en: 'Fabric Fragrances' },
        { slug: 'perfume-sprays', ar: 'بخاخات عطرية', en: 'Perfume Sprays' },
      ],
      image_url: ASSETS.mists,
      sort_order: 5,
    },
    {
      slug: 'gift-sets',
      name_ar: 'أطقم الهدايا والعروض',
      name_en: 'Gift Sets & Offers',
      description_ar: 'أطقم هدايا العطور، أطقم هدايا العود، المجموعات العطرية، صناديق الهدايا والباقات الخاصة.',
      description_en: 'Perfume gift sets, oud gift sets, curated collections, presentation boxes, and special bundles.',
      subcategories: [
        { slug: 'perfume-gift-sets', ar: 'أطقم هدايا العطور', en: 'Perfume Gift Sets' },
        { slug: 'oud-gift-sets', ar: 'أطقم هدايا العود', en: 'Oud Gift Sets' },
        { slug: 'collections', ar: 'مجموعات العطور', en: 'Perfume Collections' },
        { slug: 'gift-boxes', ar: 'صناديق الهدايا', en: 'Gift Boxes' },
        { slug: 'special-bundles', ar: 'باقات خاصة', en: 'Special Bundles' },
      ],
      image_url: ASSETS.gifts,
      sort_order: 6,
    },
  ];

  const insert = db.prepare(`
    INSERT INTO categories (slug, name_ar, name_en, description_ar, description_en, subcategories_json, image_url, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const tx = db.transaction(() => {
    for (const c of initialCategories) {
      insert.run(
        c.slug,
        c.name_ar,
        c.name_en,
        c.description_ar,
        c.description_en,
        JSON.stringify(c.subcategories),
        c.image_url,
        c.sort_order
      );
    }
  });
  tx();
}

export const DEFAULT_SETTINGS: SiteSettings = {
  hero: {
    headline_en: 'DISCOVER THE ART OF FRAGRANCE',
    headline_ar: 'اكتشف عالم الفخامة والعطور',
    subtitle_en: 'Where elegance meets unforgettable fragrance.',
    subtitle_ar: 'حيث تلتقي الأناقة بروائح تترك أثرًا لا يُنسى.',
    image_url: ASSETS.hero,
  },
  brandStory: {
    headline_en: 'THE ESSENCE OF ELEGANCE',
    headline_ar: 'حكاية من الفخامة والأناقة',
    body_ar:
      'في المندلي للعطور والبخور، نجمع بين الذوق العصري الراقي وأصالة الهوية العطرية الشرقية، لنقدم تجربة اقتناء وإهداء متكاملة تعبّر عن الحضور والتميّز في كل تفصيل.',
    body_en:
      'At ALMANDALI PERFUME & INCENSE, modern refinement meets oriental fragrance identity—bringing together thoughtfully selected perfumes, oud, bakhoor, and gifting presentations.',
    secondary_ar:
      'يمكن لإدارة المتجر تعديل قصة العلامة التجارية وتفاصيلها الرسمية في أي وقت من خلال لوحة التحكم.',
    secondary_en:
      'Store administrators can update the official brand narrative and details at any time from the Admin Dashboard.',
    image_url: ASSETS.oud,
  },
  offers: {
    section_title_ar: 'مجموعات مختارة وإهداءات خاصة',
    section_title_en: 'Curated Collections & Special Editions',
    section_subtitle_ar:
      'مساحة مخصصة لعرض العروض الموسمية والمجموعات الخاصة المعتمدة من إدارة المندلي.',
    section_subtitle_en:
      'Dedicated showcase for official seasonal releases, gift bundles, and store-approved offers managed from the Admin Dashboard.',
    items: [
      {
        id: 'offer-gifts',
        title_ar: 'صناديق الإهداء الفاخرة',
        title_en: 'Signature Gift Coffrets',
        subtitle_ar: 'خيارات إهداء راقية تجمع بين العطور والعود بتغليف أنيق يناسب مختلف المناسبات.',
        subtitle_en: 'Refined presentation boxes pairing perfumes and oud for meaningful occasions.',
        cta_ar: 'استكشف الهدايا',
        cta_en: 'Explore Gift Sets',
        link: '/category/gift-sets',
        image_url: ASSETS.gifts,
        active: true,
      },
      {
        id: 'offer-oud',
        title_ar: 'مجموعة العود والبخور',
        title_en: 'Oud & Bakhoor Selection',
        subtitle_ar: 'تشكيلة مختارة من البخور والعود لتعطير المجالس والمناسبات الخاصة.',
        subtitle_en: 'Selected oud and bakhoor crafted to elevate gatherings and personal rituals.',
        cta_ar: 'تصفح العود والبخور',
        cta_en: 'View Oud & Bakhoor',
        link: '/category/oud-bakhoor',
        image_url: ASSETS.oud,
        active: true,
      },
    ],
  },
  gallery: [
    {
      id: 'gal-1',
      image_url: ASSETS.hero,
      caption_ar: 'تصور بصري تعبيري — مجموعة العطور الشرقية الفاخرة',
      caption_en: 'Editorial visual showcase — Oriental fragrance aesthetic',
    },
    {
      id: 'gal-2',
      image_url: ASSETS.mens,
      caption_ar: 'تصور بصري تعبيري — عطور رجالية بخشب العود',
      caption_en: 'Editorial visual showcase — Woody & masculine notes',
    },
    {
      id: 'gal-3',
      image_url: ASSETS.womens,
      caption_ar: 'تصور بصري تعبيري — أناقة العطور النسائية',
      caption_en: 'Editorial visual showcase — Refined feminine flacons',
    },
    {
      id: 'gal-4',
      image_url: ASSETS.oud,
      caption_ar: 'تصور بصري تعبيري — طقوس العود والبخور',
      caption_en: 'Editorial visual showcase — Oud & bakhoor ritual',
    },
    {
      id: 'gal-5',
      image_url: ASSETS.mists,
      caption_ar: 'تصور بصري تعبيري — معطرات الجسم والشعر',
      caption_en: 'Editorial visual showcase — Body & hair mists',
    },
    {
      id: 'gal-6',
      image_url: ASSETS.gifts,
      caption_ar: 'تصور بصري تعبيري — أطقم الهدايا الفاخرة',
      caption_en: 'Editorial visual showcase — Luxury gifting coffrets',
    },
  ],
  contact: {
    country_ar: 'المملكة الأردنية الهاشمية',
    country_en: 'Jordan',
    address_ar: '',
    address_en: '',
    hours_ar: '',
    hours_en: '',
    phone: '+962780093693',
    whatsapp_number: '+962780093693',
    whatsapp_url: 'https://wa.me/962780093693',
    maps_url: 'https://maps.app.goo.gl/5hE8aiZRMnL6Uj1q9',
    email: '',
    instagram_url: '',
    youtube_url: '',
    delivery_fee_jod: 3,
    free_delivery_threshold_jod: 75,
    cod_enabled: true,
    online_payment_enabled: false,
    online_payment_provider: '',
  },
  policies: {
    privacy_ar:
      'يلتزم متجر المندلي للعطور والبخور بحماية خصوصية بيانات العملاء المستخدمة لإتمام الطلبات والتواصل داخل الأردن. لا تتم مشاركة بياناتكم الشخصية مع أي جهات خارجية إلا بالقدر اللازم لتأكيد الطلب والتوصيل. يمكن للإدارة تعديل نص سياسة الخصوصية بالكامل من لوحة التحكم.',
    privacy_en:
      'ALMANDALI PERFUME & INCENSE respects customer privacy and uses contact and delivery details solely to process orders and fulfill deliveries in Jordan. Store administrators can update this policy in full from the Admin Dashboard.',
    shipping_ar:
      'يتم التوصيل داخل المملكة الأردنية الهاشمية وفق رسوم التوصيل المحددة في سلة الشراء، مع إمكانية متابعة حالة الطلب عبر صفحة تتبع الطلبات أو التواصل عبر واتساب (+962780093693).',
    shipping_en:
      'Orders are delivered across Jordan according to the configured delivery fee at checkout. Customers can track order progress via /track-order or reach us on WhatsApp (+962780093693).',
    returns_ar:
      'للحفاظ على جودة وسلامة منتجات العطور والبخور، تُطبَّق شروط الاستبدال والاسترجاع المعتمدة من إدارة المندلي للعطور والبخور وفق حالة المنتج وعبوته الأصلية غير المفتوحة. يرجى التواصل معنا عبر واتساب (+962780093693) لأي استفسار.',
    returns_en:
      'To uphold fragrance hygiene and quality standards, returns and exchanges follow the official policy set by ALMANDALI PERFUME & INCENSE for unopened items in original packaging. Please contact us on WhatsApp (+962780093693) for assistance.',
  },
};

function seedSettings(): void {
  const existing = db.prepare('SELECT key FROM site_settings WHERE key = ?').get('main');
  if (existing) return;

  db.prepare('INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
    'main',
    JSON.stringify(DEFAULT_SETTINGS),
    new Date().toISOString()
  );
}

function seedDemoProducts(): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (count > 0) return;

  const now = new Date().toISOString();

  const demoProducts = [
    {
      slug: 'sample-royal-oud-reserve',
      name_ar: 'نموذج عرض: عود ملكي شرقي',
      name_en: 'Demo Showcase: Royal Oud Composition',
      category_slug: 'oriental-perfumes',
      subcategory_ar: 'عطور العود',
      subcategory_en: 'Oud Fragrances',
      description_ar:
        'منتج عرض تجريبي يوضح كيفية عرض العطور الشرقية الفاخرة ومواصفاتها في متجر المندلي. يمكن تعديل الاسم والوصف والمكونات والسعر والمخزون أو حذفه من لوحة الإدارة.',
      description_en:
        'Demonstration showcase entry illustrating how oriental fragrances appear in the ALMANDALI catalog. Title, notes, pricing, stock, and imagery are fully editable or removable in the Admin Dashboard.',
      price_jod: 45,
      original_price_jod: null,
      volume_label: '100 ml',
      sizes: [
        { label: '50 ml', price_jod: 28, stock: 8 },
        { label: '100 ml', price_jod: 45, stock: 12 },
      ],
      stock: 12,
      availability_status: 'in_stock',
      fragrance_family_ar: 'شرقي خشبي',
      fragrance_family_en: 'Oriental Woody',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'يُرش على نقاط النبض من مسافة مناسبة — قابل للتعديل وفق إرشادات المتجر.',
      usage_en: 'Apply to pulse points from a comfortable distance — editable per official product guidance.',
      images: [ASSETS.hero, ASSETS.mens],
      is_featured: 1,
      is_bestseller: 1,
      is_promotional: 0,
      is_demo: 1,
    },
    {
      slug: 'sample-noir-wood-mens',
      name_ar: 'نموذج عرض: عطر رجالي خشبي مسائي',
      name_en: 'Demo Showcase: Noir Wood Evening',
      category_slug: 'mens-perfumes',
      subcategory_ar: 'عطور مسائية',
      subcategory_en: 'Evening Fragrances',
      description_ar:
        'نموذج عرض توضيحي لفئة العطور الرجالية. جميع البيانات والسعر المعروض لأغراض العرض التجريبي فقط حتى إدخال المنتجات الفعلية للمتجر.',
      description_en:
        "Demonstration catalog item for Men's Perfumes. Shown for storefront preview only until official store inventory and pricing are entered via Admin.",
      price_jod: 38,
      original_price_jod: null,
      volume_label: '100 ml',
      sizes: [
        { label: '50 ml', price_jod: 24, stock: 10 },
        { label: '100 ml', price_jod: 38, stock: 15 },
      ],
      stock: 15,
      availability_status: 'in_stock',
      fragrance_family_ar: 'خشبي أروماتيك',
      fragrance_family_en: 'Woody Aromatic',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'مثالي للاستخدام المسائي والمناسبات — قابل للتعديل من لوحة الإدارة.',
      usage_en: 'Suitable for evening wear and occasions — editable in Admin.',
      images: [ASSETS.mens, ASSETS.hero],
      is_featured: 1,
      is_bestseller: 1,
      is_promotional: 0,
      is_demo: 1,
    },
    {
      slug: 'sample-amber-bloom-womens',
      name_ar: 'نموذج عرض: عطر نسائي زهري عنبري',
      name_en: 'Demo Showcase: Golden Saffron & Floral',
      category_slug: 'womens-perfumes',
      subcategory_ar: 'عطور أنيقة',
      subcategory_en: 'Elegant Fragrances',
      description_ar:
        'نموذج عرض توضيحي لفئة العطور النسائية يبرز تصميم بطاقة المنتج وصفحة التفاصيل. قابل للاستبدال الكامل بمنتجات المندلي الفعلية.',
      description_en:
        "Demonstration entry for Women's Perfumes showcasing product presentation and variant controls. Replace or edit anytime in the Admin Dashboard.",
      price_jod: 42,
      original_price_jod: null,
      volume_label: '100 ml',
      sizes: [
        { label: '50 ml', price_jod: 26, stock: 6 },
        { label: '100 ml', price_jod: 42, stock: 9 },
      ],
      stock: 9,
      availability_status: 'in_stock',
      fragrance_family_ar: 'زهري شرقي',
      fragrance_family_en: 'Floral Oriental',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'يُرش بلطف على البشرة أو الملابس من مسافة مناسبة.',
      usage_en: 'Mist gently on skin or fabric from an appropriate distance.',
      images: [ASSETS.womens, ASSETS.mists],
      is_featured: 1,
      is_bestseller: 1,
      is_promotional: 0,
      is_demo: 1,
    },
    {
      slug: 'sample-bakhoor-oud-chips',
      name_ar: 'نموذج عرض: بخور ورقائق عود فاخرة',
      name_en: 'Demo Showcase: Heritage Bakhoor & Oud Chips',
      category_slug: 'oud-bakhoor',
      subcategory_ar: 'بخور',
      subcategory_en: 'Bakhoor',
      description_ar:
        'نموذج عرض توضيحي لفئة العود والبخور بالوزن (غرام). يمكن تحديث الوزن الفعلي والسعر والتوفر من لوحة الإدارة.',
      description_en:
        'Demonstration showcase item for Oud & Bakhoor by weight. Update actual weight, pricing, and availability from the Admin Dashboard.',
      price_jod: 30,
      original_price_jod: null,
      volume_label: '50 g',
      sizes: [
        { label: '30 g', price_jod: 20, stock: 5 },
        { label: '50 g', price_jod: 30, stock: 11 },
        { label: '100 g', price_jod: 55, stock: 4 },
      ],
      stock: 11,
      availability_status: 'in_stock',
      fragrance_family_ar: 'عود وبخور',
      fragrance_family_en: 'Oud & Incense',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'يوضع على فحم هادئ أو مبخرة كهربائية مناسبة.',
      usage_en: 'Place over gentle charcoal or an appropriate incense burner.',
      images: [ASSETS.oud],
      is_featured: 1,
      is_bestseller: 1,
      is_promotional: 0,
      is_demo: 1,
    },
    {
      slug: 'sample-silk-hair-body-mist',
      name_ar: 'نموذج عرض: معطر جسم وشعر حريري',
      name_en: 'Demo Showcase: Velvet Body & Hair Mist',
      category_slug: 'body-hair-mists',
      subcategory_ar: 'معطر شعر',
      subcategory_en: 'Hair Mist',
      description_ar:
        'نموذج عرض توضيحي لفئة معطرات الجسم والشعر. جميع القيم والسعر لأغراض المعاينة فقط وقابلة للتعديل الكامل.',
      description_en:
        'Demonstration showcase entry for Body & Hair Mists. Placeholder pricing and details are editable in Admin.',
      price_jod: 18,
      original_price_jod: null,
      volume_label: '150 ml',
      sizes: [{ label: '150 ml', price_jod: 18, stock: 14 }],
      stock: 14,
      availability_status: 'in_stock',
      fragrance_family_ar: 'مسكي ناعم',
      fragrance_family_en: 'Soft Musky',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'يُرش على الجسم أو الشعر من مسافة معتدلة.',
      usage_en: 'Spray lightly on body or hair from a moderate distance.',
      images: [ASSETS.mists],
      is_featured: 1,
      is_bestseller: 0,
      is_promotional: 0,
      is_demo: 1,
    },
    {
      slug: 'sample-signature-gift-coffret',
      name_ar: 'نموذج عرض: صندوق إهداء فاخر (عطر + دهن)',
      name_en: 'Demo Showcase: Signature Perfume & Oud Gift Coffret',
      category_slug: 'gift-sets',
      subcategory_ar: 'أطقم هدايا العطور',
      subcategory_en: 'Perfume Gift Sets',
      description_ar:
        'نموذج عرض توضيحي لأطقم الهدايا الفاخرة. يمكن تخصيص محتويات الطقم وسعره الفعلي من لوحة الإدارة.',
      description_en:
        'Demonstration entry for luxury Gift Sets. Customize actual set contents, pricing, and stock in the Admin Dashboard.',
      price_jod: 65,
      original_price_jod: null,
      volume_label: 'Set · 100 ml + 12 ml',
      sizes: [{ label: 'Full Coffret', price_jod: 65, stock: 4 }],
      stock: 4,
      availability_status: 'low_stock',
      fragrance_family_ar: 'شرقي فاخر',
      fragrance_family_en: 'Luxury Oriental',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'طقم متكامل جاهز للإهداء.',
      usage_en: 'Complete presentation coffret ready for gifting.',
      images: [ASSETS.gifts, ASSETS.hero],
      is_featured: 1,
      is_bestseller: 1,
      is_promotional: 1,
      is_demo: 1,
    },
    {
      slug: 'sample-amber-musk-concentrate',
      name_ar: 'نموذج عرض: عطر عنبر ومسك مركّز',
      name_en: 'Demo Showcase: Amber & Musk Essence',
      category_slug: 'oriental-perfumes',
      subcategory_ar: 'عطور العنبر',
      subcategory_en: 'Amber Fragrances',
      description_ar:
        'نموذج عرض توضيحي لفئة العطور الشرقية المركزة. قابل للتعديل أو الإزالة من لوحة الإدارة.',
      description_en:
        'Demonstration showcase entry for Concentrated Oriental Perfumes. Fully editable or removable via Admin.',
      price_jod: 34,
      original_price_jod: null,
      volume_label: '50 ml',
      sizes: [
        { label: '30 ml', price_jod: 22, stock: 7 },
        { label: '50 ml', price_jod: 34, stock: 8 },
      ],
      stock: 8,
      availability_status: 'in_stock',
      fragrance_family_ar: 'عنبري مسكي',
      fragrance_family_en: 'Amber Musk',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'توضع كمية خفيفة على نقاط النبض.',
      usage_en: 'Apply a light amount to pulse points.',
      images: [ASSETS.hero],
      is_featured: 1,
      is_bestseller: 0,
      is_promotional: 0,
      is_demo: 1,
    },
    {
      slug: 'sample-daylight-fresh-mens',
      name_ar: 'نموذج عرض: عطر رجالي يومي منعش',
      name_en: 'Demo Showcase: Cedar Fresh Everyday',
      category_slug: 'mens-perfumes',
      subcategory_ar: 'عطور يومية',
      subcategory_en: 'Everyday Fragrances',
      description_ar:
        'نموذج عرض توضيحي لفئة العطور الرجالية اليومية المنعشة. جميع التفاصيل قابلة للتعديل من لوحة الإدارة.',
      description_en:
        'Demonstration showcase item for everyday fresh masculine fragrances. Editable in the Admin Dashboard.',
      price_jod: 29,
      original_price_jod: null,
      volume_label: '100 ml',
      sizes: [{ label: '100 ml', price_jod: 29, stock: 10 }],
      stock: 10,
      availability_status: 'in_stock',
      fragrance_family_ar: 'منعش خشبي',
      fragrance_family_en: 'Fresh Woody',
      top_notes_ar: 'قابل للتعديل من لوحة التحكم',
      top_notes_en: 'Editable in Admin Dashboard',
      heart_notes_ar: 'قابل للتعديل من لوحة التحكم',
      heart_notes_en: 'Editable in Admin Dashboard',
      base_notes_ar: 'قابل للتعديل من لوحة التحكم',
      base_notes_en: 'Editable in Admin Dashboard',
      usage_ar: 'مناسب للاستخدام اليومي.',
      usage_en: 'Designed for daily wear.',
      images: [ASSETS.mens],
      is_featured: 1,
      is_bestseller: 0,
      is_promotional: 0,
      is_demo: 1,
    },
  ];

  const stmt = db.prepare(`
    INSERT INTO products (
      slug, name_ar, name_en, category_slug, subcategory_ar, subcategory_en,
      description_ar, description_en, price_jod, original_price_jod, volume_label,
      sizes_json, stock, availability_status, fragrance_family_ar, fragrance_family_en,
      top_notes_ar, top_notes_en, heart_notes_ar, heart_notes_en, base_notes_ar, base_notes_en,
      usage_ar, usage_en, images_json, is_active, is_featured, is_bestseller, is_promotional, is_demo,
      views_count, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 0, ?, ?
    )
  `);

  const tx = db.transaction(() => {
    for (const p of demoProducts) {
      stmt.run(
        p.slug,
        p.name_ar,
        p.name_en,
        p.category_slug,
        p.subcategory_ar,
        p.subcategory_en,
        p.description_ar,
        p.description_en,
        p.price_jod,
        p.original_price_jod,
        p.volume_label,
        JSON.stringify(p.sizes),
        p.stock,
        p.availability_status,
        p.fragrance_family_ar,
        p.fragrance_family_en,
        p.top_notes_ar,
        p.top_notes_en,
        p.heart_notes_ar,
        p.heart_notes_en,
        p.base_notes_ar,
        p.base_notes_en,
        p.usage_ar,
        p.usage_en,
        JSON.stringify(p.images),
        p.is_featured,
        p.is_bestseller,
        p.is_promotional,
        p.is_demo,
        now,
        now
      );
    }
  });
  tx();
}

function seedDemoDiscounts(): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM discounts').get() as { c: number }).c;
  if (count > 0) return;

  db.prepare(
    `INSERT INTO discounts (code, description_ar, description_en, type, value, min_order_jod, is_active, is_demo, usage_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, 0, ?)`
  ).run(
    'DEMO10',
    'كود خصم تجريبي (10%) لاختبار سلة الشراء',
    'Sample demo discount code (10%) for checkout testing',
    'percent',
    10,
    20,
    new Date().toISOString()
  );
}

function seedDemoOrders(): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  if (count > 0) return;

  const prod1 = db.prepare('SELECT id, name_ar, name_en, price_jod, images_json FROM products LIMIT 1').get() as
    | { id: number; name_ar: string; name_en: string; price_jod: number; images_json: string }
    | undefined;
  if (!prod1) return;

  const img1 = (JSON.parse(prod1.images_json || '[]')[0] as string) || ASSETS.hero;
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString();
  const oneDayAgo = new Date(Date.now() - 1 * 86400000).toISOString();
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    // Demo Customer 1
    const c1 = db
      .prepare(
        `INSERT INTO customers (full_name, phone, phone_key, city, area, address, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'عميل تجريبي — طارق المندلي (Demo)',
        '+962790001001',
        normalizePhoneDigits('+962790001001'),
        'عمّان / Amman',
        'عبدون / Abdoun',
        'نموذج عنوان تجريبي للعرض',
        twoDaysAgo,
        now
      );

    // Demo Order 1 (DELIVERED — demonstrates complete history timeline & tracking)
    const o1 = db
      .prepare(
        `INSERT INTO orders (
          order_number, idempotency_key, customer_id, customer_name, customer_phone,
          city, area, delivery_address, notes, items_json, subtotal_jod, delivery_fee_jod,
          discount_code, discount_amount_jod, total_jod, payment_method, channel, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, '', 0, ?, 'cash_on_delivery', 'website', 'DELIVERED', 1, ?, ?)`
      )
      .run(
        'ALM-DEMO-1001',
        'demo-seed-1001',
        c1.lastInsertRowid,
        'عميل تجريبي — طارق المندلي (Demo)',
        '+962790001001',
        'عمّان / Amman',
        'عبدون / Abdoun',
        'نموذج عنوان تجريبي للعرض',
        'طلب تجريبي لتوضيح دورة حياة الطلب في لوحة التحكم وصفحة التتبع',
        prod1.price_jod,
        3,
        prod1.price_jod + 3,
        twoDaysAgo,
        oneDayAgo
      );

    db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name_ar, product_name_en, product_image, size_label, quantity, unit_price_jod, line_total_jod)
       VALUES (?, ?, ?, ?, ?, '100 ml', 1, ?, ?)`
    ).run(o1.lastInsertRowid, prod1.id, prod1.name_ar, prod1.name_en, img1, prod1.price_jod, prod1.price_jod);

    const histStmt = db.prepare(
      `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, note, changed_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    histStmt.run(o1.lastInsertRowid, null, 'NEW', 'Customer Checkout (Demo)', 'Order submitted on storefront', twoDaysAgo);
    histStmt.run(o1.lastInsertRowid, 'NEW', 'CONFIRMED', 'Demo Admin', 'Order confirmed', twoDaysAgo);
    histStmt.run(o1.lastInsertRowid, 'CONFIRMED', 'PROCESSING', 'Demo Admin', 'Fragrance prepared and boxed', oneDayAgo);
    histStmt.run(o1.lastInsertRowid, 'PROCESSING', 'SHIPPED', 'Demo Admin', 'Dispatched with courier', oneDayAgo);
    histStmt.run(o1.lastInsertRowid, 'SHIPPED', 'DELIVERED', 'Demo Admin', 'Delivered and paid (COD)', oneDayAgo);

    // Demo Customer 2 & Order 2 (NEW — ready for owner to test confirming/processing)
    const c2 = db
      .prepare(
        `INSERT INTO customers (full_name, phone, phone_key, city, area, address, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'عميلة تجريبية — سارة الحسن (Demo)',
        '+962780001002',
        normalizePhoneDigits('+962780001002'),
        'إربد / Irbid',
        'شارع الجامعة / University St',
        'نموذج عنوان تجريبي للعرض',
        now,
        now
      );

    const o2 = db
      .prepare(
        `INSERT INTO orders (
          order_number, idempotency_key, customer_id, customer_name, customer_phone,
          city, area, delivery_address, notes, items_json, subtotal_jod, delivery_fee_jod,
          discount_code, discount_amount_jod, total_jod, payment_method, channel, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, '', 0, ?, 'cash_on_delivery', 'website', 'NEW', 1, ?, ?)`
      )
      .run(
        'ALM-DEMO-1002',
        'demo-seed-1002',
        c2.lastInsertRowid,
        'عميلة تجريبية — سارة الحسن (Demo)',
        '+962780001002',
        'إربد / Irbid',
        'شارع الجامعة / University St',
        'نموذج عنوان تجريبي للعرض',
        'طلب تجريبي جديد جاهز لاختبار تغيير الحالة',
        prod1.price_jod * 2,
        0,
        prod1.price_jod * 2,
        now,
        now
      );

    db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name_ar, product_name_en, product_image, size_label, quantity, unit_price_jod, line_total_jod)
       VALUES (?, ?, ?, ?, ?, '100 ml', 2, ?, ?)`
    ).run(
      o2.lastInsertRowid,
      prod1.id,
      prod1.name_ar,
      prod1.name_en,
      img1,
      prod1.price_jod,
      prod1.price_jod * 2
    );

    histStmt.run(o2.lastInsertRowid, null, 'NEW', 'Customer Checkout (Demo)', 'Sample new order ready for review', now);
  });

  tx();
}

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    slug: String(row.slug),
    name_ar: String(row.name_ar),
    name_en: String(row.name_en),
    description_ar: String(row.description_ar),
    description_en: String(row.description_en),
    subcategories: JSON.parse(String(row.subcategories_json || '[]')),
    image_url: String(row.image_url),
    sort_order: Number(row.sort_order),
    is_active: Boolean(row.is_active),
  };
}

export function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name_ar: String(row.name_ar),
    name_en: String(row.name_en),
    category_slug: String(row.category_slug),
    subcategory_ar: String(row.subcategory_ar || ''),
    subcategory_en: String(row.subcategory_en || ''),
    description_ar: String(row.description_ar || ''),
    description_en: String(row.description_en || ''),
    price_jod: Number(row.price_jod),
    original_price_jod:
      row.original_price_jod !== null && row.original_price_jod !== undefined
        ? Number(row.original_price_jod)
        : null,
    volume_label: String(row.volume_label || ''),
    sizes: JSON.parse(String(row.sizes_json || '[]')),
    stock: Number(row.stock),
    availability_status: String(row.availability_status) as Product['availability_status'],
    fragrance_family_ar: String(row.fragrance_family_ar || ''),
    fragrance_family_en: String(row.fragrance_family_en || ''),
    top_notes_ar: String(row.top_notes_ar || ''),
    top_notes_en: String(row.top_notes_en || ''),
    heart_notes_ar: String(row.heart_notes_ar || ''),
    heart_notes_en: String(row.heart_notes_en || ''),
    base_notes_ar: String(row.base_notes_ar || ''),
    base_notes_en: String(row.base_notes_en || ''),
    usage_ar: String(row.usage_ar || ''),
    usage_en: String(row.usage_en || ''),
    images: JSON.parse(String(row.images_json || '[]')),
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    is_featured: Boolean(row.is_featured),
    is_bestseller: Boolean(row.is_bestseller),
    is_promotional: Boolean(row.is_promotional),
    is_demo: Boolean(row.is_demo),
    views_count: Number(row.views_count || 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function getOrderItems(orderId: number): OrderItemRecord[] {
  const rows = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(orderId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    productId: Number(r.product_id || 0),
    name_ar: String(r.product_name_ar),
    name_en: String(r.product_name_en),
    image: String(r.product_image || ''),
    size: String(r.size_label || ''),
    quantity: Number(r.quantity),
    unit_price_jod: Number(r.unit_price_jod),
    line_total_jod: Number(r.line_total_jod),
  }));
}

export function getOrderHistory(orderId: number): OrderStatusHistoryRecord[] {
  const rows = db
    .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC')
    .all(orderId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    order_id: Number(r.order_id),
    previous_status: r.previous_status ? (String(r.previous_status) as OrderStatus) : null,
    new_status: String(r.new_status) as OrderStatus,
    changed_by: String(r.changed_by),
    note: String(r.note || ''),
    changed_at: String(r.changed_at),
  }));
}

export function hydrateOrderRow(row: Record<string, unknown>, includeHistory = false): OrderRecord {
  const orderId = Number(row.id);
  let items = getOrderItems(orderId);
  // Fallback for legacy orders stored only in items_json
  if (items.length === 0 && row.items_json) {
    try {
      const parsed = JSON.parse(String(row.items_json));
      if (Array.isArray(parsed)) {
        items = parsed.map((i: Record<string, unknown>) => ({
          productId: Number(i.productId || 0),
          name_ar: String(i.name_ar || ''),
          name_en: String(i.name_en || ''),
          image: String(i.image || ''),
          size: String(i.size || ''),
          quantity: Number(i.quantity || 1),
          unit_price_jod: Number(i.unit_price_jod || 0),
          line_total_jod: Number(i.line_total_jod || 0),
        }));
      }
    } catch {
      items = [];
    }
  }

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return {
    id: orderId,
    order_number: String(row.order_number),
    customer_id: row.customer_id ? Number(row.customer_id) : null,
    customer_name: String(row.customer_name),
    customer_phone: String(row.customer_phone),
    city: String(row.city || ''),
    area: String(row.area || ''),
    delivery_address: String(row.delivery_address),
    notes: String(row.notes || ''),
    items,
    item_count: itemCount,
    subtotal_jod: Number(row.subtotal_jod),
    delivery_fee_jod: Number(row.delivery_fee_jod || 0),
    discount_code: String(row.discount_code || ''),
    discount_amount_jod: Number(row.discount_amount_jod || 0),
    total_jod: Number(row.total_jod),
    payment_method: (String(row.payment_method || 'cash_on_delivery') as OrderRecord['payment_method']),
    status: String(row.status) as OrderStatus,
    is_demo: Boolean(row.is_demo),
    history: includeHistory ? getOrderHistory(orderId) : undefined,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function mapDiscountRow(row: Record<string, unknown>): DiscountRecord {
  return {
    id: Number(row.id),
    code: String(row.code),
    description_ar: String(row.description_ar || ''),
    description_en: String(row.description_en || ''),
    type: String(row.type) === 'fixed' ? 'fixed' : 'percent',
    value: Number(row.value),
    min_order_jod: Number(row.min_order_jod || 0),
    is_active: Boolean(row.is_active),
    is_demo: Boolean(row.is_demo),
    usage_count: Number(row.usage_count || 0),
    created_at: String(row.created_at),
  };
}

export function getSiteSettings(): SiteSettings {
  const row = db.prepare('SELECT value_json FROM site_settings WHERE key = ?').get('main') as
    | { value_json: string }
    | undefined;
  if (!row) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(row.value_json);
    return {
      hero: { ...DEFAULT_SETTINGS.hero, ...(parsed.hero || {}) },
      brandStory: { ...DEFAULT_SETTINGS.brandStory, ...(parsed.brandStory || {}) },
      offers: { ...DEFAULT_SETTINGS.offers, ...(parsed.offers || {}) },
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : DEFAULT_SETTINGS.gallery,
      contact: { ...DEFAULT_SETTINGS.contact, ...(parsed.contact || {}) },
      policies: { ...DEFAULT_SETTINGS.policies, ...(parsed.policies || {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
