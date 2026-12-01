import React from 'react';
import { useApp } from '../context/AppContext';
import { usePageSEO } from '../utils/format';

interface PolicyPageProps {
  type: 'privacy' | 'shipping' | 'returns';
}

export const PolicyPage: React.FC<PolicyPageProps> = ({ type }) => {
  const { lang, t, settings, navigate } = useApp();

  const titleMap = {
    privacy: t.policies.privacy,
    shipping: t.policies.shipping,
    returns: t.policies.returns,
  };

  const policies = settings?.policies;
  const body =
    type === 'privacy'
      ? lang === 'ar'
        ? policies?.privacy_ar
        : policies?.privacy_en
      : type === 'shipping'
      ? lang === 'ar'
        ? policies?.shipping_ar
        : policies?.shipping_en
      : lang === 'ar'
      ? policies?.returns_ar
      : policies?.returns_en;

  const title = titleMap[type];

  usePageSEO({
    title: `${title} | ALMANDALI PERFUME & INCENSE`,
    description: `${title} — ALMANDALI PERFUME & INCENSE (Jordan)`,
  });

  return (
    <div className="bg-[#F5F0E7] min-h-screen py-14 lg:py-20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="space-y-3 pb-6 border-b border-[#171511]/12">
          <p className="text-xs tracking-[0.22em] text-[#704C35]">ALMANDALI PERFUME &amp; INCENSE</p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#171511]">{title}</h1>
        </div>

        <article className="bg-[#FAF7F2] border border-[#171511]/10 p-7 sm:p-10 space-y-6">
          <p className="text-base text-[#33302B] leading-loose whitespace-pre-line">{body}</p>
        </article>

        <div className="flex flex-wrap gap-4 text-xs text-[#704C35]">
          <button
            type="button"
            onClick={() => navigate('/privacy-policy')}
            className="hover:underline cursor-pointer"
          >
            {t.policies.privacy}
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => navigate('/shipping-policy')}
            className="hover:underline cursor-pointer"
          >
            {t.policies.shipping}
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => navigate('/return-policy')}
            className="hover:underline cursor-pointer"
          >
            {t.policies.returns}
          </button>
        </div>
      </div>
    </div>
  );
};
