import type { CartItem, Language, OrderItemRecord, OrderRecord, OrderStatus } from '../types/store';

export const OFFICIAL_WHATSAPP_BASE = 'https://wa.me/962780093693';

export interface WhatsAppOrderPayload {
  orderNumber?: string;
  customerName: string;
  customerPhone: string;
  city?: string;
  area?: string;
  deliveryAddress: string;
  notes?: string;
  items: OrderItemRecord[];
  subtotalJod: number;
  deliveryFeeJod: number;
  discountAmountJod?: number;
  totalJod: number;
  lang: Language;
}

export function buildWhatsAppOrderMessage(payload: WhatsAppOrderPayload): string {
  const {
    orderNumber,
    customerName,
    customerPhone,
    city,
    area,
    deliveryAddress,
    notes,
    items,
    subtotalJod,
    deliveryFeeJod,
    discountAmountJod = 0,
    totalJod,
    lang,
  } = payload;

  if (lang === 'ar') {
    const lines: string[] = ['مرحباً المندلي للعطور والبخور،', ''];
    if (orderNumber) {
      lines.push(`استفسار / متابعة حول الطلب رقم: ${orderNumber}`);
    } else {
      lines.push('أرغب في تقديم طلب جديد:');
    }
    lines.push('');

    items.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.name_ar} (${item.size || 'قياسي'}) × ${item.quantity} — ${item.line_total_jod.toFixed(2)} د.أ`);
    });

    lines.push('');
    lines.push(`المجموع الفرعي: ${subtotalJod.toFixed(2)} د.أ`);
    if (discountAmountJod > 0) {
      lines.push(`الخصم: -${discountAmountJod.toFixed(2)} د.أ`);
    }
    lines.push(`رسوم التوصيل: ${deliveryFeeJod > 0 ? `${deliveryFeeJod.toFixed(2)} د.أ` : 'مجاني'}`);
    lines.push(`الإجمالي النهائي: ${totalJod.toFixed(2)} د.أ`);
    lines.push('');
    lines.push(`العميل: ${customerName}`);
    lines.push(`الهاتف: ${customerPhone}`);
    lines.push(`العنوان: ${[city, area, deliveryAddress].filter(Boolean).join(' - ')}`);
    if (notes && notes.trim()) {
      lines.push(`ملاحظات: ${notes.trim()}`);
    }
    return lines.join('\n');
  }

  const lines: string[] = ['Hello ALMANDALI PERFUME & INCENSE,', ''];
  if (orderNumber) {
    lines.push(`Regarding Order #${orderNumber}:`);
  } else {
    lines.push('I would like to place an order:');
  }
  lines.push('');

  items.forEach((item, idx) => {
    lines.push(`${idx + 1}. ${item.name_en} (${item.size || 'Standard'}) × ${item.quantity} — ${item.line_total_jod.toFixed(2)} JOD`);
  });

  lines.push('');
  lines.push(`Subtotal: ${subtotalJod.toFixed(2)} JOD`);
  if (discountAmountJod > 0) {
    lines.push(`Discount: -${discountAmountJod.toFixed(2)} JOD`);
  }
  lines.push(`Delivery Fee: ${deliveryFeeJod > 0 ? `${deliveryFeeJod.toFixed(2)} JOD` : 'Complimentary'}`);
  lines.push(`Final Total: ${totalJod.toFixed(2)} JOD`);
  lines.push('');
  lines.push(`Customer: ${customerName}`);
  lines.push(`Phone: ${customerPhone}`);
  lines.push(`Address: ${[city, area, deliveryAddress].filter(Boolean).join(', ')}`);
  if (notes && notes.trim()) {
    lines.push(`Notes: ${notes.trim()}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(
  payload: WhatsAppOrderPayload,
  baseUrl = OFFICIAL_WHATSAPP_BASE
): string {
  const message = buildWhatsAppOrderMessage(payload);
  return `${baseUrl}?text=${encodeURIComponent(message)}`;
}

export function buildCartWhatsAppUrl(
  cart: CartItem[],
  subtotal: number,
  deliveryFee: number,
  total: number,
  lang: Language,
  baseUrl = OFFICIAL_WHATSAPP_BASE
): string {
  const lines =
    lang === 'ar'
      ? [
          'مرحباً المندلي للعطور والبخور،',
          '',
          'أرغب بالاستفسار عن المنتجات الموجودة في سلتي:',
          ...cart.map(
            (i, idx) =>
              `${idx + 1}. ${i.name_ar} (${i.size || 'قياسي'}) × ${i.quantity} — ${(
                i.price_jod * i.quantity
              ).toFixed(2)} د.أ`
          ),
          '',
          `المجموع الفرعي: ${subtotal.toFixed(2)} د.أ`,
          `التوصيل: ${deliveryFee > 0 ? `${deliveryFee.toFixed(2)} د.أ` : 'مجاني'}`,
          `الإجمالي: ${total.toFixed(2)} د.أ`,
        ]
      : [
          'Hello ALMANDALI PERFUME & INCENSE,',
          '',
          'I have a question regarding my shopping cart:',
          ...cart.map(
            (i, idx) =>
              `${idx + 1}. ${i.name_en} (${i.size || 'Standard'}) × ${i.quantity} — ${(
                i.price_jod * i.quantity
              ).toFixed(2)} JOD`
          ),
          '',
          `Subtotal: ${subtotal.toFixed(2)} JOD`,
          `Delivery: ${deliveryFee > 0 ? `${deliveryFee.toFixed(2)} JOD` : 'Complimentary'}`,
          `Total: ${total.toFixed(2)} JOD`,
        ];

  return `${baseUrl}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildSingleProductWhatsAppUrl(
  params: {
    nameAr: string;
    nameEn: string;
    size: string;
    quantity: number;
    unitPriceJod: number;
    lang: Language;
  },
  baseUrl = OFFICIAL_WHATSAPP_BASE
): string {
  const total = (params.unitPriceJod * params.quantity).toFixed(2);
  const text =
    params.lang === 'ar'
      ? [
          'مرحباً المندلي للعطور والبخور،',
          '',
          'أرغب بالاستفسار عن المنتج التالي:',
          `المنتج: ${params.nameAr}`,
          params.size ? `الحجم / الوزن: ${params.size}` : '',
          `الكمية: ${params.quantity}`,
          `السعر الإجمالي: ${total} د.أ`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          'Hello ALMANDALI,',
          '',
          'I would like to inquire about the following item:',
          `Product: ${params.nameEn}`,
          params.size ? `Size: ${params.size}` : '',
          `Quantity: ${params.quantity}`,
          `Total: ${total} JOD`,
        ]
          .filter(Boolean)
          .join('\n');

  return `${baseUrl}?text=${encodeURIComponent(text)}`;
}

// Manual Admin -> Customer WhatsApp Notification Link (Part 6 & Part 7)
export function buildAdminToCustomerWhatsAppUrl(
  order: OrderRecord,
  statusLabel: string,
  lang: Language
): string {
  const digits = order.customer_phone.replace(/\D/g, '');
  const formattedPhone = digits.startsWith('07') ? `962${digits.slice(1)}` : digits;

  const statusText: Record<OrderStatus, { ar: string; en: string }> = {
    NEW: { ar: 'تم استلام طلبكم بنجاح', en: 'has been received' },
    CONFIRMED: { ar: 'تم تأكيد طلبكم بنجاح', en: 'has been confirmed' },
    PROCESSING: { ar: 'طلبكم قيد التجهيز حاليًا', en: 'is currently being prepared' },
    SHIPPED: { ar: 'تم شحن طلبكم وهو في طريقه إليكم', en: 'has been shipped and is on its way' },
    DELIVERED: { ar: 'تم تسليم طلبكم بنجاح، شكرًا لتسوقكم من المندلي', en: 'has been delivered. Thank you for choosing ALMANDALI' },
    CANCELLED: { ar: 'تم إلغاء طلبكم بناءً على التحديث المسجل', en: 'has been cancelled' },
  };

  const msg =
    lang === 'ar'
      ? [
          `مرحباً ${order.customer_name}،`,
          `معكم المندلي للعطور والبخور.`,
          '',
          `تحديث حول طلبكم رقم: ${order.order_number}`,
          `الحالة الحالية: ${statusLabel} — ${statusText[order.status].ar}.`,
          `قيمة الطلب: ${order.total_jod.toFixed(2)} د.أ`,
          '',
          'يمكنكم متابعة الطلب عبر صفحة تتبع الطلبات في موقعنا.',
        ].join('\n')
      : [
          `Hello ${order.customer_name},`,
          `Greetings from ALMANDALI PERFUME & INCENSE.`,
          '',
          `Update on Order #${order.order_number}:`,
          `Current Status: ${statusLabel} — your order ${statusText[order.status].en}.`,
          `Order Total: ${order.total_jod.toFixed(2)} JOD`,
          '',
          'You may track your order anytime on our Track Order page.',
        ].join('\n');

  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
}
