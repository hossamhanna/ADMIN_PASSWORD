import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import type {
  CartItem,
  Category,
  Language,
  Product,
  ReviewRecord,
  SiteSettings,
} from '../types/store';

interface AppContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  t: (typeof TRANSLATIONS)['ar'] | (typeof TRANSLATIONS)['en'];
  isRtl: boolean;
  pathname: string;
  searchQueryString: string;
  navigate: (to: string) => void;
  categories: Category[];
  settings: SiteSettings | null;
  approvedReviews: ReviewRecord[];
  activeDemoDiscounts: {
    code: string;
    description_ar: string;
    description_en: string;
    type: 'percent' | 'fixed';
    value: number;
    min_order_jod: number;
  }[];
  bootstrapLoading: boolean;
  refreshBootstrap: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  deliveryFee: number;
  cartTotal: number;
  addToCart: (item: CartItem, openDrawer?: boolean) => void;
  updateCartQuantity: (productId: number, size: string, quantity: number) => void;
  removeFromCart: (productId: number, size: string) => void;
  clearCart: () => void;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  favorites: number[];
  toggleFavorite: (productId: number) => void;
  isFavorite: (productId: number) => boolean;
  recentlyViewed: string[];
  recordViewed: (slug: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  toast: string | null;
  showToast: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEYS = {
  lang: 'almandali_lang',
  cart: 'almandali_cart_v1',
  favorites: 'almandali_favorites_v1',
  recent: 'almandali_recent_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.lang, 'ar');
    return saved === 'en' ? 'en' : 'ar';
  });

  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [searchQueryString, setSearchQueryString] = useState<string>(() => window.location.search || '');

  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [approvedReviews, setApprovedReviews] = useState<ReviewRecord[]>([]);
  const [activeDemoDiscounts, setActiveDemoDiscounts] = useState<
    {
      code: string;
      description_ar: string;
      description_en: string;
      type: 'percent' | 'fixed';
      value: number;
      min_order_jod: number;
    }[]
  >([]);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(STORAGE_KEYS.cart, []));
  const [favorites, setFavorites] = useState<number[]>(() =>
    readStorage<number[]>(STORAGE_KEYS.favorites, [])
  );
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.recent, [])
  );

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Sync HTML dir & lang attributes for true RTL/LTR
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem(STORAGE_KEYS.lang, JSON.stringify(lang));
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed]);

  // History API SPA navigation listener
  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
      setSearchQueryString(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setPathname(url.pathname);
    setSearchQueryString(url.search);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load store data');
      const data = await res.json();
      setCategories(data.categories || []);
      setSettings(data.settings || null);
      setApprovedReviews(data.approvedReviews || []);
      setActiveDemoDiscounts(data.activeDemoDiscounts || []);
    } catch (err) {
      console.error('Bootstrap error:', err);
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const setLang = useCallback((next: Language) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar')), []);

  const addToCart = useCallback(
    (item: CartItem, openDrawer = true) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (existing) => existing.productId === item.productId && existing.size === item.size
        );
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(item.maxStock || 99, updated[idx].quantity + item.quantity);
          updated[idx] = { ...updated[idx], quantity: nextQty, price_jod: item.price_jod };
          return updated;
        }
        return [...prev, item];
      });
      if (openDrawer) setCartDrawerOpen(true);
      showToast(TRANSLATIONS[lang].product.addedToCart);
    },
    [lang, showToast]
  );

  const updateCartQuantity = useCallback((productId: number, size: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => !(item.productId === productId && item.size === size));
      }
      return prev.map((item) => {
        if (item.productId === productId && item.size === size) {
          const capped = Math.min(item.maxStock || 99, quantity);
          return { ...item, quantity: capped };
        }
        return item;
      });
    });
  }, []);

  const removeFromCart = useCallback((productId: number, size: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.size === size)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleFavorite = useCallback((productId: number) => {
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
  }, []);

  const isFavorite = useCallback((productId: number) => favorites.includes(productId), [favorites]);

  const recordViewed = useCallback((slug: string) => {
    setRecentlyViewed((prev) => [slug, ...prev.filter((s) => s !== slug)].slice(0, 6));
  }, []);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => Number(cart.reduce((acc, item) => acc + item.price_jod * item.quantity, 0).toFixed(2)),
    [cart]
  );
  const deliveryFee = useMemo(() => {
    if (cart.length === 0 || !settings) return 0;
    const fee = Number(settings.contact.delivery_fee_jod || 0);
    const threshold = settings.contact.free_delivery_threshold_jod;
    if (threshold !== null && threshold > 0 && cartSubtotal >= threshold) return 0;
    return fee;
  }, [cart.length, cartSubtotal, settings]);

  const cartTotal = useMemo(() => Number((cartSubtotal + deliveryFee).toFixed(2)), [cartSubtotal, deliveryFee]);

  const value: AppContextValue = {
    lang,
    setLang,
    toggleLang,
    t: TRANSLATIONS[lang],
    isRtl: lang === 'ar',
    pathname,
    searchQueryString,
    navigate,
    categories,
    settings,
    approvedReviews,
    activeDemoDiscounts,
    bootstrapLoading,
    refreshBootstrap,
    cart,
    cartCount,
    cartSubtotal,
    deliveryFee,
    cartTotal,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    cartDrawerOpen,
    setCartDrawerOpen,
    favorites,
    toggleFavorite,
    isFavorite,
    recentlyViewed,
    recordViewed,
    searchOpen,
    setSearchOpen,
    quickViewProduct,
    setQuickViewProduct,
    toast,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
