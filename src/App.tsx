import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CartDrawer } from './components/CartDrawer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { QuickViewModal } from './components/QuickViewModal';
import { SearchOverlay } from './components/SearchOverlay';
import { AppProvider, useApp } from './context/AppContext';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { PolicyPage } from './pages/PolicyPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

const AppRoutes: React.FC = () => {
  const { pathname, toast, lang, navigate } = useApp();
  const [demoBannerVisible, setDemoBannerVisible] = useState(true);

  const normalized = pathname.replace(/\/+$/, '') || '/';
  const isAdminRoute = normalized === '/admin';

  let page: React.ReactNode;
  if (normalized === '/') {
    page = <HomePage />;
  } else if (normalized === '/shop' || normalized === '/products') {
    page = <CatalogPage />;
  } else if (normalized.startsWith('/category/')) {
    const slug = decodeURIComponent(normalized.slice('/category/'.length));
    page = <CatalogPage categorySlug={slug} />;
  } else if (normalized.startsWith('/product/')) {
    const slug = decodeURIComponent(normalized.slice('/product/'.length));
    page = <ProductDetailPage slug={slug} />;
  } else if (normalized === '/about') {
    page = <AboutPage />;
  } else if (normalized === '/contact') {
    page = <ContactPage />;
  } else if (normalized === '/cart') {
    page = <CartPage />;
  } else if (normalized === '/favorites') {
    page = <FavoritesPage />;
  } else if (normalized === '/checkout') {
    page = <CheckoutPage />;
  } else if (normalized === '/track-order') {
    page = <TrackOrderPage />;
  } else if (normalized === '/privacy-policy') {
    page = <PolicyPage type="privacy" />;
  } else if (normalized === '/shipping-policy') {
    page = <PolicyPage type="shipping" />;
  } else if (normalized === '/return-policy') {
    page = <PolicyPage type="returns" />;
  } else if (isAdminRoute) {
    page = <AdminPage />;
  } else {
    page = (
      <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 text-center space-y-5 bg-[#F5F0E7]">
        <p className="text-xs tracking-[0.25em] text-[#704C35]">404</p>
        <h1 className="text-3xl font-semibold text-[#171511]">
          {lang === 'ar' ? 'الصفحة غير موجودة' : 'Page Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-6 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] cursor-pointer"
        >
          {lang === 'ar' ? 'العودة إلى الرئيسية' : 'Return Home'}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E7] text-[#171511]">
      {!isAdminRoute && demoBannerVisible && (
        <div className="bg-[#171511] text-[#F5F0E7] text-[11px] py-1.5 px-4 border-b border-[#C6A15B]/25">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3">
            <p className="truncate">
              <span className="text-[#C6A15B] font-semibold">
                {lang === 'ar' ? 'نسخة عرض تجريبي:' : 'Demo Preview:'}
              </span>{' '}
              {lang === 'ar'
                ? 'مشروع المندلي للعطور والبخور للمعاينة والاعتماد — المنتجات والطلبات التجريبية قابلة للتعديل من لوحة الإدارة.'
                : 'ALMANDALI PERFUME & INCENSE owner preview — sample products and demo orders can be managed in Admin.'}
            </p>
            <button
              type="button"
              onClick={() => setDemoBannerVisible(false)}
              aria-label="Dismiss demo notice"
              className="text-[#F5F0E7]/60 hover:text-[#C6A15B] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {!isAdminRoute && <Header />}
      <main className="flex-1">{page}</main>
      {!isAdminRoute && <Footer />}

      {!isAdminRoute && (
        <>
          <CartDrawer />
          <SearchOverlay />
          <QuickViewModal />
          <FloatingWhatsApp />
        </>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 start-1/2 -translate-x-1/2 z-50 bg-[#171511] text-[#F5F0E7] border border-[#C6A15B]/50 px-6 py-3 text-xs font-medium shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}
