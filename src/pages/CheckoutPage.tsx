import React, { useMemo, useRef, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageCircle,
  PackageCheck,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { useApp } from '../context/AppContext';
import { getOrderStatusLabel } from '../i18n/translations';
import type { OrderRecord } from '../types/store';
import { formatDate, formatJOD, usePageSEO } from '../utils/format';
import { buildWhatsAppOrderUrl } from '../utils/whatsapp';

const JORDAN_CITIES = [
  { ar: 'عمّان', en: 'Amman' },
  { ar: 'الزرقاء', en: 'Zarqa' },
  { ar: 'إربد', en: 'Irbid' },
  { ar: 'العقبة', en: 'Aqaba' },
  { ar: 'السلط', en: 'Salt' },
  { ar: 'مادبا', en: 'Madaba' },
  { ar: 'الكرك', en: 'Karak' },
  { ar: 'جرش', en: 'Jerash' },
  { ar: 'عجلون', en: 'Ajloun' },
  { ar: 'المفرق', en: 'Mafraq' },
  { ar: 'معان', en: 'Maan' },
  { ar: 'الطفيلة', en: 'Tafilah' },
];

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const CheckoutPage: React.FC = () => {
  const {
    lang,
    t,
    cart,
    cartSubtotal,
    settings,
    activeDemoDiscounts,
    clearCart,
    navigate,
  } = useApp();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState(lang === 'ar' ? 'عمّان' : 'Amman');
  const [area, setArea] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Discount state
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);

  // Submission & duplicate-prevention state
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  usePageSEO({
    title: `${t.checkout.title} | ALMANDALI PERFUME & INCENSE`,
    description: t.checkout.subtitle,
  });

  const codEnabled = settings?.contact.cod_enabled !== false;

  const discountAmount = appliedPromo ? Math.min(cartSubtotal, appliedPromo.discountAmount) : 0;
  const discountedSubtotal = useMemo(
    () => Math.max(0, Number((cartSubtotal - discountAmount).toFixed(2))),
    [cartSubtotal, discountAmount]
  );

  const computedDeliveryFee = useMemo(() => {
    if (cart.length === 0 || !settings) return 0;
    const fee = Number(settings.contact.delivery_fee_jod || 0);
    const threshold = settings.contact.free_delivery_threshold_jod;
    if (threshold !== null && threshold > 0 && discountedSubtotal >= threshold) return 0;
    return fee;
  }, [cart.length, discountedSubtotal, settings]);

  const finalTotal = useMemo(
    () => Number((discountedSubtotal + computedDeliveryFee).toFixed(2)),
    [discountedSubtotal, computedDeliveryFee]
  );

  const handleApplyPromo = async (overrideCode?: string) => {
    const code = (overrideCode ?? promoInput).trim().toUpperCase();
    if (!code) return;
    setPromoError('');
    setPromoLoading(true);
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal: cartSubtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        setPromoError(
          data.error ||
            (lang === 'ar' ? 'كود الخصم غير صالح أو غير مفعّل.' : 'Discount code is invalid.')
        );
        return;
      }
      setPromoInput(data.code);
      setAppliedPromo({ code: data.code, discountAmount: Number(data.discount_amount_jod || 0) });
    } catch {
      setPromoError(lang === 'ar' ? 'تعذر التحقق من الكود.' : 'Could not validate code.');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (!codEnabled) {
      setError(t.checkout.codDisabledNotice);
      return;
    }
    if (customerName.trim().length < 2) {
      setError(lang === 'ar' ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.');
      return;
    }
    if (!/^[+\d\s()-]{7,25}$/.test(customerPhone.trim())) {
      setError(
        lang === 'ar' ? 'يرجى إدخال رقم هاتف أردني صحيح.' : 'Please enter a valid phone number.'
      );
      return;
    }
    if (city.trim().length < 2) {
      setError(lang === 'ar' ? 'يرجى اختيار المدينة.' : 'Please select your city.');
      return;
    }
    if (area.trim().length < 2) {
      setError(
        lang === 'ar' ? 'يرجى إدخال المنطقة أو الحي.' : 'Please enter your area or neighborhood.'
      );
      return;
    }
    if (deliveryAddress.trim().length < 4) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال عنوان التوصيل التفصيلي.'
          : 'Please enter your detailed delivery address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          city: city.trim(),
          area: area.trim(),
          delivery_address: deliveryAddress.trim(),
          notes: notes.trim(),
          discount_code: appliedPromo?.code || '',
          payment_method: 'cash_on_delivery',
          idempotency_key: idempotencyKeyRef.current,
          items: cart.map((c) => ({
            productId: c.productId,
            size: c.size,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit order');
      }
      setConfirmedOrder(data.order);
      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================================
  // ORDER CONFIRMATION VIEW (Website-confirmed order + Track Order + Optional WhatsApp)
  // =========================================================================
  if (confirmedOrder) {
    const whatsappUrl = buildWhatsAppOrderUrl(
      {
        orderNumber: confirmedOrder.order_number,
        customerName: confirmedOrder.customer_name,
        customerPhone: confirmedOrder.customer_phone,
        city: confirmedOrder.city,
        area: confirmedOrder.area,
        deliveryAddress: confirmedOrder.delivery_address,
        notes: confirmedOrder.notes,
        items: confirmedOrder.items,
        subtotalJod: confirmedOrder.subtotal_jod,
        deliveryFeeJod: confirmedOrder.delivery_fee_jod,
        discountAmountJod: confirmedOrder.discount_amount_jod,
        totalJod: confirmedOrder.total_jod,
        lang,
      },
      settings?.contact.whatsapp_url
    );

    return (
      <div className="bg-[#F5F0E7] min-h-screen py-12 lg:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="bg-[#FAF7F2] border border-[#C6A15B]/60 p-7 sm:p-10 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-[#171511] text-[#C6A15B] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl sm:text-3xl font-semibold text-[#171511]">
                  {t.checkout.confirmedTitle}
                </h1>
                <p className="text-sm text-[#33302B]/85 leading-relaxed">
                  {t.checkout.confirmedNotice}
                </p>
              </div>
            </div>

            {/* Key Order Identifiers */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-y border-[#171511]/12 text-sm">
              <div>
                <span className="text-[11px] text-[#33302B]/65 block">
                  {t.checkout.orderReference}
                </span>
                <span className="font-semibold text-[#171511] tabular-nums" dir="ltr">
                  {confirmedOrder.order_number}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#33302B]/65 block">
                  {t.checkout.orderStatusLabel}
                </span>
                <span className="font-semibold text-[#704C35]">
                  {getOrderStatusLabel(confirmedOrder.status, lang)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#33302B]/65 block">
                  {t.checkout.paymentMethod}
                </span>
                <span className="font-medium text-[#171511]">{t.checkout.codLabel}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#33302B]/65 block">{t.cart.total}</span>
                <span className="font-semibold text-[#171511] tabular-nums">
                  {formatJOD(confirmedOrder.total_jod, lang)}
                </span>
              </div>
            </div>

            {/* Customer & Delivery Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-[#171511]/10 p-5 text-xs space-y-0">
              <div className="space-y-1">
                <p className="font-semibold text-[#171511]">
                  {lang === 'ar' ? 'بيانات العميل' : 'Customer Details'}
                </p>
                <p className="text-[#33302B]">{confirmedOrder.customer_name}</p>
                <p className="text-[#33302B] tabular-nums" dir="ltr">
                  {confirmedOrder.customer_phone}
                </p>
                <p className="text-[#33302B]/70">{formatDate(confirmedOrder.created_at, lang)}</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#171511]">
                  {lang === 'ar' ? 'عنوان التوصيل' : 'Delivery Address'}
                </p>
                <p className="text-[#33302B]">
                  {[confirmedOrder.city, confirmedOrder.area].filter(Boolean).join(' — ')}
                </p>
                <p className="text-[#33302B]/85">{confirmedOrder.delivery_address}</p>
                {confirmedOrder.notes && (
                  <p className="text-[#704C35] pt-1">{confirmedOrder.notes}</p>
                )}
              </div>
            </div>

            {/* Ordered Products */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#171511]">
                {lang === 'ar' ? 'المنتجات المطلوبة' : 'Ordered Items'}
              </h2>
              <ul className="divide-y divide-[#171511]/10 bg-white border border-[#171511]/10">
                {confirmedOrder.items.map((item, idx) => (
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
                    <span className="font-semibold text-[#171511] tabular-nums shrink-0">
                      {formatJOD(item.line_total_jod, lang)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="bg-white border border-[#171511]/10 p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#33302B]">
                  <span>{t.cart.subtotal}</span>
                  <span className="tabular-nums">
                    {formatJOD(confirmedOrder.subtotal_jod, lang)}
                  </span>
                </div>
                {confirmedOrder.discount_amount_jod > 0 && (
                  <div className="flex justify-between text-[#704C35]">
                    <span>
                      {t.cart.discount}{' '}
                      {confirmedOrder.discount_code ? `(${confirmedOrder.discount_code})` : ''}
                    </span>
                    <span className="tabular-nums">
                      -{formatJOD(confirmedOrder.discount_amount_jod, lang)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#33302B]">
                  <span>{t.cart.deliveryFee}</span>
                  <span className="tabular-nums">
                    {confirmedOrder.delivery_fee_jod > 0
                      ? formatJOD(confirmedOrder.delivery_fee_jod, lang)
                      : t.cart.freeDelivery}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#171511] pt-2 border-t border-[#171511]/10">
                  <span>{t.cart.total}</span>
                  <span className="tabular-nums">{formatJOD(confirmedOrder.total_jod, lang)}</span>
                </div>
              </div>
            </div>

            {/* Primary Actions: Track Order + Optional WhatsApp Contact */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  navigate(`/track-order?order=${encodeURIComponent(confirmedOrder.order_number)}`)
                }
                className="flex-1 py-3.5 px-6 bg-[#171511] text-[#F5F0E7] text-sm font-semibold hover:bg-[#704C35] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <PackageCheck className="w-4 h-4 text-[#C6A15B]" />
                <span>{t.checkout.trackOrderCta}</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3.5 px-5 bg-white border border-[#171511]/25 text-[#171511] text-xs sm:text-sm font-medium hover:border-[#C6A15B] hover:text-[#704C35] transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-[#704C35]" />
                <span>{t.checkout.openWhatsappOptional}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-60" />
              </a>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="text-xs font-medium text-[#704C35] hover:text-[#171511] underline underline-offset-4 cursor-pointer"
              >
                {t.checkout.backToShop}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Empty Cart Guard
  if (cart.length === 0) {
    return (
      <div className="bg-[#F5F0E7] min-h-screen py-20 px-4">
        <div className="max-w-lg mx-auto bg-[#FAF7F2] border border-[#171511]/10 p-12 text-center space-y-5">
          <ShoppingBag className="w-10 h-10 text-[#C6A15B] mx-auto" strokeWidth={1.4} />
          <h1 className="text-xl font-semibold text-[#171511]">{t.cart.emptyTitle}</h1>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F5F0E7] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2 mb-10">
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#171511]">{t.checkout.title}</h1>
          <p className="text-sm sm:text-base text-[#33302B]/80">{t.checkout.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Customer & Delivery Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-[#FAF7F2] border border-[#171511]/10 p-6 sm:p-8 space-y-6"
          >
            <div className="pb-3 border-b border-[#171511]/10">
              <h2 className="text-base font-semibold text-[#171511]">
                {lang === 'ar' ? '1. بيانات العميل والتوصيل' : '1. Customer & Delivery Information'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                  {t.checkout.fullName} *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم الثلاثي أو الكامل' : 'Your full name'}
                  className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                  {t.checkout.phone} *
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  placeholder="+962 7X XXX XXXX"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none text-start"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                  {t.checkout.city} *
                </label>
                <select
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
                >
                  {JORDAN_CITIES.map((c) => {
                    const label = lang === 'ar' ? c.ar : c.en;
                    return (
                      <option key={c.en} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                  {t.checkout.area} *
                </label>
                <input
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: عبدون، الشميساني، الصويفية' : 'e.g. Abdoun, Sweifieh'}
                  className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                {t.checkout.address} *
              </label>
              <textarea
                rows={3}
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'اسم الشارع، رقم البناية، الطابق، وأقرب معلم'
                    : 'Street name, building number, floor, nearest landmark'
                }
                className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                {t.checkout.notes}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'أوقات التوصيل المفضلة أو تعليمات التغليف كهدية'
                    : 'Preferred delivery time or gift wrapping instructions'
                }
                className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
              />
            </div>

            {/* Payment Method Section */}
            <div className="pt-4 border-t border-[#171511]/10 space-y-3">
              <h2 className="text-base font-semibold text-[#171511]">
                {lang === 'ar' ? '2. طريقة الدفع' : '2. Payment Method'}
              </h2>

              {codEnabled ? (
                <label className="flex items-start gap-3 p-4 bg-white border-2 border-[#C6A15B] cursor-pointer">
                  <input
                    type="radio"
                    name="payment_method"
                    value="cash_on_delivery"
                    checked
                    readOnly
                    className="mt-1 accent-[#171511]"
                  />
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#171511]">
                      <Banknote className="w-4 h-4 text-[#704C35]" />
                      <span>{t.checkout.codLabel}</span>
                    </div>
                    <p className="text-xs text-[#33302B]/75">{t.checkout.codDesc}</p>
                  </div>
                </label>
              ) : (
                <div className="p-4 bg-white border border-[#704C35]/40 text-xs text-[#704C35]">
                  {t.checkout.codDisabledNotice}
                </div>
              )}

              {/* Honest Disabled Card Payment Note */}
              <div className="flex items-start gap-3 p-4 bg-[#F5F0E7]/60 border border-[#171511]/10 opacity-80">
                <CreditCard className="w-4 h-4 text-[#33302B]/60 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold text-[#33302B]">{t.cart.onlinePaymentTitle}</p>
                  <p className="text-[#33302B]/70">{t.cart.onlinePaymentNotConfigured}</p>
                </div>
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

            <button
              type="submit"
              disabled={submitting || !codEnabled}
              className="w-full py-4 px-6 bg-[#171511] text-[#F5F0E7] text-sm font-semibold hover:bg-[#704C35] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-[#C6A15B]" />
              <span>{submitting ? t.checkout.submitting : t.checkout.submitOrder}</span>
            </button>
          </form>

          {/* Complete Order Summary Sidebar */}
          <aside className="lg:col-span-5 bg-[#FAF7F2] border border-[#171511]/12 p-6 sm:p-8 space-y-6 sticky top-24">
            <h2 className="text-lg font-semibold text-[#171511] pb-3 border-b border-[#171511]/10">
              {t.checkout.orderSummary}
            </h2>

            {/* Itemized list WITH images, sizes, quantities, and unit prices */}
            <ul className="divide-y divide-[#171511]/10 text-sm">
              {cart.map((item) => {
                const name = lang === 'ar' ? item.name_ar : item.name_en;
                return (
                  <li
                    key={`${item.productId}-${item.size}`}
                    className="py-3.5 flex items-center gap-3.5"
                  >
                    <div className="w-16 h-16 bg-white border border-[#171511]/10 shrink-0 overflow-hidden">
                      <LuxuryImage src={item.image} alt={name} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#171511] line-clamp-1">{name}</p>
                      <p className="text-xs text-[#33302B]/70 mt-0.5 tabular-nums">
                        {item.size ? `${item.size} · ` : ''}
                        {item.quantity} × {formatJOD(item.price_jod, lang)}
                      </p>
                    </div>
                    <span className="tabular-nums font-semibold text-[#171511] shrink-0">
                      {formatJOD(item.price_jod * item.quantity, lang)}
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Promo / Discount Code */}
            <div className="pt-3 border-t border-[#171511]/10 space-y-2.5">
              <label className="text-xs font-semibold text-[#171511] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#704C35]" />
                <span>{t.checkout.promoCode}</span>
              </label>

              {appliedPromo ? (
                <div className="flex items-center justify-between bg-white border border-[#C6A15B] px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#171511]" dir="ltr">
                      {appliedPromo.code}
                    </span>
                    <span className="text-[#704C35] ms-2 tabular-nums">
                      (-{formatJOD(discountAmount, lang)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedPromo(null);
                      setPromoInput('');
                    }}
                    className="text-[#33302B]/60 hover:text-[#171511] cursor-pointer"
                    aria-label={t.checkout.removePromo}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="DEMO10"
                    className="flex-1 bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-3 py-2 text-xs uppercase outline-none"
                  />
                  <button
                    type="button"
                    disabled={promoLoading || !promoInput.trim()}
                    onClick={() => handleApplyPromo()}
                    className="px-4 py-2 bg-[#171511] text-[#F5F0E7] text-xs font-medium hover:bg-[#704C35] disabled:opacity-50 cursor-pointer"
                  >
                    {t.checkout.applyPromo}
                  </button>
                </div>
              )}

              {promoError && <p className="text-[11px] text-[#704C35]">{promoError}</p>}

              {!appliedPromo && activeDemoDiscounts.length > 0 && (
                <p className="text-[11px] text-[#33302B]/70">
                  {lang === 'ar' ? 'كود خصم تجريبي متاح:' : 'Sample demo code:'}{' '}
                  <button
                    type="button"
                    onClick={() => handleApplyPromo(activeDemoDiscounts[0].code)}
                    className="font-semibold text-[#704C35] underline underline-offset-2 cursor-pointer"
                    dir="ltr"
                  >
                    {activeDemoDiscounts[0].code}
                  </button>
                </p>
              )}
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-2.5 pt-3 border-t border-[#171511]/12 text-sm">
              <div className="flex justify-between text-[#33302B]">
                <span>{t.cart.subtotal}</span>
                <span className="tabular-nums font-medium">{formatJOD(cartSubtotal, lang)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-[#704C35]">
                  <span>{t.cart.discount}</span>
                  <span className="tabular-nums font-medium">
                    -{formatJOD(discountAmount, lang)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-[#33302B]">
                <span>{t.cart.deliveryFee}</span>
                <span className="tabular-nums">
                  {computedDeliveryFee > 0
                    ? formatJOD(computedDeliveryFee, lang)
                    : t.cart.freeDelivery}
                </span>
              </div>

              <div className="flex justify-between text-base font-semibold text-[#171511] pt-3 border-t border-[#171511]/12">
                <span>{t.cart.total}</span>
                <span className="tabular-nums">{formatJOD(finalTotal, lang)}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
