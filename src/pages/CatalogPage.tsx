import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import type { Product } from '../types/store';
import { usePageSEO } from '../utils/format';

interface CatalogPageProps {
  categorySlug?: string;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({ categorySlug }) => {
  const { lang, t, categories, searchQueryString, navigate } = useApp();

  const initialParams = useMemo(() => new URLSearchParams(searchQueryString), [searchQueryString]);

  const [search, setSearch] = useState(initialParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(categorySlug || initialParams.get('category') || '');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [selectedFamily, setSelectedFamily] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedAvailability, setSelectedAvailability] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState(initialParams.get('sort') || 'newest');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [allCatalogProducts, setAllCatalogProducts] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Sync category prop when navigating between /shop and /category/:slug
  useEffect(() => {
    setSelectedCategory(categorySlug || '');
    setSelectedSubcategory('');
  }, [categorySlug]);

  useEffect(() => {
    const params = new URLSearchParams(searchQueryString);
    const q = params.get('search');
    if (q !== null) setSearch(q);
    const s = params.get('sort');
    if (s) setSort(s);
  }, [searchQueryString]);

  // Load distinct filter facets once
  useEffect(() => {
    fetch('/api/products')
      .then((r) => r.json())
      .then((d) => setAllCatalogProducts(d.products || []))
      .catch(() => {});
  }, []);

  // Fetch filtered products from real backend API
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedSubcategory) params.set('subcategory', selectedSubcategory);
    if (selectedFamily) params.set('family', selectedFamily);
    if (selectedSize) params.set('size', selectedSize);
    if (selectedAvailability) params.set('availability', selectedAvailability);
    if (minPrice !== '') params.set('minPrice', minPrice);
    if (maxPrice !== '') params.set('maxPrice', maxPrice);
    if (sort) params.set('sort', sort);

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch((err) => {
        if (err.name !== 'AbortError') setProducts([]);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [
    search,
    selectedCategory,
    selectedSubcategory,
    selectedFamily,
    selectedSize,
    selectedAvailability,
    minPrice,
    maxPrice,
    sort,
  ]);

  const activeCategory = categories.find((c) => c.slug === selectedCategory);
  const pageTitle = activeCategory
    ? lang === 'ar'
      ? activeCategory.name_ar
      : activeCategory.name_en
    : t.catalog.allProducts;

  const pageDesc = activeCategory
    ? lang === 'ar'
      ? activeCategory.description_ar
      : activeCategory.description_en
    : lang === 'ar'
    ? 'تصفح جميع العطور الرجالية والنسائية والشرقية والعود والبخور ومعطرات الجسم وأطقم الهدايا في الأردن.'
    : "Browse all men's, women's, oriental perfumes, oud & bakhoor, mists, and gift sets in Jordan.";

  usePageSEO({
    title: `${pageTitle} | ALMANDALI PERFUME & INCENSE`,
    description: pageDesc,
  });

  const fragranceFamilies = useMemo(() => {
    const set = new Set<string>();
    allCatalogProducts.forEach((p) => {
      const f = lang === 'ar' ? p.fragrance_family_ar : p.fragrance_family_en;
      if (f) set.add(f);
    });
    return Array.from(set);
  }, [allCatalogProducts, lang]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    allCatalogProducts.forEach((p) => {
      p.sizes.forEach((s) => {
        if (s.label) set.add(s.label);
      });
    });
    return Array.from(set);
  }, [allCatalogProducts]);

