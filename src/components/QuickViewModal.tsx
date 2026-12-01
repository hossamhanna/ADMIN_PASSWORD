import React, { useEffect, useState } from 'react';
import { MessageCircle, ShoppingBag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getAvailabilityLabel } from '../i18n/translations';
import { formatJOD } from '../utils/format';
import { buildSingleProductWhatsAppUrl } from '../utils/whatsapp';
import { LuxuryImage } from './LuxuryImage';

export const QuickViewModal: React.FC = () => {
  const { quickViewProduct, setQuickViewProduct, lang, t, addToCart, navigate, settings } = useApp();
  const [selectedSizeIndex, setSelectedSizeIndex] = useState(0);

  useEffect(() => {
    setSelectedSizeIndex(0);
  }, [quickViewProduct?.id]);

  if (!quickViewProduct) return null;

  const product = quickViewProduct;
  const title = lang === 'ar' ? product.name_ar : product.name_en;
  const desc = lang === 'ar' ? product.description_ar : product.description_en;
  const sizes = product.sizes.length > 0 ? product.sizes : [{ label: product.volume_label || 'Standard', price_jod: product.price_jod, stock: product.stock }];
  const activeSize = sizes[selectedSizeIndex] || sizes[0];
  const isOut = product.availability_status === 'out_of_stock';

  const whatsappUrl = buildSingleProductWhatsAppUrl(
    {
      nameAr: product.name_ar,
      nameEn: product.name_en,
      size: activeSize.label,
      quantity: 1,
      unitPriceJod: activeSize.price_jod,
      lang,
    },
    settings?.contact.whatsapp_url
  );

  const handleAdd = () => {
    if (isOut) return;
    addToCart({
      productId: product.id,
      slug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en,
      category_slug: product.category_slug,
      image: product.images[0] || '',
      size: activeSize.label,
      price_jod: activeSize.price_jod,
      quantity: 1,
      maxStock: product.availability_status === 'upon_request' ? 20 : Math.max(1, activeSize.stock),
      is_demo: product.is_demo,
    });
    setQuickViewProduct(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#171511]/70 backdrop-blur-xs"
        onClick={() => setQuickViewProduct(null)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-3xl bg-[#FAF7F2] border border-[#171511]/15 grid grid-cols-1 md:grid-cols-2 overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          aria-label="Close"
          className="absolute top-3 end-3 z-20 w-9 h-9 flex items-center justify-center bg-[#FAF7F2]/90 text-[#171511] hover:text-[#C6A15B] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="aspect-[4/3] md:aspect-auto bg-[#F5F0E7]">
          <LuxuryImage src={product.images[0]} alt={title} className="w-full h-full object-cover" />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="text-xs text-[#704C35] flex items-center gap-2">
              <span>{getAvailabilityLabel(product.availability_status, lang)}</span>
              {product.fragrance_family_en && (
                <>
                  <span>·</span>
                  <span>{lang === 'ar' ? product.fragrance_family_ar : product.fragrance_family_en}</span>
                </>
              )}
            </div>

            <h3 className="text-xl font-semibold text-[#171511]">{title}</h3>

            <p className="text-lg font-semibold text-[#171511] tabular-nums">
              {formatJOD(activeSize.price_jod, lang)}
            </p>

            {product.is_demo && (
              <p className="text-xs text-[#704C35] bg-[#F5F0E7] p-2.5 border border-[#C6A15B]/30">
                {t.product.demoBannerDesc}
              </p>
            )}

            <p className="text-sm text-[#33302B]/85 leading-relaxed line-clamp-4">{desc}</p>

            {sizes.length > 0 && (
              <div className="pt-2 space-y-2">
                <span className="text-xs font-medium text-[#33302B]">{t.product.size}</span>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((s, idx) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => setSelectedSizeIndex(idx)}
                      className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                        idx === selectedSizeIndex
                          ? 'bg-[#171511] text-[#F5F0E7] border-[#171511]'
                          : 'bg-white text-[#171511] border-[#171511]/20 hover:border-[#C6A15B]'
                      }`}
                    >
                      <span dir="ltr">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={isOut}
              className="w-full py-3 px-4 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{isOut ? t.product.outOfStock : t.product.addToCart}</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 border border-[#704C35] text-[#704C35] hover:bg-[#704C35] hover:text-[#F5F0E7] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.product.buyWhatsapp}</span>
            </a>

            <button
              type="button"
              onClick={() => {
                setQuickViewProduct(null);
                navigate(`/product/${product.slug}`);
              }}
              className="w-full py-2 text-xs text-[#33302B] hover:text-[#171511] underline underline-offset-4 cursor-pointer"
            >
              {t.product.viewDetails}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
