import React from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getAvailabilityLabel } from '../i18n/translations';
import type { Product } from '../types/store';
import { formatJOD } from '../utils/format';
import { LuxuryImage } from './LuxuryImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    lang,
    t,
    categories,
    navigate,
    addToCart,
    toggleFavorite,
    isFavorite,
    setQuickViewProduct,
  } = useApp();

  const category = categories.find((c) => c.slug === product.category_slug);
  const categoryName = category
    ? lang === 'ar'
      ? category.name_ar
      : category.name_en
    : product.category_slug;

  const title = lang === 'ar' ? product.name_ar : product.name_en;
  const fav = isFavorite(product.id);
  const primaryImage = product.images[0] || '';
  const defaultSize = product.sizes[0]?.label || product.volume_label || '';
  const defaultPrice = product.sizes[0]?.price_jod ?? product.price_jod;
  const defaultStock = product.sizes[0]?.stock ?? product.stock;
  const isOut = product.availability_status === 'out_of_stock';

  const handleOpenDetail = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(`/product/${product.slug}`);
  };

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOut) return;
    addToCart({
      productId: product.id,
      slug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en,
      category_slug: product.category_slug,
      image: primaryImage,
      size: defaultSize,
      price_jod: defaultPrice,
      quantity: 1,
      maxStock: product.availability_status === 'upon_request' ? 20 : Math.max(1, defaultStock),
      is_demo: product.is_demo,
    });
  };

  return (
    <article className="group flex flex-col bg-[#FFFFFF] border border-[#171511]/8 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#C6A15B]/40">
      {/* Image Frame (4:3 uniform aspect ratio) */}
      <div className="relative aspect-[4/3] bg-[#F5F0E7] overflow-hidden">
        <a
          href={`/product/${product.slug}`}
          onClick={handleOpenDetail}
          className="block w-full h-full"
        >
          <LuxuryImage
            src={primaryImage}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </a>

        {/* Action Affordances (Favorite + Quick View) */}
        <div className="absolute top-3 end-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(product.id);
            }}
            aria-label={fav ? t.product.removeFavorite : t.product.addFavorite}
            className={`w-9 h-9 flex items-center justify-center bg-[#FAF7F2]/92 backdrop-blur-xs border border-[#171511]/10 transition-colors cursor-pointer ${
              fav ? 'text-[#704C35]' : 'text-[#171511] hover:text-[#C6A15B]'
            }`}
          >
            <Heart className="w-4 h-4" fill={fav ? 'currentColor' : 'none'} strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuickViewProduct(product);
            }}
            aria-label={t.product.quickView}
            className="w-9 h-9 flex items-center justify-center bg-[#FAF7F2]/92 backdrop-blur-xs border border-[#171511]/10 text-[#171511] hover:text-[#C6A15B] transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {/* Product Body — clean unboxed metadata, aligned price & CTA baseline */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          {/* Quiet unboxed metadata line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#704C35]">
            <span>{categoryName}</span>
            {product.volume_label && (
              <>
                <span aria-hidden="true">·</span>
                <span dir="ltr">{product.volume_label}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span
              className={
                isOut
                  ? 'text-[#33302B]/55'
                  : product.availability_status === 'low_stock'
                  ? 'text-[#704C35] font-medium'
                  : 'text-[#33302B]/75'
              }
            >
              {getAvailabilityLabel(product.availability_status, lang)}
            </span>
          </div>

          <a
            href={`/product/${product.slug}`}
            onClick={handleOpenDetail}
            className="block text-[15px] sm:text-base font-semibold text-[#171511] hover:text-[#704C35] transition-colors line-clamp-2 leading-snug"
          >
            {title}
          </a>

          {product.is_demo && (
            <p className="text-[11px] text-[#33302B]/60">{t.product.demoNotice}</p>
          )}
        </div>

        <div className="pt-3 border-t border-[#171511]/8 flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold text-[#171511] tabular-nums">
              {formatJOD(defaultPrice, lang)}
            </span>
            {product.original_price_jod && product.original_price_jod > defaultPrice && (
              <span className="text-xs text-[#33302B]/50 line-through tabular-nums">
                {formatJOD(product.original_price_jod, lang)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={isOut}
            className={`px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isOut
                ? 'bg-[#33302B]/10 text-[#33302B]/45 cursor-not-allowed'
                : 'bg-[#171511] text-[#F5F0E7] hover:bg-[#704C35]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span>{isOut ? t.product.outOfStock : t.product.addToCart}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
