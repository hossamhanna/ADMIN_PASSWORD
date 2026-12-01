import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  User,
  X,
} from 'lucide-react';
import { LuxuryImage } from '../../components/LuxuryImage';
import { useApp } from '../../context/AppContext';
import { getOrderStatusLabel } from '../../i18n/translations';
import type { OrderRecord, OrderStatus } from '../../types/store';
import { formatDate, formatJOD } from '../../utils/format';
import { buildAdminToCustomerWhatsAppUrl } from '../../utils/whatsapp';

interface OrderDetailModalProps {
  order: OrderRecord;
  token: string;
  onClose: () => void;
  onUpdated: (updatedOrder: OrderRecord) => void;
}

const ALL_STATUSES: OrderStatus[] = [
  'NEW',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  token,
  onClose,
  onUpdated,
}) => {
  const { lang, t, showToast } = useApp();

  const [selectedStatus, setSelectedStatus] = useState<OrderStatus>(order.status);
  const [statusNote, setStatusNote] = useState('');
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submitStatusUpdate = async (targetStatus: OrderStatus) => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: targetStatus,
          note: statusNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status');
      setConfirmingCancel(false);
      setStatusNote('');
      showToast(
        lang === 'ar'
          ? `تم تحديث حالة الطلب إلى: ${getOrderStatusLabel(targetStatus, lang)}`
          : `Order status updated to ${getOrderStatusLabel(targetStatus, lang)}`
      );
      onUpdated(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (selectedStatus === order.status) return;
    if (selectedStatus === 'CANCELLED' && !confirmingCancel) {
      setConfirmingCancel(true);
      return;
    }
    submitStatusUpdate(selectedStatus);
  };

  const statusLabel = getOrderStatusLabel(order.status, lang);
  const manualWhatsappUrl = buildAdminToCustomerWhatsAppUrl(order, statusLabel, lang);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#171511]/75 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] border border-[#171511]/15 shadow-2xl">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-10 bg-[#171511] text-[#F5F0E7] px-6 py-4 flex items-center justify-between gap-4 border-b border-[#C6A15B]/30">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base sm:text-lg font-semibold tabular-nums" dir="ltr">
              {order.order_number}
            </h2>
            <span className="text-xs px-2.5 py-1 bg-[#C6A15B]/20 text-[#C6A15B] border border-[#C6A15B]/40 font-medium">
              {statusLabel}
            </span>
            {order.is_demo && (
              <span className="text-[11px] text-[#F5F0E7]/70">
                ({lang === 'ar' ? 'طلب عرض تجريبي' : 'Demo Order'})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#F5F0E7]/80 hover:text-[#C6A15B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Customer Info + Order Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="bg-white border border-[#171511]/10 p-5 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-[#704C35] uppercase flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'معلومات العميل' : 'Customer Information'}</span>
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#33302B]/65">{t.checkout.fullName}:</dt>
                  <dd className="font-semibold text-[#171511] text-end">{order.customer_name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#33302B]/65">{t.checkout.phone}:</dt>
                  <dd className="font-semibold text-[#171511] tabular-nums" dir="ltr">
                    <a
                      href={`tel:${order.customer_phone}`}
                      className="inline-flex items-center gap-1 hover:text-[#704C35]"
                    >
                      <Phone className="w-3 h-3" />
                      {order.customer_phone}
                    </a>
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#33302B]/65">{t.checkout.city}:</dt>
                  <dd className="font-medium text-[#171511]">{order.city || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#33302B]/65">{t.checkout.area}:</dt>
                  <dd className="font-medium text-[#171511]">{order.area || '—'}</dd>
                </div>
                <div className="pt-2 border-t border-[#171511]/8">
                  <dt className="text-[#33302B]/65 flex items-center gap-1 mb-1">
                    <MapPin className="w-3 h-3 text-[#704C35]" />
                    <span>{t.checkout.address}:</span>
                  </dt>
                  <dd className="text-[#171511] leading-relaxed">{order.delivery_address}</dd>
                </div>
                {order.notes && (
                  <div className="pt-2 border-t border-[#171511]/8">
                    <dt className="text-[#33302B]/65 mb-0.5">{t.checkout.notes}:</dt>
                    <dd className="text-[#704C35]">{order.notes}</dd>
                  </div>
                )}
              </dl>
            </section>

            {/* Status Management + Manual WhatsApp Action */}
            <section className="bg-white border border-[#171511]/10 p-5 space-y-4">
              <h3 className="text-xs font-semibold tracking-wide text-[#704C35] uppercase">
                {lang === 'ar' ? 'إدارة حالة الطلب' : 'Order Status Management'}
              </h3>

              <div className="grid grid-cols-3 gap-1.5">
                {ALL_STATUSES.map((st) => {
                  const active = selectedStatus === st;
                  const isCancel = st === 'CANCELLED';
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setSelectedStatus(st);
                        setConfirmingCancel(false);
                      }}
                      className={`px-2 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? isCancel
                            ? 'bg-[#704C35] text-white border-[#704C35]'
                            : 'bg-[#171511] text-[#C6A15B] border-[#171511]'
                          : 'bg-[#FAF7F2] text-[#33302B] border-[#171511]/15 hover:border-[#C6A15B]'
                      }`}
                    >
                      {getOrderStatusLabel(st, lang)}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'ملاحظة حول التحديث (اختياري — تظهر في السجل)'
                    : 'Optional status update note (recorded in history)'
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none focus:border-[#C6A15B]"
              />

              {/* Confirmation Warning Before Cancelling */}
              {confirmingCancel && (
                <div className="bg-[#FAF7F2] border border-[#704C35] p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start gap-2 text-[#704C35] font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'ar'
                        ? 'هل أنت متأكد من إلغاء هذا الطلب؟ سيتم إعادة الكميات إلى المخزون تلقائيًا.'
                        : 'Are you sure you want to cancel this order? Ordered quantities will be restored to stock.'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitStatusUpdate('CANCELLED')}
                      className="px-4 py-1.5 bg-[#704C35] text-white font-semibold hover:bg-[#171511] cursor-pointer"
                    >
                      {lang === 'ar' ? 'نعم، تأكيد الإلغاء' : 'Yes, Confirm Cancellation'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(false)}
                      className="px-3 py-1.5 border border-[#171511]/20 text-[#33302B] cursor-pointer"
                    >
                      {lang === 'ar' ? 'تراجع' : 'Keep Order'}
                    </button>
                  </div>
                </div>
              )}

              {error && <p className="text-xs text-[#704C35]">{error}</p>}

              {!confirmingCancel && (
                <button
                  type="button"
                  disabled={saving || selectedStatus === order.status}
                  onClick={handleSaveClick}
                  className="w-full py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-semibold hover:bg-[#704C35] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {saving
                    ? lang === 'ar'
                      ? 'جاري الحفظ...'
                      : 'Updating...'
                    : lang === 'ar'
                    ? 'حفظ تحديث الحالة'
                    : 'Save Status Update'}
                </button>
              )}

              {/* Manual Admin -> Customer WhatsApp Contact */}
              <div className="pt-3 border-t border-[#171511]/10 space-y-1.5">
                <a
                  href={manualWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 border border-[#171511]/25 bg-[#FAF7F2] text-[#171511] text-xs font-medium hover:border-[#C6A15B] hover:text-[#704C35] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#704C35]" />
                  <span>
                    {lang === 'ar'
                      ? 'مراسلة العميل عبر واتساب بتحديث الطلب'
                      : 'Message Customer via WhatsApp (Manual)'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>
                <p className="text-[11px] text-[#33302B]/65 text-center">
                  {lang === 'ar'
                    ? 'يفتح رابط واتساب برسالة جاهزة لتقوم بإرسالها يدويًا للعميل.'
                    : 'Opens WhatsApp with a prefilled status message for manual sending.'}
                </p>
              </div>
            </section>
          </div>

          {/* Ordered Items & Financial Totals */}
          <section className="bg-white border border-[#171511]/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#171511]/10">
              <h3 className="text-xs font-semibold tracking-wide text-[#704C35] uppercase">
                {lang === 'ar' ? 'تفاصيل المنتجات والفاتورة' : 'Ordered Items & Financial Summary'}
              </h3>
              <span className="text-xs text-[#33302B]/70">
                {formatDate(order.created_at, lang)} ·{' '}
                {order.payment_method === 'cash_on_delivery'
                  ? t.checkout.codLabel
                  : order.payment_method}
              </span>
            </div>

            <div className="divide-y divide-[#171511]/8">
              {order.items.map((item, idx) => (
                <div key={idx} className="py-3 flex items-center gap-4 text-sm">
                  <div className="w-12 h-12 bg-[#F5F0E7] border border-[#171511]/10 shrink-0 overflow-hidden">
                    <LuxuryImage
                      src={item.image}
                      alt={lang === 'ar' ? item.name_ar : item.name_en}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#171511]">
                      {lang === 'ar' ? item.name_ar : item.name_en}
                    </p>
                    <p className="text-xs text-[#33302B]/70 tabular-nums">
                      {item.size ? `${item.size} · ` : ''}
                      {item.quantity} × {formatJOD(item.unit_price_jod, lang)}
                    </p>
                  </div>
                  <span className="font-semibold text-[#171511] tabular-nums">
                    {formatJOD(item.line_total_jod, lang)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#171511]/10 max-w-xs ms-auto space-y-1.5 text-xs">
              <div className="flex justify-between text-[#33302B]">
                <span>{t.cart.subtotal}</span>
                <span className="tabular-nums">{formatJOD(order.subtotal_jod, lang)}</span>
              </div>
              {order.discount_amount_jod > 0 && (
                <div className="flex justify-between text-[#704C35]">
                  <span>
                    {t.cart.discount} {order.discount_code ? `(${order.discount_code})` : ''}
                  </span>
                  <span className="tabular-nums">-{formatJOD(order.discount_amount_jod, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#33302B]">
                <span>{t.cart.deliveryFee}</span>
                <span className="tabular-nums">
                  {order.delivery_fee_jod > 0
                    ? formatJOD(order.delivery_fee_jod, lang)
                    : t.cart.freeDelivery}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#171511] pt-2 border-t border-[#171511]/10">
                <span>{t.cart.total}</span>
                <span className="tabular-nums">{formatJOD(order.total_jod, lang)}</span>
              </div>
            </div>
          </section>

          {/* Persistent Order Status History */}
          <section className="bg-white border border-[#171511]/10 p-5 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-[#704C35] uppercase flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'سجل تغييرات الحالة' : 'Status History Audit Log'}</span>
            </h3>

            {!order.history || order.history.length === 0 ? (
              <p className="text-xs text-[#33302B]/65">
                {lang === 'ar' ? 'لا يوجد سجل تغييرات.' : 'No status history recorded.'}
              </p>
            ) : (
              <div className="divide-y divide-[#171511]/8 text-xs">
                {order.history.map((h) => (
                  <div
                    key={h.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-[#171511]">
                        {h.previous_status
                          ? `${getOrderStatusLabel(h.previous_status, lang)} → `
                          : ''}
                        <span className="text-[#704C35] font-semibold">
                          {getOrderStatusLabel(h.new_status, lang)}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#33302B]/70">
                        {lang === 'ar' ? 'بواسطة:' : 'By:'} {h.changed_by}
                        {h.note ? ` — ${h.note}` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#33302B]/65 tabular-nums">
                      {formatDate(h.changed_at, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
