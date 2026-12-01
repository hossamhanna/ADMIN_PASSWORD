import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Star,
} from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import type { Product } from '../types/store';
import { formatDate, usePageSEO } from '../utils/format';

export const HomePage: React.FC = () => {
  const { lang, t, isRtl, categories, settings, approvedReviews, navigate, showToast } = useApp();

  const [featured, setFeatured] = useState<Product[]>([]);
  const [bestsellers, setBestsellers] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterError, setNewsletterError] = useState('');

  // Submit review for admin verification
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revNotice, setRevNotice] = useState('');

  usePageSEO({
    title:
      lang === 'ar'
        ? 'المندلي للعطور والبخور | ALMANDALI PERFUME & INCENSE — الأردن'
        : 'ALMANDALI PERFUME & INCENSE | Luxury Perfumes & Oud in Jordan',
    description:
      lang === 'ar'
        ? 'اكتشف عالم الفخامة والعطور في الأردن مع المندلي للعطور والبخور — عطور شرقية، عود وبخور، عطور رجالية ونسائية، وأطقم هدايا فاخرة.'
        : 'Discover luxury oriental perfumes, oud, bakhoor, body & hair mists, and curated gift sets from ALMANDALI PERFUME & INCENSE in Jordan.',
  });

  useEffect(() => {
    let active = true;
    setLoadingProducts(true);
    Promise.all([
      fetch('/api/products?featured=1').then((r) => r.json()),
      fetch('/api/products?bestseller=1').then((r) => r.json()),
    ])
      .then(([featData, bestData]) => {
        if (!active) return;
        setFeatured((featData.products || []).slice(0, 8));
        setBestsellers((bestData.products || []).slice(0, 4));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const hero = settings?.hero;
  const story = settings?.brandStory;
  const offers = settings?.offers;
  const gallery = settings?.gallery || [];
  const contact = settings?.contact;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError('');
    if (!newsletterEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newsletterEmail.trim())) {
      setNewsletterError(
        lang === 'ar' ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }
    if (!newsletterConsent) {
      setNewsletterError(
        lang === 'ar'
          ? 'يرجى الموافقة على استلام النشرة البريدية.'
          : 'Please confirm your consent to subscribe.'
      );
      return;
    }

    setNewsletterSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newsletterEmail.trim(),
          consent: true,
          language: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      setNewsletterDone(true);
      setNewsletterEmail('');
      setNewsletterConsent(false);
      showToast(t.sections.newsletterSuccess);
    } catch (err) {
      setNewsletterError(err instanceof Error ? err.message : 'Subscription failed');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevNotice('');
    if (revName.trim().length < 2 || revComment.trim().length < 5) {
      setRevNotice(
        lang === 'ar'
          ? 'يرجى كتابة الاسم وتقييم لا يقل عن 5 أحرف.'
          : 'Please enter your name and a brief review (at least 5 characters).'
      );
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: revName.trim(),
          rating: revRating,
          comment_ar: lang === 'ar' ? revComment.trim() : '',
          comment_en: lang === 'en' ? revComment.trim() : '',
        }),
      });
      if (!res.ok) throw new Error('Failed');
      setRevName('');
      setRevComment('');
      setRevRating(5);
      setReviewFormOpen(false);
      showToast(
        lang === 'ar'
          ? 'تم إرسال تقييمك للمراجعة وسيُنشر بعد اعتماده من الإدارة.'
          : 'Thank you. Your review has been submitted for administrative verification.'
      );
    } catch {
      setRevNotice(lang === 'ar' ? 'تعذر إرسال التقييم حاليًا.' : 'Could not submit review right now.');
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F5F0E7] text-[#171511]">
      {/* ===================================================================
          A. HERO SECTION — Cinematic Modern Oriental Luxury
         =================================================================== */}
      <section className="relative bg-[#171511] text-[#F5F0E7] overflow-hidden">
        <div className="absolute inset-0">
          <LuxuryImage
            src={hero?.image_url || '/src/assets/images/hero_almandali_luxury_1796085141638.jpg'}
            alt={lang === 'ar' ? 'المندلي للعطور والبخور' : 'ALMANDALI Perfume & Incense'}
            priority
            className="w-full h-full object-cover object-center opacity-70"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#171511] via-[#171511]/55 to-[#171511]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[78vh] lg:min-h-[84vh] flex items-center py-20 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs sm:text-[13px] tracking-[0.22em] text-[#C6A15B] font-medium">
              {t.hero.eyebrow}
            </p>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-semibold leading-[1.15] tracking-tight text-[#FFFFFF]">
              {lang === 'ar'
                ? hero?.headline_ar || 'اكتشف عالم الفخامة والعطور'
                : hero?.headline_en || 'DISCOVER THE ART OF FRAGRANCE'}
            </h1>

            <p className="text-base sm:text-lg text-[#F5F0E7]/85 max-w-xl leading-relaxed">
              {lang === 'ar'
                ? hero?.subtitle_ar || 'حيث تلتقي الأناقة بروائح تترك أثرًا لا يُنسى.'
                : hero?.subtitle_en || 'Where elegance meets unforgettable fragrance.'}
            </p>

            <div className="pt-3 flex flex-wrap items-center gap-4">
              <a
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop');
                }}
                className="px-7 py-3.5 bg-[#C6A15B] text-[#171511] text-sm font-semibold hover:bg-[#d7b573] transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowIcon className="w-4 h-4" />
              </a>

              <a
                href="#featured-products"
                className="px-7 py-3.5 border border-[#F5F0E7]/45 text-[#F5F0E7] text-sm font-medium hover:border-[#C6A15B] hover:text-[#C6A15B] transition-colors whitespace-nowrap"
              >
                {t.hero.secondaryCta}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          B. SHOP BY CATEGORY — Six Luxury Visual Category Cards
         =================================================================== */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
              {t.sections.shopByCategory}
            </h2>
            <p className="text-sm sm:text-base text-[#33302B]/80">
              {t.sections.shopByCategorySub}
            </p>
          </div>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="text-sm font-medium text-[#704C35] hover:text-[#171511] inline-flex items-center gap-2 self-start md:self-auto"
          >
            <span>{t.sections.viewAllProducts}</span>
            <ArrowIcon className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => {
            const title = lang === 'ar' ? cat.name_ar : cat.name_en;
            const desc = lang === 'ar' ? cat.description_ar : cat.description_en;
            return (
              <a
                key={cat.slug}
                href={`/category/${cat.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/category/${cat.slug}`);
                }}
                className="group relative aspect-[4/3] overflow-hidden bg-[#171511] border border-[#171511]/10 block"
              >
                <LuxuryImage
                  src={cat.image_url}
                  alt={title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#171511]/90 via-[#171511]/30 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col justify-end text-[#F5F0E7]">
                  <h3 className="text-xl font-semibold text-white">{title}</h3>
                  <p className="text-xs text-[#F5F0E7]/75 mt-1.5 line-clamp-2">{desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#C6A15B] group-hover:gap-2.5 transition-all">
                    <span>{t.sections.exploreCategory}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* ===================================================================
          C. FEATURED PRODUCTS
         =================================================================== */}
      <section
        id="featured-products"
        className="bg-[#FAF7F2] border-y border-[#171511]/8 py-20 lg:py-24"
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
                {t.sections.featuredProducts}
              </h2>
              <p className="text-sm sm:text-base text-[#33302B]/80">
                {t.sections.featuredProductsSub}
              </p>
            </div>
            <a
              href="/shop"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop');
              }}
              className="text-sm font-medium text-[#704C35] hover:text-[#171511] inline-flex items-center gap-2 self-start md:self-auto"
            >
              <span>{t.sections.viewAllProducts}</span>
              <ArrowIcon className="w-4 h-4" />
            </a>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="bg-white border border-[#171511]/8 p-4 space-y-4 animate-pulse">
                  <div className="aspect-[4/3] bg-[#F5F0E7]" />
                  <div className="h-4 bg-[#F5F0E7] w-2/3" />
                  <div className="h-4 bg-[#F5F0E7] w-1/3" />
                </div>
              ))}
            </div>
          ) : featured.length === 0 ? (
            <div className="bg-white border border-[#171511]/10 p-12 text-center space-y-2">
              <p className="text-base font-medium text-[#171511]">
                {lang === 'ar'
                  ? 'لا توجد منتجات مميزة مضافة بعد.'
                  : 'No featured products added yet.'}
              </p>
              <p className="text-sm text-[#33302B]/70">
                {lang === 'ar'
                  ? 'يمكن للإدارة إضافة منتجات وتفعيل خيار (منتج مميز) من لوحة التحكم.'
                  : 'Administrators can add products and mark them as Featured from the Admin Dashboard.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================
          D. BEST SELLERS
         =================================================================== */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
              {t.sections.bestSellers}
            </h2>
            <p className="text-sm sm:text-base text-[#33302B]/80">
              {t.sections.bestSellersSub}
            </p>
          </div>
          <a
            href="/shop?sort=popularity"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop?sort=popularity');
            }}
            className="text-sm font-medium text-[#704C35] hover:text-[#171511] inline-flex items-center gap-2 self-start md:self-auto"
          >
            <span>{t.sections.viewAllProducts}</span>
            <ArrowIcon className="w-4 h-4" />
          </a>
        </div>

        {bestsellers.length > 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {bestsellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-[#FAF7F2] border border-[#171511]/10 p-10 text-center text-sm text-[#33302B]/75">
            {lang === 'ar'
              ? 'ستظهر هنا المنتجات المحددة كـ "الأكثر مبيعًا" من لوحة الإدارة.'
              : 'Products marked as Best Sellers in the Admin Dashboard will appear here.'}
          </div>
        )}
      </section>

      {/* ===================================================================
          E. BRAND STORY — Dark Editorial Contrast Split
         =================================================================== */}
      <section className="bg-[#171511] text-[#F5F0E7]">
        <div className="max-w-[1360px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[520px]">
            <LuxuryImage
              src={story?.image_url || '/src/assets/images/cat_oud_bakhoor_1796085141754.jpg'}
              alt={lang === 'ar' ? 'قصة المندلي للعطور والبخور' : 'ALMANDALI Brand Story'}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 p-8 sm:p-12 lg:p-16 xl:p-20 flex flex-col justify-center space-y-6">
            <p className="text-xs tracking-[0.24em] text-[#C6A15B]">
              {lang === 'ar' ? 'المندلي للعطور والبخور' : 'ALMANDALI HOUSE'}
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white leading-tight">
              {lang === 'ar'
                ? story?.headline_ar || 'حكاية من الفخامة والأناقة'
                : story?.headline_en || 'THE ESSENCE OF ELEGANCE'}
            </h2>
            <p className="text-base text-[#F5F0E7]/85 leading-relaxed">
              {lang === 'ar' ? story?.body_ar : story?.body_en}
            </p>
            {(lang === 'ar' ? story?.secondary_ar : story?.secondary_en) && (
              <p className="text-sm text-[#F5F0E7]/65 leading-relaxed">
                {lang === 'ar' ? story?.secondary_ar : story?.secondary_en}
              </p>
            )}
            <div className="pt-2">
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/about');
                }}
                className="inline-flex items-center gap-2.5 px-6 py-3 border border-[#C6A15B] text-[#C6A15B] hover:bg-[#C6A15B] hover:text-[#171511] text-sm font-medium transition-colors"
              >
                <span>{t.nav.about}</span>
                <ArrowIcon className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          F. WHY CHOOSE ALMANDALI?
         =================================================================== */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511] mb-12">
          {t.sections.whyChooseTitle}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-[#171511]/12 pt-10">
          {t.sections.whyChooseItems.map((item) => (
            <div key={item.num} className="space-y-3">
              <span className="text-sm font-semibold text-[#C6A15B] tabular-nums">
                {item.num}.
              </span>
              <h3 className="text-lg font-semibold text-[#171511]">{item.title}</h3>
              <p className="text-sm text-[#33302B]/80 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===================================================================
          G. SPECIAL OFFERS & COLLECTIONS (CMS-Editable, Zero Fake Discounts)
         =================================================================== */}
      {offers && offers.items.filter((o) => o.active).length > 0 && (
        <section className="bg-[#FAF7F2] border-y border-[#171511]/8 py-20 lg:py-24">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2 mb-12">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
                {lang === 'ar' ? offers.section_title_ar : offers.section_title_en}
              </h2>
              <p className="text-sm sm:text-base text-[#33302B]/80">
                {lang === 'ar' ? offers.section_subtitle_ar : offers.section_subtitle_en}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {offers.items
                .filter((o) => o.active)
                .map((offer) => (
                  <div
                    key={offer.id}
                    className="grid grid-cols-1 sm:grid-cols-12 bg-white border border-[#171511]/10 overflow-hidden"
                  >
                    <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#F5F0E7]">
                      <LuxuryImage
                        src={offer.image_url}
                        alt={lang === 'ar' ? offer.title_ar : offer.title_en}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                      <div className="space-y-2">
                        <h3 className="text-xl font-semibold text-[#171511]">
                          {lang === 'ar' ? offer.title_ar : offer.title_en}
                        </h3>
                        <p className="text-sm text-[#33302B]/80 leading-relaxed">
                          {lang === 'ar' ? offer.subtitle_ar : offer.subtitle_en}
                        </p>
                      </div>
                      <div>
                        <a
                          href={offer.link || '/shop'}
                          onClick={(e) => {
                            if (offer.link.startsWith('/')) {
                              e.preventDefault();
                              navigate(offer.link);
                            }
                          }}
                          className="inline-flex items-center gap-2 text-sm font-medium text-[#704C35] hover:text-[#171511] transition-colors"
                        >
                          <span>{lang === 'ar' ? offer.cta_ar : offer.cta_en}</span>
                          <ArrowIcon className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================
          H. BRAND GALLERY
         =================================================================== */}
      {gallery.length > 0 && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
          <div className="max-w-xl space-y-2 mb-12">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
              {t.sections.galleryTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#33302B]/80">{t.sections.gallerySub}</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {gallery.map((item) => (
              <figure
                key={item.id}
                className="group relative aspect-[4/3] overflow-hidden bg-[#171511]"
              >
                <LuxuryImage
                  src={item.image_url}
                  alt={lang === 'ar' ? item.caption_ar : item.caption_en}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {(item.caption_ar || item.caption_en) && (
                  <figcaption className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#171511]/85 via-[#171511]/40 to-transparent text-xs text-[#F5F0E7]/90">
                    {lang === 'ar' ? item.caption_ar : item.caption_en}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ===================================================================
          I. CUSTOMER REVIEWS — Verified Only (Zero Fabricated Reviews)
         =================================================================== */}
      <section className="bg-[#FAF7F2] border-y border-[#171511]/8 py-20 lg:py-24">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
                {t.sections.reviewsTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#33302B]/80">{t.sections.reviewsSub}</p>
            </div>

            <button
              type="button"
              onClick={() => setReviewFormOpen((v) => !v)}
              className="px-5 py-2.5 border border-[#171511] text-[#171511] hover:bg-[#171511] hover:text-[#F5F0E7] text-xs font-medium transition-colors self-start sm:self-auto cursor-pointer"
            >
              {t.sections.writeReview}
            </button>
          </div>

          {reviewFormOpen && (
            <form
              onSubmit={handleReviewSubmit}
              className="mb-10 bg-white border border-[#171511]/12 p-6 sm:p-8 max-w-2xl space-y-4"
            >
              <h3 className="text-base font-semibold text-[#171511]">{t.sections.writeReview}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#33302B] mb-1.5">
                    {t.contactPage.name}
                  </label>
                  <input
                    type="text"
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#171511]/20 bg-[#FAF7F2] text-sm outline-none focus:border-[#C6A15B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#33302B] mb-1.5">
                    {lang === 'ar' ? 'التقييم' : 'Rating'}
                  </label>
                  <div className="flex items-center gap-1.5 h-[42px]">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRevRating(n)}
                        aria-label={`${n} stars`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className="w-5 h-5 text-[#C6A15B]"
                          fill={n <= revRating ? '#C6A15B' : 'none'}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#33302B] mb-1.5">
                  {lang === 'ar' ? 'رأيك وتجربتك' : 'Your Experience'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#171511]/20 bg-[#FAF7F2] text-sm outline-none focus:border-[#C6A15B]"
                />
              </div>
              {revNotice && <p className="text-xs text-[#704C35]">{revNotice}</p>}
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="px-6 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-medium hover:bg-[#704C35] disabled:opacity-50 cursor-pointer"
                >
                  {lang === 'ar' ? 'إرسال للمراجعة' : 'Submit for Verification'}
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFormOpen(false)}
                  className="px-4 py-2.5 text-xs text-[#33302B] hover:text-[#171511] cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </form>
          )}

          {approvedReviews.length === 0 ? (
            <div className="bg-white border border-[#171511]/10 p-10 text-center space-y-2 max-w-2xl mx-auto">
              <p className="text-base font-medium text-[#171511]">{t.sections.noReviewsYet}</p>
              <p className="text-sm text-[#33302B]/75">{t.sections.noReviewsHint}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {approvedReviews.slice(0, 6).map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white border border-[#171511]/10 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className="w-4 h-4 text-[#C6A15B]"
                          fill={n <= rev.rating ? '#C6A15B' : 'none'}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-[#33302B] leading-relaxed">
                      {(lang === 'ar' ? rev.comment_ar || rev.comment_en : rev.comment_en || rev.comment_ar)}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#171511]/8 flex items-center justify-between text-xs text-[#33302B]/70">
                    <span className="font-semibold text-[#171511]">{rev.customer_name}</span>
                    <span>
                      {rev.is_verified
                        ? lang === 'ar'
                          ? 'تقييم موثّق'
                          : 'Verified'
                        : formatDate(rev.created_at, lang)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================
          J. LOCATION & CONTACT
         =================================================================== */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 space-y-6 flex flex-col justify-center">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#171511]">
              {t.sections.locationTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#33302B]/80 leading-relaxed">
              {t.sections.locationSub}
            </p>

            <div className="space-y-4 pt-2 border-t border-[#171511]/12 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#704C35] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#171511]">
                    {lang === 'ar'
                      ? contact?.country_ar || 'المملكة الأردنية الهاشمية'
                      : contact?.country_en || 'Jordan'}
                  </p>
                  <p className="text-[#33302B]/75 mt-0.5">
                    {(lang === 'ar' ? contact?.address_ar : contact?.address_en) ||
                      t.sections.addressPending}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#704C35] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#171511]">{t.contactPage.phoneLabel}</p>
                  <a
                    href={`tel:${contact?.phone || '+962780093693'}`}
                    dir="ltr"
                    className="text-[#33302B]/80 hover:text-[#704C35] tabular-nums"
                  >
                    {contact?.phone || '+962780093693'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#704C35] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#171511]">{t.contactPage.hoursLabel}</p>
                  <p className="text-[#33302B]/75">
                    {(lang === 'ar' ? contact?.hours_ar : contact?.hours_en) ||
                      t.sections.hoursPending}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <a
                href={contact?.maps_url || 'https://maps.app.goo.gl/5hE8aiZRMnL6Uj1q9'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] transition-colors inline-flex items-center gap-2"
              >
                <MapPin className="w-4 h-4 text-[#C6A15B]" />
                <span>{t.sections.openMaps}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href={contact?.whatsapp_url || 'https://wa.me/962780093693'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 border border-[#704C35] text-[#704C35] hover:bg-[#704C35] hover:text-[#F5F0E7] text-sm font-medium transition-colors inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.sections.chatWhatsapp}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#171511] text-[#F5F0E7] p-8 sm:p-12 flex flex-col justify-between border border-[#C6A15B]/25">
            <div className="space-y-4">
              <span className="wordmark-en text-2xl tracking-[0.24em] text-[#C6A15B] block">
                ALMANDALI
              </span>
              <p className="text-xs tracking-[0.26em] text-[#F5F0E7]/65">
                PERFUME &amp; INCENSE — JORDAN
              </p>
              <div className="w-14 h-px bg-[#C6A15B]/50 my-4" />
              <p className="text-sm text-[#F5F0E7]/80 leading-relaxed max-w-md">
                {lang === 'ar'
                  ? 'يمكنكم التوجه مباشرة إلى موقع المندلي عبر خرائط جوجل أو إرسال طلبكم عبر واتساب ليتم تنسيق التوصيل في الأردن.'
                  : 'Navigate directly to ALMANDALI using Google Maps or message us on WhatsApp to coordinate orders and delivery across Jordan.'}
              </p>
            </div>

            <div className="mt-10 pt-6 border-t border-[#F5F0E7]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#F5F0E7]/75">
              <span dir="ltr" className="tabular-nums">
                WhatsApp: {contact?.whatsapp_number || '+962780093693'}
              </span>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/contact');
                }}
                className="text-[#C6A15B] hover:underline inline-flex items-center gap-1.5"
              >
                <span>{t.nav.contact}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          K. NEWSLETTER SECTION
         =================================================================== */}
      <section className="bg-[#FAF7F2] border-t border-[#171511]/10 py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#171511]">
            {t.sections.newsletterTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#33302B]/80">{t.sections.newsletterSub}</p>

          {newsletterDone ? (
            <p className="text-sm font-medium text-[#704C35] py-3">{t.sections.newsletterSuccess}</p>
          ) : (
            <form onSubmit={handleNewsletterSubmit} className="space-y-4 max-w-xl mx-auto pt-2">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder={t.sections.newsletterPlaceholder}
                  className="flex-1 bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={newsletterSubmitting}
                  className="px-7 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.sections.newsletterCta}
                </button>
              </div>

              <label className="inline-flex items-start gap-2.5 text-xs text-[#33302B]/80 text-start cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsletterConsent}
                  onChange={(e) => setNewsletterConsent(e.target.checked)}
                  className="mt-0.5 accent-[#704C35]"
                />
                <span>{t.sections.newsletterConsent}</span>
              </label>

              {newsletterError && <p className="text-xs text-[#704C35]">{newsletterError}</p>}
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
