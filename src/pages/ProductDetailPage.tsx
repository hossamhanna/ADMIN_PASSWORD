import React, { useEffect, useMemo, useState } from 'react';
import { Heart, MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { getAvailabilityLabel } from '../i18n/translations';
import type { Product } from '../types/store';
import { formatJOD, usePageSEO } from '../utils/format';
import { buildSingleProductWhatsAppUrl } from '../utils/whatsapp';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const {
    lang,
    t,
    categories,
    settings,
    navigate,
    addToCart,
    toggleFavorite,
    isFavorite,
    recentlyViewed,
    recordViewed,
  } = useApp();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedSizeIndex, setSelectedSizeIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setActiveImageIndex(0);
    setSelectedSizeIndex(0);
    setQuantity(1);

    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!res.ok) {
          setNotFound(true);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        setProduct(data.product);
        setRelated(data.related || []);
        recordViewed(slug);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug, recordViewed]);

  // Load recently viewed products excluding current product
  useEffect(() => {
    const otherSlugs = recentlyViewed.filter((s) => s !== slug).slice(0, 4);
    if (otherSlugs.length === 0) {
      setRecentProducts([]);
      return;
    }
    fetch('/api/products')
      .then((r) => r.json())
      .then((d) => {
        const all: Product[] = d.products || [];
        const matched = otherSlugs
          .map((s) => all.find((p) => p.slug === s))
          .filter((p): p is Product => Boolean(p));
        setRecentProducts(matched);
      })
      .catch(() => {});
  }, [recentlyViewed, slug]);

  const title = product ? (lang === 'ar' ? product.name_ar : product.name_en) : 'ALMANDALI';
  const desc = product ? (lang === 'ar' ? product.description_ar : product.description_en) : '';

  const productJsonLd = useMemo(() => {
    if (!product) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: lang === 'ar' ? product.name_ar : product.name_en,
      description: lang === 'ar' ? product.description_ar : product.description_en,
      brand: {
        '@type': 'Brand',
        name: 'ALMANDALI PERFUME & INCENSE',
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'JOD',
        price: product.price_jod.toFixed(2),
        availability:
          product.availability_status === 'out_of_stock'
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      },
    };
  }, [product, lang]);

  usePageSEO({
    title: `${title} | ALMANDALI PERFUME & INCENSE`,
    description: desc || 'ALMANDALI PERFUME & INCENSE — Jordan',
    jsonLd: productJsonLd,
  });

  if (loading) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 animate-pulse">
          <div className="lg:col-span-6 aspect-[4/3] bg-white" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-6 bg-white w-1/3" />
            <div className="h-10 bg-white w-3/4" />
            <div className="h-24 bg-white w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-5">
        <h1 className="text-2xl font-semibold text-[#171511]">
          {lang === 'ar' ? 'المنتج غير موجود' : 'Product Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] cursor-pointer"
        >
          {t.cart.continueShopping}
        </button>
      </div>
    );
  }

  const category = categories.find((c) => c.slug === product.category_slug);
  const categoryName = category
    ? lang === 'ar'
      ? category.name_ar
      : category.name_en
    : product.category_slug;

  const sizes =
    product.sizes.length > 0
      ? product.sizes
      : [{ label: product.volume_label || 'Standard', price_jod: product.price_jod, stock: product.stock }];
  const activeSize = sizes[selectedSizeIndex] || sizes[0];
  const maxStock =
    product.availability_status === 'upon_request' ? 20 : Math.max(0, activeSize.stock);
  const isOut = product.availability_status === 'out_of_stock' || maxStock === 0;
  const fav = isFavorite(product.id);

  const images = product.images.length > 0 ? product.images : [''];
  const activeImage = images[activeImageIndex] || images[0];

  const topNotes = lang === 'ar' ? product.top_notes_ar : product.top_notes_en;
  const heartNotes = lang === 'ar' ? product.heart_notes_ar : product.heart_notes_en;
  const baseNotes = lang === 'ar' ? product.base_notes_ar : product.base_notes_en;
  const usage = lang === 'ar' ? product.usage_ar : product.usage_en;
  const family = lang === 'ar' ? product.fragrance_family_ar : product.fragrance_family_en;

  const whatsappUrl = buildSingleProductWhatsAppUrl(
    {
      nameAr: product.name_ar,
      nameEn: product.name_en,
      size: activeSize.label,
      quantity,
      unitPriceJod: activeSize.price_jod,
      lang,
    },
    settings?.contact.whatsapp_url
  );

  const handleAddToCart = () => {
    if (isOut) return;
    addToCart({
      productId: product.id,
      slug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en,
      category_slug: product.category_slug,
      image: images[0] || '',
      size: activeSize.label,
      price_jod: activeSize.price_jod,
      quantity,
      maxStock: Math.max(1, maxStock),
      is_demo: product.is_demo,
    });
  };

  return (
    <div className="bg-[#F5F0E7] min-h-screen">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#33302B]/75 mb-8">
          <button type="button" onClick={() => navigate('/')} className="hover:text-[#171511] cursor-pointer">
            {t.nav.home}
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => navigate(`/category/${product.category_slug}`)}
            className="hover:text-[#171511] cursor-pointer"
          >
            {categoryName}
          </button>
          <span>/</span>
          <span className="text-[#171511] font-medium">{title}</span>
        </nav>

        {/* Contiguous Two-Column PDP Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Sticky Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
            <div className="aspect-[4/3] bg-white border border-[#171511]/10 overflow-hidden">
              <LuxuryImage src={activeImage} alt={title} priority />
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`aspect-[4/3] bg-white overflow-hidden border transition-colors cursor-pointer ${
                      idx === activeImageIndex
                        ? 'border-[#C6A15B] ring-1 ring-[#C6A15B]'
                        : 'border-[#171511]/10 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <LuxuryImage src={img} alt={`${title} ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase & Specification Module */}
          <div className="lg:col-span-6 space-y-6">
            {product.is_demo && (
              <div className="bg-[#FAF7F2] border border-[#C6A15B]/50 p-4 space-y-1">
                <p className="text-xs font-semibold text-[#704C35]">{t.product.demoBannerTitle}</p>
                <p className="text-xs text-[#33302B]/80 leading-relaxed">
                  {t.product.demoBannerDesc}
                </p>
              </div>
            )}

            <div className="space-y-3 pb-6 border-b border-[#171511]/12">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#704C35]">
                <span>{categoryName}</span>
                {product.subcategory_en && (
                  <>
                    <span>·</span>
                    <span>{lang === 'ar' ? product.subcategory_ar : product.subcategory_en}</span>
                  </>
                )}
                <span>·</span>
                <span>{getAvailabilityLabel(product.availability_status, lang)}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511] leading-tight">
                {title}
              </h1>

              <div className="flex items-baseline gap-3 pt-1">
                <span className="text-2xl font-semibold text-[#171511] tabular-nums">
                  {formatJOD(activeSize.price_jod, lang)}
                </span>
                {product.original_price_jod && product.original_price_jod > activeSize.price_jod && (
                  <span className="text-sm text-[#33302B]/50 line-through tabular-nums">
                    {formatJOD(product.original_price_jod, lang)}
                  </span>
                )}
              </div>
            </div>

            {/* Size / Volume Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#171511]">{t.product.size}</span>
                {product.availability_status !== 'upon_request' && !isOut && (
                  <span className="text-[#33302B]/70 tabular-nums">
                    {activeSize.stock} {t.product.remaining}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {sizes.map((s, idx) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setSelectedSizeIndex(idx);
                      setQuantity(1);
                    }}
                    className={`px-4 py-2.5 text-sm border transition-colors cursor-pointer ${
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

            {/* Quantity & Primary Purchase Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-4">
                <div className="inline-flex items-center border border-[#171511]/25 bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-12 flex items-center justify-center hover:bg-[#F5F0E7] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))}
                    aria-label="Increase quantity"
                    className="w-11 h-12 flex items-center justify-center hover:bg-[#F5F0E7] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOut}
                  className="flex-1 h-12 px-6 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isOut ? t.product.outOfStock : t.product.addToCart}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFavorite(product.id)}
                  aria-label={fav ? t.product.removeFavorite : t.product.addFavorite}
                  className={`w-12 h-12 border flex items-center justify-center transition-colors cursor-pointer ${
                    fav
                      ? 'bg-[#704C35] border-[#704C35] text-white'
                      : 'bg-white border-[#171511]/20 text-[#171511] hover:border-[#C6A15B]'
                  }`}
                >
                  <Heart className="w-5 h-5" fill={fav ? 'currentColor' : 'none'} />
                </button>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 px-6 border border-[#704C35] text-[#704C35] hover:bg-[#704C35] hover:text-[#F5F0E7] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.product.buyWhatsapp}</span>
              </a>
            </div>

            {/* Specifications & Olfactory Notes */}
            <div className="pt-6 border-t border-[#171511]/12 space-y-6">
              {desc && (
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-[#171511]">{t.product.description}</h2>
                  <p className="text-sm text-[#33302B]/85 leading-relaxed whitespace-pre-line">
                    {desc}
                  </p>
                </div>
              )}

              {/* Quick Specs Table */}
              <dl className="grid grid-cols-2 gap-4 py-4 border-y border-[#171511]/10 text-sm">
                <div>
                  <dt className="text-xs text-[#33302B]/65">{t.product.volume}</dt>
                  <dd className="font-medium text-[#171511] mt-0.5" dir="ltr">
                    {activeSize.label || product.volume_label || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#33302B]/65">{t.product.fragranceFamily}</dt>
                  <dd className="font-medium text-[#171511] mt-0.5">{family || '—'}</dd>
                </div>
              </dl>

              {/* Olfactory Pyramid */}
              {(topNotes || heartNotes || baseNotes) && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-[#171511]">
                    {t.product.fragranceNotes}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FAF7F2] border border-[#171511]/10 p-5">
                    <div>
                      <p className="text-xs text-[#704C35] font-medium">{t.product.topNotes}</p>
                      <p className="text-sm text-[#171511] mt-1">{topNotes || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#704C35] font-medium">{t.product.heartNotes}</p>
                      <p className="text-sm text-[#171511] mt-1">{heartNotes || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#704C35] font-medium">{t.product.baseNotes}</p>
                      <p className="text-sm text-[#171511] mt-1">{baseNotes || '—'}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Usage Guidance */}
              {usage && (
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-[#171511]">{t.product.usage}</h2>
                  <p className="text-sm text-[#33302B]/80 leading-relaxed">{usage}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-20 pt-14 border-t border-[#171511]/10">
            <h2 className="text-2xl font-semibold text-[#171511] mb-8">
              {t.product.relatedProducts}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed Products */}
        {recentProducts.length > 0 && (
          <section className="mt-16 pt-14 border-t border-[#171511]/10">
            <h2 className="text-2xl font-semibold text-[#171511] mb-8">
              {t.product.recentlyViewed}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {recentProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
