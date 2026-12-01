import React from 'react';
import { ExternalLink, MapPin, MessageCircle, Phone, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Footer: React.FC = () => {
  const { lang, t, categories, settings, navigate } = useApp();

  const handleNav = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    navigate(to);
  };

  const contact = settings?.contact;
  const whatsappUrl = contact?.whatsapp_url || 'https://wa.me/962780093693';
  const mapsUrl = contact?.maps_url || 'https://maps.app.goo.gl/5hE8aiZRMnL6Uj1q9';
  const phone = contact?.phone || '+962780093693';

  return (
    <footer className="bg-[#171511] text-[#F5F0E7] border-t border-[#C6A15B]/20">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-5">
            <a href="/" onClick={(e) => handleNav(e, '/')} className="inline-flex flex-col leading-none">
              <span className="wordmark-en text-2xl font-semibold tracking-[0.24em] text-[#F5F0E7]">
                ALMANDALI
              </span>
              <span className="text-[10px] tracking-[0.3em] text-[#C6A15B] mt-1.5">
                PERFUME &amp; INCENSE
              </span>
            </a>

            <p className="text-sm text-[#F5F0E7]/75 leading-relaxed max-w-sm">
              {t.footer.shortDesc}
            </p>

            {/* Verified Social Links (rendered only when configured by Admin) */}
            {(contact?.instagram_url || contact?.youtube_url) && (
              <div className="flex items-center gap-4 pt-2 text-xs text-[#C6A15B]">
                {contact.instagram_url && (
                  <a
                    href={contact.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#F5F0E7] transition-colors"
                  >
                    <span>Instagram</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {contact.youtube_url && (
                  <a
                    href={contact.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#F5F0E7] transition-colors"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-sm font-semibold text-[#C6A15B] tracking-wide">
              {t.footer.navigation}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F5F0E7]/75">
              <li>
                <a href="/" onClick={(e) => handleNav(e, '/')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.home}
                </a>
              </li>
              <li>
                <a href="/shop" onClick={(e) => handleNav(e, '/shop')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.shop}
                </a>
              </li>
              <li>
                <a href="/about" onClick={(e) => handleNav(e, '/about')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.about}
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => handleNav(e, '/contact')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.contact}
                </a>
              </li>
              <li>
                <a href="/favorites" onClick={(e) => handleNav(e, '/favorites')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.favorites}
                </a>
              </li>
              <li>
                <a href="/cart" onClick={(e) => handleNav(e, '/cart')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.cart}
                </a>
              </li>
              <li>
                <a href="/track-order" onClick={(e) => handleNav(e, '/track-order')} className="hover:text-[#C6A15B] transition-colors">
                  {t.nav.trackOrder}
                </a>
              </li>
            </ul>
          </div>

          {/* Product Categories */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-sm font-semibold text-[#C6A15B] tracking-wide">
              {t.footer.categories}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F5F0E7]/75">
              {categories.map((cat) => (
                <li key={cat.slug}>
                  <a
                    href={`/category/${cat.slug}`}
                    onClick={(e) => handleNav(e, `/category/${cat.slug}`)}
                    className="hover:text-[#C6A15B] transition-colors"
                  >
                    {lang === 'ar' ? cat.name_ar : cat.name_en}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Policies */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-sm font-semibold text-[#C6A15B] tracking-wide">
              {t.footer.contact}
            </h3>
            <div className="space-y-3 text-sm text-[#F5F0E7]/80">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C6A15B] shrink-0 mt-1" />
                <div>
                  <p>{lang === 'ar' ? contact?.country_ar || 'المملكة الأردنية الهاشمية' : contact?.country_en || 'Jordan'}</p>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[#C6A15B] hover:underline inline-flex items-center gap-1 mt-0.5"
                  >
                    <span>{t.sections.openMaps}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#C6A15B] shrink-0" />
                <a href={`tel:${phone}`} dir="ltr" className="hover:text-[#C6A15B] tabular-nums">
                  {phone}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-[#C6A15B] shrink-0" />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#C6A15B] transition-colors"
                >
                  {t.sections.chatWhatsapp}
                </a>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F5F0E7]/10 space-y-2 text-xs text-[#F5F0E7]/65">
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                <a href="/privacy-policy" onClick={(e) => handleNav(e, '/privacy-policy')} className="hover:text-[#C6A15B]">
                  {t.policies.privacy}
                </a>
                <a href="/shipping-policy" onClick={(e) => handleNav(e, '/shipping-policy')} className="hover:text-[#C6A15B]">
                  {t.policies.shipping}
                </a>
                <a href="/return-policy" onClick={(e) => handleNav(e, '/return-policy')} className="hover:text-[#C6A15B]">
                  {t.policies.returns}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-14 pt-6 border-t border-[#F5F0E7]/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F5F0E7]/55">
          <p>
            &copy; {new Date().getFullYear()} {t.footer.rights}
          </p>
          <a
            href="/admin"
            onClick={(e) => handleNav(e, '/admin')}
            className="inline-flex items-center gap-1.5 text-[#F5F0E7]/55 hover:text-[#C6A15B] transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{t.nav.admin}</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
