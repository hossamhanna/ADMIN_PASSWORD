import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatJOD } from '../utils/format';
import { LuxuryImage } from './LuxuryImage';

export const CartDrawer: React.FC = () => {
  const {
    lang,
    t,
    isRtl,
    cart,
    cartCount,
    cartSubtotal,
    deliveryFee,
    cartTotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useApp();

  if (!cartDrawerOpen) return null;

  const goTo = (path: string) => {
    setCartDrawerOpen(false);
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="fixed inset-0 bg-[#171511]/60 backdrop-blur-xs"
        onClick={() => setCartDrawerOpen(false)}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.cart.title}
        className={`fixed top-0 bottom-0 ${
          isRtl ? 'left-0' : 'right-0'
        } w-full max-w-md bg-[#FAF7F2] text-[#171511] flex flex-col shadow-2xl border-s border-[#171511]/10`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#171511]/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#704C35]" strokeWidth={1.6} />
            <h2 className="text-lg font-semibold">
              {t.cart.title} ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close cart"
            className="w-9 h-9 flex items-center justify-center hover:text-[#C6A15B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <ShoppingBag className="w-10 h-10 text-[#C6A15B]/70" strokeWidth={1.3} />
              <p className="text-base font-medium text-[#171511]">{t.cart.emptyTitle}</p>
              <p className="text-sm text-[#33302B]/70 max-w-xs">{t.cart.emptyDesc}</p>
              <button
                type="button"
                onClick={() => goTo('/shop')}
                className="px-6 py-2.5 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] transition-colors cursor-pointer"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#171511]/10">
              {cart.map((item) => {
                const name = lang === 'ar' ? item.name_ar : item.name_en;
                return (
                  <li key={`${item.productId}-${item.size}`} className="py-4 flex gap-4">
                    <div className="w-20 h-20 bg-[#F5F0E7] shrink-0 overflow-hidden border border-[#171511]/8">
                      <LuxuryImage src={item.image} alt={name} />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => goTo(`/product/${item.slug}`)}
                            className="text-sm font-semibold text-[#171511] hover:text-[#704C35] text-start line-clamp-2 cursor-pointer"
                          >
                            {name}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.size)}
                            aria-label={t.cart.remove}
                            className="text-[#33302B]/50 hover:text-[#704C35] p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        {item.size && (
                          <p className="text-xs text-[#33302B]/65 mt-0.5" dir="ltr">
                            {item.size}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#171511]/20 bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(item.productId, item.size, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="w-8 h-8 flex items-center justify-center hover:bg-[#F5F0E7] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(item.productId, item.size, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="w-8 h-8 flex items-center justify-center hover:bg-[#F5F0E7] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold tabular-nums">
                          {formatJOD(item.price_jod * item.quantity, lang)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Totals */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-[#171511]/10 bg-[#F5F0E7] space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#33302B]">
                <span>{t.cart.subtotal}</span>
                <span className="tabular-nums font-medium">{formatJOD(cartSubtotal, lang)}</span>
              </div>
              <div className="flex justify-between text-[#33302B]">
                <span>{t.cart.deliveryFee}</span>
                <span className="tabular-nums">
                  {deliveryFee > 0 ? formatJOD(deliveryFee, lang) : t.cart.deliveryConfirm}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#171511] pt-2 border-t border-[#171511]/10">
                <span>{t.cart.total}</span>
                <span className="tabular-nums">{formatJOD(cartTotal, lang)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => goTo('/checkout')}
                className="w-full py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] transition-colors cursor-pointer"
              >
                {t.cart.proceedCheckout}
              </button>
              <button
                type="button"
                onClick={() => goTo('/cart')}
                className="w-full py-2.5 border border-[#171511]/20 text-xs font-medium text-[#171511] hover:border-[#C6A15B] transition-colors cursor-pointer"
              >
                {t.cart.viewCart}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
