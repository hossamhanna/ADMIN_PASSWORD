import React, { useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { LuxuryImage } from '../../components/LuxuryImage';
import { useApp } from '../../context/AppContext';
import type { AvailabilityStatus, Product, ProductSizeOption } from '../../types/store';

interface ProductFormModalProps {
  product: Product | null;
  token: string;
  onClose: () => void;
  onSaved: () => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  product,
  token,
  onClose,
  onSaved,
}) => {
  const { lang, categories } = useApp();

  const [nameAr, setNameAr] = useState(product?.name_ar || '');
  const [nameEn, setNameEn] = useState(product?.name_en || '');
  const [categorySlug, setCategorySlug] = useState(
    product?.category_slug || categories[0]?.slug || 'mens-perfumes'
  );
  const [subcategoryAr, setSubcategoryAr] = useState(product?.subcategory_ar || '');
  const [subcategoryEn, setSubcategoryEn] = useState(product?.subcategory_en || '');
  const [descriptionAr, setDescriptionAr] = useState(product?.description_ar || '');
  const [descriptionEn, setDescriptionEn] = useState(product?.description_en || '');
  const [priceJod, setPriceJod] = useState(String(product?.price_jod ?? ''));
  const [originalPriceJod, setOriginalPriceJod] = useState(
    product?.original_price_jod !== null && product?.original_price_jod !== undefined
      ? String(product.original_price_jod)
      : ''
  );
  const [volumeLabel, setVolumeLabel] = useState(product?.volume_label || '100 ml');
  const [stock, setStock] = useState(String(product?.stock ?? 10));
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    product?.availability_status || 'in_stock'
  );
  const [familyAr, setFamilyAr] = useState(product?.fragrance_family_ar || '');
  const [familyEn, setFamilyEn] = useState(product?.fragrance_family_en || '');
  const [topAr, setTopAr] = useState(product?.top_notes_ar || '');
  const [topEn, setTopEn] = useState(product?.top_notes_en || '');
  const [heartAr, setHeartAr] = useState(product?.heart_notes_ar || '');
  const [heartEn, setHeartEn] = useState(product?.heart_notes_en || '');
  const [baseAr, setBaseAr] = useState(product?.base_notes_ar || '');
  const [baseEn, setBaseEn] = useState(product?.base_notes_en || '');
  const [usageAr, setUsageAr] = useState(product?.usage_ar || '');
  const [usageEn, setUsageEn] = useState(product?.usage_en || '');
  const [images, setImages] = useState<string[]>(product?.images || []);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [sizes, setSizes] = useState<ProductSizeOption[]>(
    product?.sizes && product.sizes.length > 0
      ? product.sizes
      : [{ label: '100 ml', price_jod: Number(product?.price_jod || 0), stock: Number(product?.stock || 10) }]
  );
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  const [isFeatured, setIsFeatured] = useState(product?.is_featured ?? false);
  const [isBestseller, setIsBestseller] = useState(product?.is_bestseller ?? false);
  const [isPromotional, setIsPromotional] = useState(product?.is_promotional ?? false);
  const [isDemo, setIsDemo] = useState(product?.is_demo ?? false);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const activeCategory = categories.find((c) => c.slug === categorySlug);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError(lang === 'ar' ? 'حجم الصورة يجب ألا يتجاوز 4 ميغابايت.' : 'Image must be under 4MB.');
      return;
    }
    setUploading(true);
    setError('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        setImages((prev) => [...prev, data.url]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    setNewImageUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedPrice = Number(priceJod);
    if (!nameAr.trim() || !nameEn.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال الاسم بالعربية والإنجليزية وسعر صحيح بالدينار الأردني.'
          : 'Arabic name, English name, and valid JOD price are required.'
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name_ar: nameAr.trim(),
        name_en: nameEn.trim(),
        category_slug: categorySlug,
        subcategory_ar: subcategoryAr.trim(),
        subcategory_en: subcategoryEn.trim(),
        description_ar: descriptionAr.trim(),
        description_en: descriptionEn.trim(),
        price_jod: parsedPrice,
        original_price_jod: originalPriceJod !== '' ? Number(originalPriceJod) : null,
        volume_label: volumeLabel.trim(),
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        availability_status: availability,
        fragrance_family_ar: familyAr.trim(),
        fragrance_family_en: familyEn.trim(),
        top_notes_ar: topAr.trim(),
        top_notes_en: topEn.trim(),
        heart_notes_ar: heartAr.trim(),
        heart_notes_en: heartEn.trim(),
        base_notes_ar: baseAr.trim(),
        base_notes_en: baseEn.trim(),
        usage_ar: usageAr.trim(),
        usage_en: usageEn.trim(),
        images,
        sizes: sizes.filter((s) => s.label.trim()),
        is_active: isActive,
        is_featured: isFeatured,
        is_bestseller: isBestseller,
        is_promotional: isPromotional,
        is_demo: isDemo,
      };

      const url = product ? `/api/admin/products/${product.id}` : '/api/admin/products';
      const method = product ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#171511]/70 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] border border-[#171511]/15 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#171511]/12">
          <h2 className="text-xl font-semibold text-[#171511]">
            {product
              ? lang === 'ar'
                ? 'تعديل المنتج'
                : 'Edit Product'
              : lang === 'ar'
              ? 'إضافة منتج جديد'
              : 'Add New Product'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 text-[#171511] hover:text-[#C6A15B] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Bilingual Names */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'اسم المنتج (عربي) *' : 'Product Name (Arabic) *'}
              </label>
              <input
                type="text"
                required
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3.5 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'اسم المنتج (إنجليزي) *' : 'Product Name (English) *'}
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3.5 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              />
            </div>
          </div>

          {/* Category, Subcategory, Availability */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'القسم' : 'Category'}
              </label>
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {lang === 'ar' ? c.name_ar : c.name_en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'التصنيف الفرعي' : 'Subcategory'}
              </label>
              <select
                value={subcategoryEn}
                onChange={(e) => {
                  const matched = activeCategory?.subcategories.find((s) => s.en === e.target.value);
                  setSubcategoryEn(matched?.en || '');
                  setSubcategoryAr(matched?.ar || '');
                }}
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              >
                <option value="">—</option>
                {(activeCategory?.subcategories || []).map((s) => (
                  <option key={s.slug} value={s.en}>
                    {lang === 'ar' ? s.ar : s.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'حالة التوفر' : 'Availability'}
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              >
                <option value="in_stock">{lang === 'ar' ? 'متوفر' : 'In Stock'}</option>
                <option value="low_stock">{lang === 'ar' ? 'كمية محدودة' : 'Low Stock'}</option>
                <option value="upon_request">{lang === 'ar' ? 'عند الطلب' : 'Upon Request'}</option>
                <option value="out_of_stock">{lang === 'ar' ? 'غير متوفر' : 'Out of Stock'}</option>
              </select>
            </div>
          </div>

          {/* Pricing, Volume, Stock */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'السعر (د.أ) *' : 'Price (JOD) *'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={priceJod}
                onChange={(e) => setPriceJod(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm tabular-nums outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'السعر قبل الخصم (اختياري)' : 'Compare Price (Optional)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={originalPriceJod}
                onChange={(e) => setOriginalPriceJod(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm tabular-nums outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'الحجم / الوزن' : 'Volume / Weight'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={volumeLabel}
                onChange={(e) => setVolumeLabel(e.target.value)}
                placeholder="100 ml / 50 g"
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'المخزون' : 'Stock'}
              </label>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3 py-2.5 text-sm tabular-nums outline-none focus:border-[#C6A15B]"
              />
            </div>
          </div>

          {/* Multi-Size Variants */}
          <div className="space-y-3 bg-white border border-[#171511]/10 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">
                {lang === 'ar' ? 'الأحجام / الأوزان المتاحة' : 'Available Sizes / Weights'}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSizes((prev) => [
                    ...prev,
                    { label: '', price_jod: Number(priceJod || 0), stock: Number(stock || 0) },
                  ])
                }
                className="text-xs text-[#704C35] hover:text-[#171511] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إضافة حجم' : 'Add Size'}</span>
              </button>
            </div>
            {sizes.map((s, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  dir="ltr"
                  placeholder="50 ml"
                  value={s.label}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  className="col-span-5 bg-[#FAF7F2] border border-[#171511]/15 px-3 py-2 text-xs outline-none"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="JOD"
                  value={s.price_jod}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, price_jod: Number(e.target.value) } : item
                      )
                    )
                  }
                  className="col-span-3 bg-[#FAF7F2] border border-[#171511]/15 px-3 py-2 text-xs tabular-nums outline-none"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Stock"
                  value={s.stock}
                  onChange={(e) =>
                    setSizes((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, stock: Math.max(0, Number(e.target.value)) } : item
                      )
                    )
                  }
                  className="col-span-3 bg-[#FAF7F2] border border-[#171511]/15 px-3 py-2 text-xs tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSizes((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center text-[#33302B]/50 hover:text-[#704C35] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Bilingual Descriptions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'الوصف (عربي)' : 'Description (Arabic)'}
              </label>
              <textarea
                rows={3}
                dir="rtl"
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3.5 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'الوصف (إنجليزي)' : 'Description (English)'}
              </label>
              <textarea
                rows={3}
                dir="ltr"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 px-3.5 py-2.5 text-sm outline-none focus:border-[#C6A15B]"
              />
            </div>
          </div>

          {/* Fragrance Family & Olfactory Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              dir="rtl"
              placeholder={lang === 'ar' ? 'العائلة العطرية (عربي)' : 'Fragrance Family (AR)'}
              value={familyAr}
              onChange={(e) => setFamilyAr(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="Fragrance Family (EN)"
              value={familyEn}
              onChange={(e) => setFamilyEn(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="rtl"
              placeholder={lang === 'ar' ? 'المقدمة العطرية (عربي)' : 'Top Notes (AR)'}
              value={topAr}
              onChange={(e) => setTopAr(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="Top Notes (EN)"
              value={topEn}
              onChange={(e) => setTopEn(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="rtl"
              placeholder={lang === 'ar' ? 'قلب العطر (عربي)' : 'Heart Notes (AR)'}
              value={heartAr}
              onChange={(e) => setHeartAr(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="Heart Notes (EN)"
              value={heartEn}
              onChange={(e) => setHeartEn(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="rtl"
              placeholder={lang === 'ar' ? 'القاعدة العطرية (عربي)' : 'Base Notes (AR)'}
              value={baseAr}
              onChange={(e) => setBaseAr(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="Base Notes (EN)"
              value={baseEn}
              onChange={(e) => setBaseEn(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="rtl"
              placeholder={lang === 'ar' ? 'إرشادات الاستخدام (عربي)' : 'Usage Instructions (AR)'}
              value={usageAr}
              onChange={(e) => setUsageAr(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="Usage Instructions (EN)"
              value={usageEn}
              onChange={(e) => setUsageEn(e.target.value)}
              className="bg-white border border-[#171511]/20 px-3.5 py-2 text-sm outline-none"
            />
          </div>

          {/* Product Images Upload & Gallery */}
          <div className="space-y-3 bg-white border border-[#171511]/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">
                {lang === 'ar' ? 'صور المنتج' : 'Product Images'}
              </span>
              <label className="px-3 py-1.5 bg-[#171511] text-[#F5F0E7] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#704C35]">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploading
                    ? lang === 'ar'
                      ? 'جاري الرفع...'
                      : 'Uploading...'
                    : lang === 'ar'
                    ? 'رفع صورة (JPG/PNG/WebP)'
                    : 'Upload Image'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="https://... or /uploads/..."
                className="flex-1 bg-[#FAF7F2] border border-[#171511]/15 px-3 py-2 text-xs outline-none"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="px-4 py-2 border border-[#171511]/25 text-xs font-medium hover:border-[#C6A15B] cursor-pointer"
              >
                {lang === 'ar' ? 'إضافة رابط' : 'Add URL'}
              </button>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-2">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative aspect-[4/3] bg-[#F5F0E7] border border-[#171511]/10">
                    <LuxuryImage src={url} alt={`Product ${idx + 1}`} />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 end-1 w-6 h-6 bg-[#171511]/85 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Merchandising Flags */}
          <div className="flex flex-wrap gap-6 text-xs text-[#171511]">
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#171511]"
              />
              <span>{lang === 'ar' ? 'مفعّل في المتجر' : 'Active in Storefront'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-[#704C35]"
              />
              <span>{lang === 'ar' ? 'منتج مميز' : 'Featured Product'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isBestseller}
                onChange={(e) => setIsBestseller(e.target.checked)}
                className="accent-[#704C35]"
              />
              <span>{lang === 'ar' ? 'الأكثر مبيعًا' : 'Best Seller'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPromotional}
                onChange={(e) => setIsPromotional(e.target.checked)}
                className="accent-[#704C35]"
              />
              <span>{lang === 'ar' ? 'عرض ترويجي' : 'Promotional'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isDemo}
                onChange={(e) => setIsDemo(e.target.checked)}
                className="accent-[#704C35]"
              />
              <span>{lang === 'ar' ? 'تحديد كنموذج عرض تجريبي' : 'Mark as Demo Showcase'}</span>
            </label>
          </div>

          {error && <p className="text-xs text-[#704C35] bg-white p-3 border border-[#704C35]/40">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#171511]/12">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-medium text-[#33302B] hover:text-[#171511] cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-7 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-semibold hover:bg-[#704C35] disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? lang === 'ar'
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                ? 'حفظ المنتج'
                : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