  const clearFilters = () => {
    setSearch('');
    if (!categorySlug) setSelectedCategory('');
    setSelectedSubcategory('');
    setSelectedFamily('');
    setSelectedSize('');
    setSelectedAvailability('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
  };

  const hasActiveFilters =
    Boolean(search) ||
    (!categorySlug && Boolean(selectedCategory)) ||
    Boolean(selectedSubcategory) ||
    Boolean(selectedFamily) ||
    Boolean(selectedSize) ||
    Boolean(selectedAvailability) ||
    minPrice !== '' ||
    maxPrice !== '';

  const filterControls = (
    <div className="space-y-6">
      {/* Category Selector (shown on /shop) */}
      {!categorySlug && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171511]">
            {t.catalog.category}
          </label>
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setSelectedSubcategory('');
            }}
            className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
          >
            <option value="">{t.catalog.allCategories}</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {lang === 'ar' ? c.name_ar : c.name_en}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Subcategories */}
      {activeCategory && activeCategory.subcategories.length > 0 && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171511]">
            {t.catalog.subcategory}
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSubcategory('')}
              className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                selectedSubcategory === ''
                  ? 'bg-[#171511] text-[#F5F0E7] border-[#171511]'
                  : 'bg-white text-[#33302B] border-[#171511]/15 hover:border-[#C6A15B]'
              }`}
            >
              {t.catalog.allSubcategories}
            </button>
            {activeCategory.subcategories.map((sub) => {
              const label = lang === 'ar' ? sub.ar : sub.en;
              return (
                <button
                  key={sub.slug}
                  type="button"
                  onClick={() => setSelectedSubcategory(label)}
                  className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                    selectedSubcategory === label
                      ? 'bg-[#171511] text-[#F5F0E7] border-[#171511]'
                      : 'bg-white text-[#33302B] border-[#171511]/15 hover:border-[#C6A15B]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Fragrance Family */}
      {fragranceFamilies.length > 0 && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171511]">{t.catalog.family}</label>
          <select
            value={selectedFamily}
            onChange={(e) => setSelectedFamily(e.target.value)}
            className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
          >
            <option value="">{t.catalog.allFamilies}</option>
            {fragranceFamilies.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Size Filter */}
      {availableSizes.length > 0 && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171511]">{t.catalog.size}</label>
          <select
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
          >
            <option value="">{t.catalog.allSizes}</option>
            {availableSizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Availability */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#171511]">
          {t.catalog.availability}
        </label>
        <select
          value={selectedAvailability}
          onChange={(e) => setSelectedAvailability(e.target.value)}
          className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
        >
          <option value="">{t.catalog.allAvailability}</option>
          <option value="in_stock">{t.product.inStock}</option>
          <option value="low_stock">{t.product.lowStock}</option>
          <option value="upon_request">{t.product.uponRequest}</option>
          <option value="out_of_stock">{t.product.outOfStock}</option>
        </select>
      </div>

      {/* Price Range */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#171511]">
          {t.catalog.priceRange}
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            step="1"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder={t.catalog.minPrice}
            className="w-full bg-white border border-[#171511]/20 px-3 py-2 text-sm tabular-nums outline-none focus:border-[#C6A15B]"
          />
          <input
            type="number"
            min="0"
            step="1"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder={t.catalog.maxPrice}
            className="w-full bg-white border border-[#171511]/20 px-3 py-2 text-sm tabular-nums outline-none focus:border-[#C6A15B]"
          />
        </div>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="w-full py-2.5 border border-[#704C35] text-[#704C35] hover:bg-[#704C35] hover:text-[#F5F0E7] text-xs font-medium transition-colors cursor-pointer"
        >
          {t.catalog.clearFilters}
        </button>
      )}
    </div>
  );

  return (
    <div className="bg-[#F5F0E7] min-h-screen">
      {/* Category / Shop Editorial Header */}
      <section className="relative bg-[#171511] text-[#F5F0E7] overflow-hidden">
        {activeCategory && (
          <div className="absolute inset-0">
            <LuxuryImage
              src={activeCategory.image_url}
              alt={pageTitle}
              className="w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171511] via-[#171511]/65 to-[#171511]/45" />
          </div>
        )}
        <div className="relative max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="flex items-center gap-2 text-xs text-[#C6A15B] mb-3">
            <button type="button" onClick={() => navigate('/')} className="hover:underline cursor-pointer">
              {t.nav.home}
            </button>
            <span>/</span>
            <button type="button" onClick={() => navigate('/shop')} className="hover:underline cursor-pointer">
              {t.nav.shop}
            </button>
            {activeCategory && (
              <>
                <span>/</span>
                <span className="text-[#F5F0E7]">{pageTitle}</span>
              </>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-white">{pageTitle}</h1>
          <p className="mt-3 text-sm sm:text-base text-[#F5F0E7]/80 max-w-2xl leading-relaxed">
            {pageDesc}
          </p>

          {/* Quick Category Switcher Bar */}
          <div className="mt-8 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                !categorySlug
                  ? 'bg-[#C6A15B] text-[#171511] border-[#C6A15B]'
                  : 'border-[#F5F0E7]/25 text-[#F5F0E7]/85 hover:border-[#C6A15B]'
              }`}
            >
              {t.catalog.allCategories}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => navigate(`/category/${cat.slug}`)}
                className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  categorySlug === cat.slug
                    ? 'bg-[#C6A15B] text-[#171511] border-[#C6A15B]'
                    : 'border-[#F5F0E7]/25 text-[#F5F0E7]/85 hover:border-[#C6A15B]'
                }`}
              >
                {lang === 'ar' ? cat.name_ar : cat.name_en}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Catalog Workspace */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        {/* Search & Sort Toolbar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pb-6 mb-8 border-b border-[#171511]/10">
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-[#704C35] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.catalog.searchPlaceholder}
              className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] py-2.5 ps-10 pe-10 text-sm outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute top-1/2 -translate-y-1/2 end-3 text-[#33302B]/50 hover:text-[#171511] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden px-4 py-2.5 bg-white border border-[#171511]/20 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.catalog.filters}</span>
            </button>

            <span className="text-xs text-[#33302B]/75 tabular-nums whitespace-nowrap">
              {products.length} {t.catalog.resultsCount}
            </span>

            <select
              aria-label={t.catalog.sortBy}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3 py-2.5 text-xs font-medium outline-none focus:border-[#C6A15B]"
            >
              <option value="newest">{t.catalog.sortNewest}</option>
              <option value="price_asc">{t.catalog.sortPriceAsc}</option>
              <option value="price_desc">{t.catalog.sortPriceDesc}</option>
              <option value="popularity">{t.catalog.sortPopularity}</option>
            </select>
          </div>
        </div>

        {/* Mobile Filters Panel */}
        {mobileFiltersOpen && (
          <div className="lg:hidden bg-[#FAF7F2] border border-[#171511]/12 p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold">{t.catalog.filters}</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="text-[#33302B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {filterControls}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Desktop Sidebar Filters */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-24 bg-[#FAF7F2] border border-[#171511]/10 p-6">
              <h2 className="text-sm font-semibold text-[#171511] pb-3 mb-5 border-b border-[#171511]/10">
                {t.catalog.filters}
              </h2>
              {filterControls}
            </div>
          </aside>

          {/* Product Results Grid */}
          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="bg-white border border-[#171511]/8 p-4 space-y-4 animate-pulse">
                    <div className="aspect-[4/3] bg-[#F5F0E7]" />
                    <div className="h-4 bg-[#F5F0E7] w-2/3" />
                    <div className="h-4 bg-[#F5F0E7] w-1/3" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-[#FAF7F2] border border-[#171511]/10 p-14 text-center space-y-4">
                <p className="text-lg font-semibold text-[#171511]">{t.catalog.emptyTitle}</p>
                <p className="text-sm text-[#33302B]/75 max-w-md mx-auto">{t.catalog.emptyDesc}</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-6 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-medium hover:bg-[#704C35] transition-colors cursor-pointer"
                  >
                    {t.catalog.clearFilters}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
