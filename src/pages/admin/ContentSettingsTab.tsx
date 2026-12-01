import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Category, SiteSettings } from '../../types/store';

interface ContentSettingsTabProps {
  token: string;
}

export const ContentSettingsTab: React.FC<ContentSettingsTabProps> = ({ token }) => {
  const { lang, categories, settings, refreshBootstrap, showToast } = useApp();
  const [draft, setDraft] = useState<SiteSettings | null>(settings);
  const [catDrafts, setCatDrafts] = useState<Category[]>(categories);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) setDraft(JSON.parse(JSON.stringify(settings)));
  }, [settings]);

  useEffect(() => {
    setCatDrafts(JSON.parse(JSON.stringify(categories)));
  }, [categories]);

  if (!draft) return null;

  const saveAllSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ settings: draft }),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      await refreshBootstrap();
      showToast(lang === 'ar' ? 'تم حفظ إعدادات المحتوى بنجاح' : 'Store content & settings saved');
    } catch {
      showToast(lang === 'ar' ? 'حدث خطأ أثناء الحفظ' : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (cat: Category) => {
    try {
      const res = await fetch(`/api/admin/categories/${encodeURIComponent(cat.slug)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(cat),
      });
      if (!res.ok) throw new Error('Failed');
      await refreshBootstrap();
      showToast(lang === 'ar' ? 'تم تحديث القسم بنجاح' : 'Category updated');
    } catch {
      showToast(lang === 'ar' ? 'فشل تحديث القسم' : 'Failed to update category');
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={saveAllSettings} className="space-y-8">
        {/* Hero Banner */}
        <section className="bg-white border border-[#171511]/10 p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171511] pb-2 border-b border-[#171511]/10">
            {lang === 'ar' ? 'الواجهة الرئيسية (Hero Banner)' : 'Homepage Hero Banner'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">العنوان الرئيسي (عربي)</label>
              <input
                type="text"
                dir="rtl"
                value={draft.hero.headline_ar}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, headline_ar: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hero Headline (English)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.hero.headline_en}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, headline_en: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">النص المساند (عربي)</label>
              <input
                type="text"
                dir="rtl"
                value={draft.hero.subtitle_ar}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, subtitle_ar: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Supporting Text (English)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.hero.subtitle_en}
                onChange={(e) =>
                  setDraft({ ...draft, hero: { ...draft.hero, subtitle_en: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Hero Image URL</label>
            <input
              type="text"
              dir="ltr"
              value={draft.hero.image_url}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, image_url: e.target.value } })
              }
              className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
            />
          </div>
        </section>

        {/* Brand Story */}
        <section className="bg-white border border-[#171511]/10 p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171511] pb-2 border-b border-[#171511]/10">
            {lang === 'ar' ? 'قصة العلامة التجارية (من نحن)' : 'Brand Story (About Us)'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              dir="rtl"
              value={draft.brandStory.headline_ar}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  brandStory: { ...draft.brandStory, headline_ar: e.target.value },
                })
              }
              placeholder="عنوان القصة (عربي)"
              className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
            />
            <input
              type="text"
              dir="ltr"
              value={draft.brandStory.headline_en}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  brandStory: { ...draft.brandStory, headline_en: e.target.value },
                })
              }
              placeholder="Story Headline (EN)"
              className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
            />
            <textarea
              rows={3}
              dir="rtl"
              value={draft.brandStory.body_ar}
              onChange={(e) =>
                setDraft({ ...draft, brandStory: { ...draft.brandStory, body_ar: e.target.value } })
              }
              placeholder="نص قصة العلامة (عربي)"
              className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
            />
            <textarea
              rows={3}
              dir="ltr"
              value={draft.brandStory.body_en}
              onChange={(e) =>
                setDraft({ ...draft, brandStory: { ...draft.brandStory, body_en: e.target.value } })
              }
              placeholder="Brand Story Body (EN)"
              className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
            />
          </div>
        </section>

        {/* Contact, Hours, Delivery & Official Social Links */}
        <section className="bg-white border border-[#171511]/10 p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171511] pb-2 border-b border-[#171511]/10">
            {lang === 'ar'
              ? 'معلومات التواصل، ساعات العمل، التوصيل والحسابات الرسمية'
              : 'Store Contact, Working Hours, Delivery & Verified Socials'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">العنوان التفصيلي (عربي)</label>
              <input
                type="text"
                dir="rtl"
                value={draft.contact.address_ar}
                onChange={(e) =>
                  setDraft({ ...draft, contact: { ...draft.contact, address_ar: e.target.value } })
                }
                placeholder="مثال: عمّان، الأردن — ..."
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Street Address (English)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.contact.address_en}
                onChange={(e) =>
                  setDraft({ ...draft, contact: { ...draft.contact, address_en: e.target.value } })
                }
                placeholder="Verified address in Jordan"
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">ساعات العمل (عربي)</label>
              <input
                type="text"
                dir="rtl"
                value={draft.contact.hours_ar}
                onChange={(e) =>
                  setDraft({ ...draft, contact: { ...draft.contact, hours_ar: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Business Hours (English)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.contact.hours_en}
                onChange={(e) =>
                  setDraft({ ...draft, contact: { ...draft.contact, hours_en: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'ar' ? 'رسوم التوصيل (د.أ)' : 'Delivery Fee (JOD)'}
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={draft.contact.delivery_fee_jod}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...draft.contact, delivery_fee_jod: Number(e.target.value) || 0 },
                  })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'ar' ? 'حد التوصيل المجاني (د.أ - اختياري)' : 'Free Delivery Threshold (JOD)'}
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={draft.contact.free_delivery_threshold_jod ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: {
                      ...draft.contact,
                      free_delivery_threshold_jod: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Official Instagram URL (leave blank if unverified)
              </label>
              <input
                type="url"
                dir="ltr"
                value={draft.contact.instagram_url}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...draft.contact, instagram_url: e.target.value },
                  })
                }
                placeholder="https://instagram.com/..."
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Official YouTube URL (leave blank if unverified)
              </label>
              <input
                type="url"
                dir="ltr"
                value={draft.contact.youtube_url}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...draft.contact, youtube_url: e.target.value },
                  })
                }
                placeholder="https://youtube.com/..."
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          {/* Payment Configuration (COD Toggle) */}
          <div className="pt-4 border-t border-[#171511]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#171511] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.contact.cod_enabled !== false}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    contact: { ...draft.contact, cod_enabled: e.target.checked },
                  })
                }
                className="accent-[#171511] w-4 h-4"
              />
              <span>
                {lang === 'ar'
                  ? 'تفعيل الدفع نقدًا عند الاستلام في صفحة إتمام الطلب'
                  : 'Enable Cash on Delivery (COD) at Website Checkout'}
              </span>
            </label>
            <span className="text-xs text-[#33302B]/70">
              {lang === 'ar'
                ? 'الدفع الإلكتروني بالبطاقة غير مربوط بمزود دفع حاليًا'
                : 'Online card gateway: Not configured'}
            </span>
          </div>
        </section>

        {/* Policies */}
        <section className="bg-white border border-[#171511]/10 p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171511] pb-2 border-b border-[#171511]/10">
            {lang === 'ar' ? 'السياسات (الشحن، الاسترجاع، الخصوصية)' : 'Store Policies'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">سياسة الشحن والتوصيل (عربي)</label>
              <textarea
                rows={3}
                dir="rtl"
                value={draft.policies.shipping_ar}
                onChange={(e) =>
                  setDraft({ ...draft, policies: { ...draft.policies, shipping_ar: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Shipping Policy (English)</label>
              <textarea
                rows={3}
                dir="ltr"
                value={draft.policies.shipping_en}
                onChange={(e) =>
                  setDraft({ ...draft, policies: { ...draft.policies, shipping_en: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">سياسة الاستبدال والاسترجاع (عربي)</label>
              <textarea
                rows={3}
                dir="rtl"
                value={draft.policies.returns_ar}
                onChange={(e) =>
                  setDraft({ ...draft, policies: { ...draft.policies, returns_ar: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Return &amp; Exchange Policy (English)</label>
              <textarea
                rows={3}
                dir="ltr"
                value={draft.policies.returns_en}
                onChange={(e) =>
                  setDraft({ ...draft, policies: { ...draft.policies, returns_en: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">سياسة الخصوصية (عربي)</label>
              <textarea
                rows={3}
                dir="rtl"
                value={draft.policies.privacy_ar}
                onChange={(e) =>
                  setDraft({ ...draft, policies: { ...draft.policies, privacy_ar: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Privacy Policy (English)</label>
              <textarea
                rows={3}
                dir="ltr"
                value={draft.policies.privacy_en}
                onChange={(e) =>
                  setDraft({ ...draft, policies: { ...draft.policies, privacy_en: e.target.value } })
                }
                className="w-full bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-semibold hover:bg-[#704C35] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4 text-[#C6A15B]" />
            <span>
              {saving
                ? lang === 'ar'
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                ? 'حفظ جميع التغييرات'
                : 'Save All Settings'}
            </span>
          </button>
        </div>
      </form>

      {/* Category Images & Descriptions */}
      <section className="bg-white border border-[#171511]/10 p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#171511] pb-2 border-b border-[#171511]/10">
          {lang === 'ar' ? 'إدارة صور ووصف الأقسام' : 'Manage Category Images & Descriptions'}
        </h3>
        <div className="space-y-4">
          {catDrafts.map((cat, idx) => (
            <div
              key={cat.slug}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-[#FAF7F2] border border-[#171511]/10 items-end"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium mb-1">
                  {lang === 'ar' ? 'الاسم (عربي)' : 'Name (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={cat.name_ar}
                  onChange={(e) =>
                    setCatDrafts((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, name_ar: e.target.value } : c))
                    )
                  }
                  className="w-full bg-white border border-[#171511]/20 px-2.5 py-2 text-xs outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium mb-1">Name (EN)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={cat.name_en}
                  onChange={(e) =>
                    setCatDrafts((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, name_en: e.target.value } : c))
                    )
                  }
                  className="w-full bg-white border border-[#171511]/20 px-2.5 py-2 text-xs outline-none"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[11px] font-medium mb-1">Image URL</label>
                <input
                  type="text"
                  dir="ltr"
                  value={cat.image_url}
                  onChange={(e) =>
                    setCatDrafts((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, image_url: e.target.value } : c))
                    )
                  }
                  className="w-full bg-white border border-[#171511]/20 px-2.5 py-2 text-xs outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={() => saveCategory(cat)}
                  className="w-full py-2 bg-[#171511] text-[#F5F0E7] text-xs font-medium hover:bg-[#704C35] cursor-pointer"
                >
                  {lang === 'ar' ? 'حفظ' : 'Save'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
