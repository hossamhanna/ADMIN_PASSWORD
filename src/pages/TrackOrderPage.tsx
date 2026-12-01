import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  MessageCircle,
  Package,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { useApp } from '../context/AppContext';
import { getOrderStatusLabel } from '../i18n/translations';
import type { OrderStatus, PublicTrackedOrder } from '../types/store';
import { formatDate, formatJOD, usePageSEO } from '../utils/format';
import { OFFICIAL_WHATSAPP_BASE } from '../utils/whatsapp';

const PROGRESS_STEPS: OrderStatus[] = [
  'NEW',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
];

export const TrackOrderPage: React.FC = () => {
  const { lang, t, searchQueryString, settings } = useApp();

  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState<PublicTrackedOrder | null>(null);

  usePageSEO({
    title: `${t.nav.trackOrder} | ALMANDALI PERFUME & INCENSE`,
    description:
      lang === 'ar'
        ? 'تتبع حالة طلبك من المندلي للعطور والبخور باستخدام رقم الطلب ورقم الهاتف.'
        : 'Track your ALMANDALI PERFUME & INCENSE order status using your Order ID and phone number.',
  });

  useEffect(() => {
    const params = new URLSearchParams(searchQueryString);
    const prefilled = params.get('order');
    if (prefilled) {
      setOrderNumber(prefilled.toUpperCase());
    }
  }, [searchQueryString]);

  const handleTrack = async (e?: React.FormEvent, overrideOrder?: string, overridePhone?: string) => {
    if (e) e.preventDefault();
    const ord = (overrideOrder ?? orderNumber).trim().toUpperCase();
    const ph = (overridePhone ?? phone).trim();

    setError('');
    if (!ord || !ph) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال رقم الطلب ورقم الهاتف المستخدم عند الطلب.'
          : 'Please enter both your Order ID and phone number.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_number: ord, phone: ph }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTracked(null);
        setError(
          lang === 'ar'
            ? 'لم يتم العثور على طلب مطابق. يرجى التأكد من رقم الطلب ورقم الهاتف.'
            : data.error || 'Order not found. Please check your Order ID and phone number.'
        );
        return;
      }
      setTracked(data.order);
    } catch {
      setError(
        lang === 'ar' ? 'تعذر الاتصال بالخادم حاليًا.' : 'Unable to reach tracking service.'
      );
    } finally {
      setLoading(false);
    }
  };

  const currentStepIdx = tracked ? PROGRESS_STEPS.indexOf(tracked.status) : -1;
  const whatsappUrl = settings?.contact.whatsapp_url || OFFICIAL_WHATSAPP_BASE;

  return (
    <div className="bg-[#F5F0E7] min-h-screen py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Heading */}
        <div className="text-center max-w-xl mx-auto space-y-3">
          <p className="text-xs tracking-[0.22em] text-[#704C35] uppercase">
            {lang === 'ar' ? 'خدمة العملاء — الأردن' : 'CUSTOMER CARE — JORDAN'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#171511]">
            {lang === 'ar' ? 'تتبع حالة طلبك' : 'Track Your Order'}
          </h1>
          <p className="text-sm text-[#33302B]/80">
            {lang === 'ar'
              ? 'أدخل رقم الطلب ورقم الهاتف المسجل أثناء إتمام الطلب لمتابعة حالة الشحنة وسجل التحديثات بأمان.'
              : 'Enter your Order ID and the phone number used during checkout to check live status and update history securely.'}
          </p>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleTrack}
          className="bg-[#FAF7F2] border border-[#171511]/12 p-6 sm:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                {lang === 'ar' ? 'رقم الطلب *' : 'Order ID *'}
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="ALM-20260101-XXXX"
                className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm uppercase outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                {lang === 'ar' ? 'رقم الهاتف المسجل *' : 'Phone Number *'}
              </label>
              <input
                type="tel"
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+962 7X XXX XXXX"
                className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#704C35] bg-white border border-[#704C35]/40 p-3"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-[11px] text-[#33302B]/70">
              {lang === 'ar' ? 'تجربة طلب عرض:' : 'Try sample demo order:'}{' '}
              <button
                type="button"
                onClick={() => {
                  setOrderNumber('ALM-DEMO-1001');
                  setPhone('+962790001001');
                  handleTrack(undefined, 'ALM-DEMO-1001', '+962790001001');
                }}
                className="font-semibold text-[#704C35] underline underline-offset-2 cursor-pointer"
                dir="ltr"
              >
                ALM-DEMO-1001
              </button>
            </p>

            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-semibold hover:bg-[#704C35] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4 text-[#C6A15B]" />
              <span>
                {loading
                  ? lang === 'ar'
                    ? 'جاري البحث...'
                    : 'Searching...'
                  : lang === 'ar'
                  ? 'تتبع الطلب'
                  : 'Track Order'}
              </span>
            </button>
          </div>
        </form>

        {/* Tracked Order Result (Strict privacy — no street address or personal details shown) */}
        {tracked && (
          <div className="bg-[#FAF7F2] border border-[#C6A15B]/50 p-6 sm:p-8 space-y-8">
            {/* Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#171511]/10">
              <div>
                <p className="text-xs text-[#33302B]/65">
                  {lang === 'ar' ? 'رقم الطلب' : 'Order ID'}
                </p>
                <h2 className="text-xl font-semibold text-[#171511] tabular-nums" dir="ltr">
                  {tracked.order_number}
                </h2>
                <p className="text-xs text-[#33302B]/70 mt-0.5">
                  {formatDate(tracked.created_at, lang)}
                </p>
              </div>

              <div className="flex items-center gap-6">
                <div className="text-end">
                  <p className="text-xs text-[#33302B]/65">
                    {lang === 'ar' ? 'الحالة الحالية' : 'Current Status'}
                  </p>
                  <p className="text-base font-semibold text-[#704C35]">
                    {getOrderStatusLabel(tracked.status, lang)}
                  </p>
                </div>
                <div className="text-end">
                  <p className="text-xs text-[#33302B]/65">{t.cart.total}</p>
                  <p className="text-base font-semibold text-[#171511] tabular-nums">
                    {formatJOD(tracked.total_jod, lang)}
                  </p>
                </div>
              </div>
            </div>

            {/* Visual Status Progress Stepper */}
            {tracked.status === 'CANCELLED' ? (
              <div className="bg-white border border-[#704C35]/40 p-5 flex items-center gap-3 text-sm text-[#704C35]">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'تم إلغاء هذا الطلب. للاستفسار يرجى التواصل مع خدمة العملاء عبر واتساب.'
                    : 'This order has been cancelled. Please contact our customer care team on WhatsApp for assistance.'}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {PROGRESS_STEPS.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  const active = idx === currentStepIdx;
                  return (
                    <div key={step} className="flex flex-col items-center text-center gap-2">
                      <div
                        className={`w-9 h-9 flex items-center justify-center border text-xs font-semibold transition-colors ${
                          done
                            ? 'bg-[#171511] border-[#171511] text-[#C6A15B]'
                            : 'bg-white border-[#171511]/20 text-[#33302B]/40'
                        }`}
                      >
                        {done ? <Check className="w-4 h-4" /> : idx + 1}
                      </div>
                      <span
                        className={`text-[11px] sm:text-xs leading-tight ${
                          active
                            ? 'font-semibold text-[#171511]'
                            : done
                            ? 'text-[#33302B]'
                            : 'text-[#33302B]/50'
                        }`}
                      >
                        {getOrderStatusLabel(step, lang)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Ordered Items */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#171511] flex items-center gap-2">
                <Package className="w-4 h-4 text-[#704C35]" />
                <span>{lang === 'ar' ? 'منتجات الطلب' : 'Ordered Products'}</span>
              </h3>
              <ul className="divide-y divide-[#171511]/10 bg-white border border-[#171511]/10">
                {tracked.items.map((item, idx) => (
                  <li key={idx} className="p-4 flex items-center gap-4 text-sm">
                    <div className="w-14 h-14 bg-[#F5F0E7] border border-[#171511]/10 shrink-0 overflow-hidden">
                      <LuxuryImage
                        src={item.image}
                        alt={lang === 'ar' ? item.name_ar : item.name_en}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#171511]">
                        {lang === 'ar' ? item.name_ar : item.name_en}
                      </p>
                      <p className="text-xs text-[#33302B]/70 mt-0.5 tabular-nums">
                        {item.size ? `${item.size} · ` : ''}
                        {item.quantity} × {formatJOD(item.unit_price_jod, lang)}
                      </p>
                    </div>
                    <span className="font-semibold text-[#171511] tabular-nums">
                      {formatJOD(item.line_total_jod, lang)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Status History Timeline */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#171511] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#704C35]" />
                <span>{lang === 'ar' ? 'سجل تحديثات الطلب' : 'Status History'}</span>
              </h3>
              <div className="bg-white border border-[#171511]/10 divide-y divide-[#171511]/8">
                {tracked.history.map((h) => (
                  <div
                    key={h.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#171511]">
                        {getOrderStatusLabel(h.new_status, lang)}
                      </p>
                      {h.note && <p className="text-[#33302B]/75">{h.note}</p>}
                    </div>
                    <span className="text-[#33302B]/65 tabular-nums">
                      {formatDate(h.changed_at, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Support CTA */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#171511]/10 text-xs">
              <span className="text-[#33302B]/75 inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#704C35]" />
                {lang === 'ar'
                  ? 'هل لديك استفسار حول موعد التوصيل؟'
                  : 'Have a question about delivery timing?'}
              </span>
              <a
                href={`${whatsappUrl}?text=${encodeURIComponent(
                  lang === 'ar'
                    ? `مرحباً المندلي، أرغب بالاستفسار عن طلبي رقم: ${tracked.order_number}`
                    : `Hello ALMANDALI, I would like to inquire about my order #${tracked.order_number}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#171511] hover:text-[#704C35]"
              >
                <MessageCircle className="w-4 h-4 text-[#C6A15B]" />
                <span>{t.sections.chatWhatsapp}</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
