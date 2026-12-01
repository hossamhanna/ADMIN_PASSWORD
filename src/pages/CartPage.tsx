import React from 'react';
import { Banknote, CreditCard, ExternalLink, MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { useApp } from '../context/AppContext';
import { formatJOD, usePageSEO } from '../utils/format';
import { buildCartWhatsAppUrl } from '../utils/whatsapp';

export const CartPage: React.FC = () => {
  const {
    lang,
    t,
    cart,
    cartSubtotal,
    deliveryFee,
    cartTotal,
    settings,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useApp();

  usePageSEO({
    title: `${t.cart.title} | ALMANDALI PERFUME & INCENSE`,
    description: t.cart.emptyDesc,
  });

  const cartWhatsappUrl = buildCartWhatsAppUrl(
    cart,
    cartSubtotal,
    deliveryFee,
    cartTotal,
    lang,
    settings?.contact.whatsapp_url
  );

  return (
    <div className="bg-[#F5F0E7] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pb-6 mb-10 border-b border-[#171511]/12 flex items-end justify-between gap-4">
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#171511]">{t.cart.title}</h1>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-xs font-medium text-[#704C35] hover:text-[#171511] underline underline-offset-4 cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="bg-[#FAF7F2] border border-[#171511]/10 p-14 text-center space-y-5 max-w-xl mx-auto">
            <ShoppingBag className="w-12 h-12 text-[#C6A15B] mx-auto" strokeWidth={1.3} />
            <h2 className="text-xl font-semibold text-[#171511]">{t.cart.emptyTitle}</h2>
            <p className="text-sm text-[#33302B]/75">{t.cart.emptyDesc}</p>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-7 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] transition-colors cursor-pointer"
            >
              {t.cart.continueShopping}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Items Table */}
            <div className="lg:col-span-8 bg-[#FAF7F2] border border-[#171511]/10 divide-y divide-[#171511]/10">
              {cart.map((item) => {
                const name = lang === 'ar' ? item.name_ar : item.name_en;
                return (
                  <div
                    key={`${item.productId}-${item.size}`}
                    className="p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${item.slug}`)}
                      className="w-24 h-24 bg-white border border-[#171511]/10 shrink-0 overflow-hidden cursor-pointer"
                    >
                      <LuxuryImage src={item.image} alt={name} />
                    </button>

                    <div className="flex-1 min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${item.slug}`)}
                        className="text-base font-semibold text-[#171511] hover:text-[#704C35] text-start cursor-pointer"
                      >
                        {name}
                      </button>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#33302B]/70">
                        {item.size && <span dir="ltr">{item.size}</span>}
                        {item.size && <span>·</span>}
                        <span className="tabular-nums">{formatJOD(item.price_jod, lang)}</span>
                      </div>
                      {item.is_demo && (
                        <p className="text-[11px] text-[#704C35]">{t.product.demoNotice}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-5 w-full sm:w-auto">
                      <div className="inline-flex items-center border border-[#171511]/20 bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.productId, item.size, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#F5F0E7] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center text-sm font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.productId, item.size, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#F5F0E7] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-end min-w-[90px]">
                        <p className="text-sm font-semibold text-[#171511] tabular-nums">
                          {formatJOD(item.price_jod * item.quantity, lang)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label={t.cart.remove}
                        className="text-[#33302B]/50 hover:text-[#704C35] p-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Order Summary & Checkout Options */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="bg-[#FAF7F2] border border-[#171511]/12 p-6 space-y-5">
                <h2 className="text-lg font-semibold text-[#171511] pb-3 border-b border-[#171511]/10">
                  {t.checkout.orderSummary}
                </h2>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between text-[#33302B]">
                    <span>{t.cart.subtotal}</span>
                    <span className="tabular-nums font-medium">{formatJOD(cartSubtotal, lang)}</span>
                  </div>
                  <div className="flex justify-between text-[#33302B]">
                    <span>{t.cart.deliveryFee}</span>
                    <span className="tabular-nums">
                      {deliveryFee > 0 ? formatJOD(deliveryFee, lang) : t.cart.freeDelivery}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-[#171511] pt-3 border-t border-[#171511]/12">
                    <span>{t.cart.total}</span>
                    <span className="tabular-nums">{formatJOD(cartTotal, lang)}</span>
                  </div>
                </div>

                {/* Primary: Direct Website Checkout */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/checkout')}
                    className="w-full py-3.5 px-5 bg-[#171511] text-[#F5F0E7] text-sm font-semibold hover:bg-[#704C35] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4 text-[#C6A15B]" />
                    <span>{t.cart.proceedCheckout}</span>
                  </button>

                  {/* Secondary: Optional WhatsApp Cart Inquiry */}
                  <a
                    href={cartWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 border border-[#171511]/20 bg-white text-[#171511] text-xs font-medium hover:border-[#C6A15B] hover:text-[#704C35] transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#704C35]" />
                    <span>{t.cart.whatsappCartInquiry}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                  </a>
                </div>
              </div>

              {/* Payment Options Info */}
              <div className="bg-white border border-[#171511]/10 p-5 space-y-4">
                {settings?.contact.cod_enabled !== false && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#171511]">
                      <Banknote className="w-4 h-4 text-[#C6A15B]" />
                      <span>{t.cart.codAvailableTitle}</span>
                    </div>
                    <p className="text-xs text-[#33302B]/75 leading-relaxed">
                      {t.cart.codAvailableDesc}
                    </p>
                  </div>
                )}

                <div className="space-y-1 pt-3 border-t border-[#171511]/8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#33302B]">
                    <CreditCard className="w-4 h-4 text-[#704C35]" />
                    <span>{t.cart.onlinePaymentTitle}</span>
                  </div>
                  <p className="text-xs text-[#33302B]/75 leading-relaxed">
                    {t.cart.onlinePaymentNotConfigured}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};

