import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { useApp } from '../context/AppContext';
import { usePageSEO } from '../utils/format';

export const AboutPage: React.FC = () => {
  const { lang, t, isRtl, settings, navigate } = useApp();
  const story = settings?.brandStory;
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  usePageSEO({
    title: `${t.nav.about} | ALMANDALI PERFUME & INCENSE`,
    description:
      lang === 'ar'
        ? story?.body_ar || 'تعرف على المندلي للعطور والبخور في الأردن.'
        : story?.body_en || 'Learn about ALMANDALI PERFUME & INCENSE in Jordan.',
  });

  return (
    <div className="bg-[#F5F0E7] min-h-screen">
      {/* Header Banner */}
      <section className="bg-[#171511] text-[#F5F0E7] py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl space-y-4">
          <p className="text-xs tracking-[0.25em] text-[#C6A15B]">ALMANDALI PERFUME &amp; INCENSE</p>
          <h1 className="text-3xl sm:text-5xl font-semibold text-white">
            {lang === 'ar'
              ? story?.headline_ar || 'حكاية من الفخامة والأناقة'
              : story?.headline_en || 'THE ESSENCE OF ELEGANCE'}
          </h1>
          <p className="text-base text-[#F5F0E7]/80 leading-relaxed">
            {lang === 'ar' ? story?.body_ar : story?.body_en}
          </p>
        </div>
      </section>

      {/* Editorial Split */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 aspect-[4/3] bg-white border border-[#171511]/10 overflow-hidden">
            <LuxuryImage
              src={story?.image_url || '/src/assets/images/cat_oud_bakhoor_1796085141754.jpg'}
              alt="ALMANDALI Perfume & Incense"
            />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#171511]">
              {lang === 'ar' ? 'المندلي للعطور والبخور — الأردن' : 'ALMANDALI — Jordan'}
            </h2>
            <p className="text-base text-[#33302B]/85 leading-relaxed whitespace-pre-line">
              {lang === 'ar' ? story?.body_ar : story?.body_en}
            </p>
            {(lang === 'ar' ? story?.secondary_ar : story?.secondary_en) && (
              <p className="text-sm text-[#33302B]/75 leading-relaxed whitespace-pre-line">
                {lang === 'ar' ? story?.secondary_ar : story?.secondary_en}
              </p>
            )}

            <div className="pt-4 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-7 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="px-7 py-3 border border-[#171511]/25 text-[#171511] text-sm font-medium hover:border-[#C6A15B] transition-colors cursor-pointer"
              >
                {t.nav.contact}
              </button>
            </div>
          </div>
        </div>

        {/* Values Grid */}
        <div className="mt-20 pt-16 border-t border-[#171511]/12">
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#171511] mb-10">
            {t.sections.whyChooseTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {t.sections.whyChooseItems.map((item) => (
              <div key={item.num} className="space-y-2.5">
                <span className="text-sm font-semibold text-[#C6A15B] tabular-nums">{item.num}.</span>
                <h3 className="text-base font-semibold text-[#171511]">{item.title}</h3>
                <p className="text-sm text-[#33302B]/80 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
