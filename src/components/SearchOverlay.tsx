import React, { useEffect, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Product } from '../types/store';
import { formatJOD } from '../utils/format';
import { LuxuryImage } from './LuxuryImage';

export const SearchOverlay: React.FC = () => {
  const { searchOpen, setSearchOpen, lang, t, categories, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!searchOpen) {
      setQuery('');
      setResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setResults((data.products || []).slice(0, 6));
        }
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate(`/shop?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="fixed inset-0 bg-[#171511]/70 backdrop-blur-xs"
        onClick={() => setSearchOpen(false)}
      />
      <div className="relative z-10 bg-[#FAF7F2] border-b border-[#171511]/15 shadow-2xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex items-center justify-between mb-6">
            <span className="text-xs font-medium text-[#704C35] tracking-wider">
              {t.nav.search} — ALMANDALI
            </span>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="w-9 h-9 flex items-center justify-center text-[#171511] hover:text-[#C6A15B] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="relative">
            <Search className="w-5 h-5 text-[#704C35] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.catalog.searchPlaceholder}
              className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] py-4 ps-12 pe-28 text-base text-[#171511] outline-none"
            />
            <button
              type="submit"
              className="absolute top-1/2 -translate-y-1/2 end-2 px-4 py-2 bg-[#171511] text-[#F5F0E7] text-xs font-medium hover:bg-[#704C35] transition-colors cursor-pointer"
            >
              {t.nav.search}
            </button>
          </form>

          {/* Live Results */}
          {query.trim().length > 0 ? (
            <div className="mt-6">
              {loading ? (
                <p className="text-sm text-[#33302B]/70 py-4">
                  {lang === 'ar' ? 'جاري البحث...' : 'Searching...'}
                </p>
              ) : results.length === 0 ? (
                <div className="py-6 text-center space-y-1">
                  <p className="text-sm font-medium text-[#171511]">{t.catalog.emptyTitle}</p>
                  <p className="text-xs text-[#33302B]/70">{t.catalog.emptyDesc}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {results.map((p) => {
                    const name = lang === 'ar' ? p.name_ar : p.name_en;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/product/${p.slug}`);
                        }}
                        className="flex items-center gap-3 p-2.5 bg-white border border-[#171511]/8 hover:border-[#C6A15B] text-start transition-colors cursor-pointer"
                      >
                        <div className="w-14 h-14 bg-[#F5F0E7] shrink-0 overflow-hidden">
                          <LuxuryImage src={p.images[0]} alt={name} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#171511] truncate">{name}</p>
                          <p className="text-xs text-[#704C35] tabular-nums mt-0.5">
                            {formatJOD(p.price_jod, lang)}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#33302B]/40 rtl:rotate-180 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 pt-5 border-t border-[#171511]/10">
              <p className="text-xs font-medium text-[#33302B]/70 mb-3">
                {t.sections.shopByCategory}
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/category/${c.slug}`);
                    }}
                    className="px-3.5 py-2 text-xs bg-white border border-[#171511]/15 text-[#171511] hover:border-[#C6A15B] hover:text-[#704C35] transition-colors cursor-pointer"
                  >
                    {lang === 'ar' ? c.name_ar : c.name_en}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
