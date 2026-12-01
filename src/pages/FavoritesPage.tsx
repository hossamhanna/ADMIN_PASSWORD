import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import type { Product } from '../types/store';
import { usePageSEO } from '../utils/format';

export const FavoritesPage: React.FC = () => {
  const { lang, t, favorites, navigate } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  usePageSEO({
    title: `${t.nav.favorites} | ALMANDALI PERFUME & INCENSE`,
    description:
      lang === 'ar'
        ? 'قائمة العطور والعود المحفوظة في المفضلة لدى المندلي.'
        : 'Your saved fragrances and oud selections at ALMANDALI.',
  });

  useEffect(() => {
    setLoading(true);
    fetch('/api/products')
      .then((r) => r.json())
      .then((d) => {
        const all: Product[] = d.products || [];
        setProducts(all.filter((p) => favorites.includes(p.id)));
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [favorites]);

  return (
    <div className="bg-[#F5F0E7] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pb-6 mb-10 border-b border-[#171511]/12 flex items-end justify-between gap-4">
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#171511]">
            {t.nav.favorites} ({products.length})
          </h1>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-xs font-medium text-[#704C35] hover:text-[#171511] underline underline-offset-4 cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white h-72 border border-[#171511]/8" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-[#FAF7F2] border border-[#171511]/10 p-14 text-center space-y-4 max-w-xl mx-auto">
            <Heart className="w-10 h-10 text-[#C6A15B] mx-auto" strokeWidth={1.3} />
            <p className="text-lg font-semibold text-[#171511]">
              {lang === 'ar' ? 'قائمة المفضلة فارغة' : 'No saved items yet'}
            </p>
            <p className="text-sm text-[#33302B]/75">
              {lang === 'ar'
                ? 'اضغط على أيقونة القلب على أي عطر أو بخور لحفظه والرجوع إليه لاحقًا.'
                : 'Tap the heart icon on any perfume or incense to save it here for later.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-7 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] cursor-pointer"
            >
              {t.cart.continueShopping}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
