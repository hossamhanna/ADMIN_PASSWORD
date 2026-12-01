import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Header: React.FC = () => {
  const {
    lang,
    toggleLang,
    t,
    isRtl,
    pathname,
    navigate,
    cartCount,
    favorites,
    setCartDrawerOpen,
    setSearchOpen,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: t.nav.home, href: '/' },
    { label: t.nav.shop, href: '/shop' },
    { label: t.nav.mens, href: '/category/mens-perfumes' },
    { label: t.nav.womens, href: '/category/womens-perfumes' },
    { label: t.nav.oriental, href: '/category/oriental-perfumes' },
    { label: t.nav.oud, href: '/category/oud-bakhoor' },
    { label: t.nav.gifts, href: '/category/gift-sets' },
    { label: t.nav.trackOrder, href: '/track-order' },
    { label: t.nav.about, href: '/about' },
    { label: t.nav.contact, href: '/contact' },
  ];

  const handleLink = (e: React.MouseEvent, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    navigate(href);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#171511]/10">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Brand Zone + Mobile Drawer Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={lang === 'ar' ? 'فتح القائمة' : 'Open menu'}
              className="xl:hidden w-10 h-10 flex items-center justify-center text-[#171511] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" strokeWidth={1.6} />
            </button>

            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="flex flex-col leading-none shrink-0 whitespace-nowrap group"
            >
              <span className="wordmark-en text-lg sm:text-xl font-semibold tracking-[0.22em] text-[#171511] group-hover:text-[#704C35] transition-colors">
                ALMANDALI
              </span>
              <span className="text-[9px] tracking-[0.28em] text-[#704C35] mt-1">
                PERFUME &amp; INCENSE
              </span>
            </a>
          </div>

          {/* Desktop Primary Navigation — single-line typography */}
          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-5 text-[13px] font-medium text-[#33302B]"
          >
            {navLinks.map((item) => {
              const active = pathname === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleLink(e, item.href)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#171511] font-semibold' : 'text-[#33302B] hover:text-[#171511]'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C6A15B] transition-transform duration-200 ${
                      active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Action Cluster */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t.nav.search}
              className="w-10 h-10 flex items-center justify-center text-[#171511] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <a
              href="/favorites"
              onClick={(e) => handleLink(e, '/favorites')}
              aria-label={t.nav.favorites}
              className="relative w-10 h-10 flex items-center justify-center text-[#171511] hover:text-[#C6A15B] transition-colors"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {favorites.length > 0 && (
                <span className="absolute top-1.5 end-1 text-[10px] font-semibold tabular-nums text-[#704C35]">
                  {favorites.length}
                </span>
              )}
            </a>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={t.nav.cart}
              className="relative w-10 h-10 flex items-center justify-center text-[#171511] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-[#171511] text-[#F5F0E7] text-[10px] font-semibold tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            <span className="hidden sm:block w-px h-4 bg-[#171511]/15 mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.nav.languageSwitchLabel}
              className="px-2.5 h-9 text-xs font-medium tracking-wide text-[#171511] border border-[#171511]/20 hover:border-[#C6A15B] hover:text-[#704C35] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.languageSwitch}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div
            className="fixed inset-0 bg-[#171511]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className={`fixed top-0 bottom-0 ${
              isRtl ? 'right-0' : 'left-0'
            } w-[84vw] max-w-[340px] bg-[#FAF7F2] text-[#171511] flex flex-col justify-between shadow-2xl border-e border-[#171511]/10`}
          >
            <div>
              <div className="flex items-center justify-between px-6 py-5 border-b border-[#171511]/10">
                <div className="flex flex-col leading-none">
                  <span className="wordmark-en text-lg font-semibold tracking-[0.22em]">
                    ALMANDALI
                  </span>
                  <span className="text-[9px] tracking-[0.26em] text-[#704C35] mt-1">
                    PERFUME &amp; INCENSE
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-10 h-10 flex items-center justify-center text-[#171511] hover:text-[#C6A15B] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.6} />
                </button>
              </div>

              <nav className="px-6 py-6 flex flex-col divide-y divide-[#171511]/8">
                {navLinks.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={(e) => handleLink(e, item.href)}
                      className={`py-3.5 text-base flex items-center justify-between transition-colors ${
                        active ? 'text-[#704C35] font-semibold' : 'text-[#171511] hover:text-[#704C35]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <span className="w-4 h-[1.5px] bg-[#C6A15B]" />}
                    </a>
                  );
                })}
                <a
                  href="/category/body-hair-mists"
                  onClick={(e) => handleLink(e, '/category/body-hair-mists')}
                  className="py-3.5 text-base text-[#171511] hover:text-[#704C35]"
                >
                  {lang === 'ar' ? 'معطرات الجسم والشعر' : 'Body & Hair Mists'}
                </a>
              </nav>
            </div>

            <div className="p-6 border-t border-[#171511]/10 bg-[#F5F0E7] space-y-3">
              <div className="flex items-center justify-between text-sm">
                <a
                  href="/cart"
                  onClick={(e) => handleLink(e, '/cart')}
                  className="text-[#171511] hover:text-[#704C35] font-medium"
                >
                  {t.nav.cart} ({cartCount})
                </a>
                <a
                  href="/admin"
                  onClick={(e) => handleLink(e, '/admin')}
                  className="text-xs text-[#33302B]/70 hover:text-[#171511]"
                >
                  {t.nav.admin}
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  toggleLang();
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2.5 text-xs font-medium tracking-wide border border-[#171511]/25 text-[#171511] hover:border-[#C6A15B] transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'Switch to English' : 'التبديل إلى اللغة العربية'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
