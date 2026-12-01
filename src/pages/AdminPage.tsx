import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Globe,
  Lock,
  LogOut,
  Mail,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { LuxuryImage } from '../components/LuxuryImage';
import { useApp } from '../context/AppContext';
import { getOrderStatusLabel } from '../i18n/translations';
import type {
  AdminRole,
  AdminStats,
  AdminUserRecord,
  ContactMessageRecord,
  CustomerSummaryRecord,
  DiscountRecord,
  OrderRecord,
  OrderStatus,
  Product,
  ReviewRecord,
  SubscriberRecord,
} from '../types/store';
import { formatDate, formatJOD, usePageSEO } from '../utils/format';
import { ContentSettingsTab } from './admin/ContentSettingsTab';
import { OrderDetailModal } from './admin/OrderDetailModal';
import { ProductFormModal } from './admin/ProductFormModal';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'customers'
  | 'discounts'
  | 'content'
  | 'reviews'
  | 'messages'
  | 'users';

interface AuthenticatedAdmin {
  id: number;
  username: string;
  display_name: string;
  role: AdminRole;
}

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'NEW',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

function getStatusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case 'NEW':
      return 'bg-[#C6A15B]/20 text-[#704C35] border-[#C6A15B]/60';
    case 'CONFIRMED':
      return 'bg-[#171511]/10 text-[#171511] border-[#171511]/25';
    case 'PROCESSING':
      return 'bg-[#704C35]/15 text-[#704C35] border-[#704C35]/35';
    case 'SHIPPED':
      return 'bg-[#171511] text-[#C6A15B] border-[#171511]';
    case 'DELIVERED':
      return 'bg-emerald-950/10 text-emerald-900 border-emerald-800/30';
    case 'CANCELLED':
      return 'bg-red-950/10 text-red-900 border-red-900/25';
    default:
      return 'bg-[#FAF7F2] text-[#33302B] border-[#171511]/20';
  }
}

export const AdminPage: React.FC = () => {
  const { lang, toggleLang, isRtl, t, categories, refreshBootstrap, showToast, navigate } = useApp();

  // Bearer token held strictly in React memory (never persisted to localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AuthenticatedAdmin | null>(null);
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [authSource, setAuthSource] = useState<'env' | 'database' | 'unclaimed'>('database');

  // Login / First-run setup form
  const [username, setUsername] = useState('admin');
  const [displayName, setDisplayName] = useState('مدير متجر المندلي');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard shell & tab state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Core data
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [customers, setCustomers] = useState<CustomerSummaryRecord[]>([]);
  const [discounts, setDiscounts] = useState<DiscountRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);

  // Filters & modals
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [orderSort, setOrderSort] = useState('newest');
  const [customerSearch, setCustomerSearch] = useState('');

  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // New discount form
  const [newCode, setNewCode] = useState('');
  const [newDiscountType, setNewDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [newDiscountVal, setNewDiscountVal] = useState('10');
  const [newDiscountMin, setNewDiscountMin] = useState('20');
  const [newDiscountDescAr, setNewDiscountDescAr] = useState('');
  const [newDiscountDescEn, setNewDiscountDescEn] = useState('');

  // New admin user form (super_admin)
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserDisplay, setNewUserDisplay] = useState('');
  const [newUserRole, setNewUserRole] = useState<AdminRole>('staff');
  const [newUserPassword, setNewUserPassword] = useState('');

  // Add verified review inline form
  const [newRevName, setNewRevName] = useState('');
  const [newRevRating, setNewRevRating] = useState(5);
  const [newRevAr, setNewRevAr] = useState('');
  const [newRevEn, setNewRevEn] = useState('');

  usePageSEO({
    title: `${t.admin.title} | ALMANDALI`,
    description: t.admin.subtitle,
  });

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((d) => {
        setAuthConfigured(Boolean(d.configured));
        setAuthSource(d.source || 'unclaimed');
      })
      .catch(() => {})
      .finally(() => setAuthStatusLoading(false));
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token || ''}`,
    }),
    [token]
  );

  const loadOrders = useCallback(async () => {
    if (!token) return;
    const params = new URLSearchParams({
      search: orderSearch,
      status: orderStatusFilter,
      dateFrom: orderDateFrom,
      dateTo: orderDateTo,
      sort: orderSort,
      page: String(ordersPage),
      limit: '10',
    });
    const res = await fetch(`/api/admin/orders?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      setToken(null);
      return;
    }
    const data = await res.json();
    setOrders(data.orders || []);
    setOrdersTotal(Number(data.total || 0));
    setOrdersTotalPages(Number(data.totalPages || 1));
  }, [token, orderSearch, orderStatusFilter, orderDateFrom, orderDateTo, orderSort, ordersPage]);

  const loadCustomers = useCallback(async () => {
    if (!token) return;
    const res = await fetch(
      `/api/admin/customers?search=${encodeURIComponent(customerSearch)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
    }
  }, [token, customerSearch]);

  const loadDashboardData = useCallback(async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const requests: Promise<Response>[] = [
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/products', { headers }),
        fetch('/api/admin/discounts', { headers }),
        fetch('/api/admin/reviews', { headers }),
        fetch('/api/admin/messages', { headers }),
        fetch('/api/admin/subscribers', { headers }),
      ];

      if (adminUser?.role === 'super_admin') {
        requests.push(fetch('/api/admin/users', { headers }));
      }

      const responses = await Promise.all(requests);
      if (responses[0].status === 401) {
        setToken(null);
        return;
      }

      const parsed = await Promise.all(
        responses.map((r) => (r.ok ? r.json() : Promise.resolve(null)))
      );

      const sData = parsed[0] as AdminStats | null;
      const pData = (parsed[1] || {}) as { products?: Product[] };
      const dData = (parsed[2] || {}) as { discounts?: DiscountRecord[] };
      const rData = (parsed[3] || {}) as { reviews?: ReviewRecord[] };
      const mData = (parsed[4] || {}) as { messages?: ContactMessageRecord[] };
      const subData = (parsed[5] || {}) as { subscribers?: SubscriberRecord[] };
      const uData = (parsed[6] || {}) as { users?: AdminUserRecord[] };

      if (sData) setStats(sData);
      setProducts(pData.products || []);
      setDiscounts(dData.discounts || []);
      setReviews(rData.reviews || []);
      setMessages(mData.messages || []);
      setSubscribers(subData.subscribers || []);
      if (uData.users) setAdminUsers(uData.users);
    } catch {
      // ignore network glitches
    }
  }, [token, adminUser?.role]);

  useEffect(() => {
    if (token) {
      loadDashboardData();
      loadOrders();
      loadCustomers();
    }
  }, [token, loadDashboardData, loadOrders, loadCustomers]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!authConfigured) {
      if (username.trim().length < 3) {
        setAuthError(
          lang === 'ar' ? 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل.' : 'Username must be at least 3 characters.'
        );
        return;
      }
      if (password.length < 8) {
        setAuthError(
          lang === 'ar'
            ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
            : 'Password must be at least 8 characters.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setAuthError(
          lang === 'ar' ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.'
        );
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = authConfigured ? '/api/admin/auth/login' : '/api/admin/auth/setup';
      const body = authConfigured
        ? { username: username.trim(), password }
        : { username: username.trim(), display_name: displayName.trim(), password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      setToken(data.token);
      setAdminUser(data.user || { id: 1, username: 'admin', display_name: 'Admin', role: 'super_admin' });
      setAuthConfigured(true);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const canManageCatalog = adminUser?.role === 'super_admin' || adminUser?.role === 'manager';
  const isSuperAdmin = adminUser?.role === 'super_admin';

  const handleToggleProductActive = async (product: Product) => {
    if (!token || !canManageCatalog) return;
    const nextState = !product.is_active;
    const res = await fetch(`/api/admin/products/${product.id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ is_active: nextState }),
    });
    if (res.ok) {
      showToast(
        nextState
          ? lang === 'ar'
            ? 'تم تفعيل المنتج في المتجر'
            : 'Product enabled in storefront'
          : lang === 'ar'
          ? 'تم إخفاء المنتج من المتجر'
          : 'Product disabled from storefront'
      );
      loadDashboardData();
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!token || !canManageCatalog) return;
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      showToast(lang === 'ar' ? 'تم حذف المنتج' : 'Product deleted');
      loadDashboardData();
    }
  };

  const handleClearDemoProducts = async () => {
    if (!token || !isSuperAdmin) return;
    const res = await fetch('/api/admin/products/demo/clear', {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      showToast(lang === 'ar' ? 'تمت إزالة جميع منتجات العرض التجريبية' : 'All demo products cleared');
      loadDashboardData();
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !canManageCatalog) return;
    const res = await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        code: newCode.trim().toUpperCase(),
        type: newDiscountType,
        value: Number(newDiscountVal),
        min_order_jod: Number(newDiscountMin) || 0,
        description_ar: newDiscountDescAr.trim(),
        description_en: newDiscountDescEn.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not create discount');
      return;
    }
    setNewCode('');
    setNewDiscountDescAr('');
    setNewDiscountDescEn('');
    showToast(lang === 'ar' ? 'تم إنشاء كود الخصم بنجاح' : 'Discount code created');
    loadDashboardData();
    refreshBootstrap();
  };

  const handleToggleDiscount = async (d: DiscountRecord) => {
    if (!token || !canManageCatalog) return;
    await fetch(`/api/admin/discounts/${d.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ is_active: !d.is_active }),
    });
    loadDashboardData();
    refreshBootstrap();
  };

  const handleDeleteDiscount = async (id: number) => {
    if (!token || !canManageCatalog) return;
    await fetch(`/api/admin/discounts/${id}`, { method: 'DELETE', headers: authHeaders() });
    loadDashboardData();
    refreshBootstrap();
  };

  const handleCreateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isSuperAdmin) return;
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        username: newUserUsername.trim(),
        display_name: newUserDisplay.trim(),
        role: newUserRole,
        password: newUserPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not create user');
      return;
    }
    setNewUserUsername('');
    setNewUserDisplay('');
    setNewUserPassword('');
    showToast(lang === 'ar' ? 'تمت إضافة المستخدم بنجاح' : 'Admin user added');
    loadDashboardData();
  };

  const handleAddAdminReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || newRevName.trim().length < 2 || (!newRevAr.trim() && !newRevEn.trim())) return;
    const res = await fetch('/api/admin/reviews', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        customer_name: newRevName.trim(),
        rating: newRevRating,
        comment_ar: newRevAr.trim(),
        comment_en: newRevEn.trim(),
        is_verified: true,
        status: 'approved',
      }),
    });
    if (res.ok) {
      setNewRevName('');
      setNewRevAr('');
      setNewRevEn('');
      setNewRevRating(5);
      loadDashboardData();
      refreshBootstrap();
      showToast(lang === 'ar' ? 'تمت إضافة التقييم الموثّق' : 'Verified review added');
    }
  };

  const handleUpdateReviewStatus = async (rev: ReviewRecord, status: 'approved' | 'rejected') => {
    if (!token) return;
    await fetch(`/api/admin/reviews/${rev.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ ...rev, status, is_verified: status === 'approved' }),
    });
    loadDashboardData();
    refreshBootstrap();
  };

  const handleDeleteReview = async (id: number) => {
    if (!token) return;
    await fetch(`/api/admin/reviews/${id}`, { method: 'DELETE', headers: authHeaders() });
    loadDashboardData();
    refreshBootstrap();
  };

  const handleMarkMessage = async (id: number, status: 'read' | 'resolved') => {
    if (!token) return;
    await fetch(`/api/admin/messages/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    loadDashboardData();
  };

  // =========================================================================
  // AUTH GATE (First-Run Admin Claim OR RBAC Sign In)
  // =========================================================================
  if (authStatusLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#171511] text-sm text-[#F5F0E7]">
        {lang === 'ar' ? 'جاري التحقق من حالة الأمان...' : 'Verifying security status...'}
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-[#171511] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#FAF7F2] border border-[#C6A15B]/40 p-8 sm:p-10 space-y-6 shadow-2xl">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 bg-[#171511] text-[#C6A15B] mx-auto flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <p className="wordmark-en text-xs tracking-[0.26em] text-[#704C35]">
              ALMANDALI ADMIN
            </p>
            <h1 className="text-2xl font-semibold text-[#171511]">
              {authConfigured ? t.admin.loginTitle : t.admin.claimTitle}
            </h1>
            <p className="text-xs text-[#33302B]/80 leading-relaxed">
              {authConfigured ? t.admin.loginDesc : t.admin.claimDesc}
            </p>
            {authSource === 'env' && (
              <p className="text-[11px] text-[#704C35]">
                {lang === 'ar'
                  ? 'مصدر المصادقة: متغير البيئة ADMIN_PASSWORD'
                  : 'Auth source: ADMIN_PASSWORD environment variable'}
              </p>
            )}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                {lang === 'ar' ? 'اسم المستخدم' : 'Username'}
              </label>
              <input
                type="text"
                required
                dir="ltr"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
              />
            </div>

            {!authConfigured && (
              <div>
                <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                  {lang === 'ar' ? 'الاسم الظاهر في سجل التغييرات' : 'Display Name (Audit Log)'}
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                {t.admin.passwordLabel}
              </label>
              <input
                type="password"
                required
                autoComplete={authConfigured ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
              />
            </div>

            {!authConfigured && (
              <div>
                <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                  {t.admin.confirmPasswordLabel}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-3 text-sm outline-none"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-[#704C35] bg-white border border-[#704C35]/40 p-3">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3.5 bg-[#171511] text-[#F5F0E7] text-sm font-semibold hover:bg-[#704C35] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {authConfigured ? t.admin.loginBtn : t.admin.claimBtn}
            </button>
          </form>

          <div className="pt-4 border-t border-[#171511]/10 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-[#704C35] hover:text-[#171511] inline-flex items-center gap-1 cursor-pointer"
            >
              {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</span>
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="text-[#33302B] hover:text-[#171511] cursor-pointer"
            >
              {t.nav.languageSwitch}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED ADMIN DASHBOARD (Dark Charcoal Sidebar + Light Content)
  // =========================================================================
  const filteredProducts = products.filter((p) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.toLowerCase();
    return (
      p.name_ar.toLowerCase().includes(q) ||
      p.name_en.toLowerCase().includes(q) ||
      p.category_slug.toLowerCase().includes(q)
    );
  });

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    hidden?: boolean;
  }[] = [
    { id: 'overview', label: t.admin.tabs.overview, icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'orders',
      label: t.admin.tabs.orders,
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: stats?.newOrders || undefined,
    },
    { id: 'products', label: t.admin.tabs.products, icon: <Package className="w-4 h-4" /> },
    { id: 'customers', label: t.admin.tabs.customers, icon: <Users className="w-4 h-4" /> },
    { id: 'discounts', label: t.admin.tabs.discounts, icon: <Tag className="w-4 h-4" /> },
    { id: 'content', label: t.admin.tabs.content, icon: <Settings className="w-4 h-4" /> },
    { id: 'reviews', label: t.admin.tabs.reviews, icon: <Star className="w-4 h-4" /> },
    {
      id: 'messages',
      label: t.admin.tabs.messages,
      icon: <Mail className="w-4 h-4" />,
      badge: stats?.unreadMessages || undefined,
    },
    {
      id: 'users',
      label: t.admin.tabs.users,
      icon: <Shield className="w-4 h-4" />,
      hidden: !isSuperAdmin,
    },
  ];

  const maxDailyRevenue = Math.max(1, ...(stats?.dailySeries || []).map((d) => d.revenue));
  const statusChartRows: { status: OrderStatus; count: number; color: string }[] = stats
    ? [
        { status: 'NEW', count: stats.newOrders, color: '#C6A15B' },
        { status: 'CONFIRMED', count: stats.confirmedOrders, color: '#171511' },
        { status: 'PROCESSING', count: stats.processingOrders, color: '#704C35' },
        { status: 'SHIPPED', count: stats.shippedOrders, color: '#52493F' },
        { status: 'DELIVERED', count: stats.deliveredOrders, color: '#2E5A44' },
        { status: 'CANCELLED', count: stats.cancelledOrders, color: '#9B3A3A' },
      ]
    : [];
  const maxStatusCount = Math.max(1, ...statusChartRows.map((r) => r.count));

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#171511] text-[#F5F0E7]">
      <div>
        {/* Brand Header */}
        <div className="px-6 py-6 border-b border-[#C6A15B]/20 flex items-center justify-between">
          <div>
            <p className="wordmark-en text-lg font-semibold tracking-[0.22em] text-white">
              ALMANDALI
            </p>
            <p className="text-[10px] tracking-[0.24em] text-[#C6A15B] mt-0.5">
              ADMINISTRATION
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1 text-[#F5F0E7]/70 hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Logged-in Admin Identity */}
        <div className="px-6 py-4 border-b border-[#F5F0E7]/10 bg-[#1E1B16]">
          <p className="text-xs font-semibold text-white truncate">
            {adminUser?.display_name || 'Administrator'}
          </p>
          <p className="text-[11px] text-[#C6A15B] mt-0.5 uppercase tracking-wider">
            {adminUser?.role?.replace('_', ' ')}
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="py-4 px-3 space-y-1">
          {navItems
            .filter((item) => !item.hidden)
            .map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C6A15B]/15 text-[#C6A15B] border-s-2 border-[#C6A15B]'
                      : 'text-[#F5F0E7]/75 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#C6A15B] text-[#171511] tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
        </nav>
      </div>

      {/* Sidebar Bottom Utilities */}
      <div className="p-4 border-t border-[#F5F0E7]/10 space-y-2">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full py-2.5 px-3 text-xs text-[#F5F0E7]/85 hover:text-[#C6A15B] border border-[#F5F0E7]/15 hover:border-[#C6A15B]/50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
          <span>{lang === 'ar' ? 'العودة إلى المتجر' : 'View Storefront'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="py-2 px-2 text-xs text-[#F5F0E7]/80 hover:text-white border border-[#F5F0E7]/15 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#C6A15B]" />
            <span>{t.nav.languageSwitch}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setToken(null);
              setAdminUser(null);
            }}
            className="py-2 px-2 text-xs text-[#F5F0E7]/80 hover:text-[#C6A15B] border border-[#F5F0E7]/15 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.admin.logout}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F0E7] text-[#171511] flex">
      {/* Desktop Dark Charcoal Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen overflow-y-auto border-e border-[#C6A15B]/20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#171511]/70 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside
            className={`fixed top-0 bottom-0 ${
              isRtl ? 'right-0' : 'left-0'
            } w-72 z-10 overflow-y-auto shadow-2xl`}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Light Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Context Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#171511]/10 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 flex items-center justify-center bg-[#171511] text-[#C6A15B] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-semibold text-[#171511]">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="hidden sm:inline-block px-2.5 py-1 bg-[#171511]/5 border border-[#C6A15B]/50 text-[#704C35] font-medium">
              {lang === 'ar' ? 'بيئة عرض تجريبي للمتجر' : 'Demo Preview Environment'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {/* ================= OVERVIEW TAB ================= */}
          {activeTab === 'overview' && stats && (
            <div className="space-y-8">
              {/* Primary 10 Live Database KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-[#171511] text-[#F5F0E7] p-5 col-span-2 md:col-span-2 border border-[#C6A15B]/40">
                  <p className="text-xs text-[#C6A15B]">{t.admin.stats.revenue}</p>
                  <p className="text-3xl font-semibold text-white tabular-nums mt-2">
                    {formatJOD(stats.recordedRevenueJod, lang)}
                  </p>
                  <p className="text-[11px] text-[#F5F0E7]/65 mt-1">
                    {lang === 'ar'
                      ? 'إجمالي الطلبات غير الملغاة المسجلة في قاعدة البيانات'
                      : 'Sum of non-cancelled orders in database'}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.totalOrders}</p>
                  <p className="text-2xl font-semibold text-[#171511] tabular-nums mt-2">
                    {stats.totalOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#C6A15B]/60 p-5">
                  <p className="text-xs text-[#704C35] font-medium">{t.admin.stats.newOrders}</p>
                  <p className="text-2xl font-semibold text-[#704C35] tabular-nums mt-2">
                    {stats.newOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.confirmedOrders}</p>
                  <p className="text-2xl font-semibold text-[#171511] tabular-nums mt-2">
                    {stats.confirmedOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.processingOrders}</p>
                  <p className="text-2xl font-semibold text-[#171511] tabular-nums mt-2">
                    {stats.processingOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.shippedOrders}</p>
                  <p className="text-2xl font-semibold text-[#171511] tabular-nums mt-2">
                    {stats.shippedOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.deliveredOrders}</p>
                  <p className="text-2xl font-semibold text-emerald-900 tabular-nums mt-2">
                    {stats.deliveredOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.cancelledOrders}</p>
                  <p className="text-2xl font-semibold text-red-900 tabular-nums mt-2">
                    {stats.cancelledOrders}
                  </p>
                </div>

                <div className="bg-white border border-[#171511]/10 p-5">
                  <p className="text-xs text-[#33302B]/70">{t.admin.stats.totalProducts}</p>
                  <p className="text-2xl font-semibold text-[#171511] tabular-nums mt-2">
                    {stats.totalProducts}
                  </p>
                  <p className="text-[11px] text-[#704C35] mt-1 tabular-nums">
                    {lang === 'ar'
                      ? `منخفض المخزون: ${stats.lowStockProducts.length}`
                      : `Low stock: ${stats.lowStockProducts.length}`}
                  </p>
                </div>
              </div>

              {/* Charts Row: 7-Day Revenue Trend + Order Status Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-white border border-[#171511]/10 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#171511]">
                      {lang === 'ar' ? 'الإيرادات والطلبات (آخر 7 أيام)' : '7-Day Revenue & Orders'}
                    </h2>
                    <span className="text-[11px] text-[#33302B]/65">JOD</span>
                  </div>

                  <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
                    {(stats.dailySeries || []).map((day) => {
                      const heightPct = Math.max(8, Math.round((day.revenue / maxDailyRevenue) * 100));
                      return (
                        <div
                          key={day.date}
                          className="flex flex-col items-center justify-end h-full gap-1.5"
                        >
                          <span className="text-[10px] text-[#704C35] font-semibold tabular-nums">
                            {day.orders > 0 ? day.revenue.toFixed(0) : '0'}
                          </span>
                          <div className="w-full max-w-[36px] bg-[#F5F0E7] h-28 flex items-end overflow-hidden">
                            <div
                              style={{ height: `${day.revenue > 0 ? heightPct : 4}%` }}
                              className={`w-full transition-all ${
                                day.revenue > 0 ? 'bg-[#171511] border-t-2 border-[#C6A15B]' : 'bg-[#171511]/10'
                              }`}
                            />
                          </div>
                          <span className="text-[10px] text-[#33302B]/70 tabular-nums" dir="ltr">
                            {day.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white border border-[#171511]/10 p-6 space-y-4">
                  <h2 className="text-sm font-semibold text-[#171511]">
                    {lang === 'ar' ? 'توزيع حالات الطلبات' : 'Order Status Breakdown'}
                  </h2>
                  <div className="space-y-3">
                    {statusChartRows.map((row) => {
                      const pct = Math.round((row.count / maxStatusCount) * 100);
                      return (
                        <div key={row.status} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#171511]">
                              {getOrderStatusLabel(row.status, lang)}
                            </span>
                            <span className="tabular-nums font-semibold text-[#33302B]">
                              {row.count}
                            </span>
                          </div>
                          <div className="h-2 bg-[#F5F0E7] overflow-hidden">
                            <div
                              style={{
                                width: `${row.count > 0 ? Math.max(6, pct) : 0}%`,
                                backgroundColor: row.color,
                              }}
                              className="h-full transition-all"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Demo Products Helper */}
              {stats.demoProducts > 0 && isSuperAdmin && (
                <div className="bg-[#FAF7F2] border border-[#C6A15B]/60 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#171511]">
                      {lang === 'ar'
                        ? `يوجد حاليًا ${stats.demoProducts} منتج عرض تجريبي في الكتالوج.`
                        : `There are currently ${stats.demoProducts} demonstration showcase products in the catalog.`}
                    </p>
                    <p className="text-xs text-[#33302B]/80">
                      {lang === 'ar'
                        ? 'يمكنك تعديلها وتحويلها لمنتجات فعلية أو حذف جميع النماذج التجريبية عند الإطلاق.'
                        : 'Edit them into live inventory or remove all demo showcase items when ready.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearDemoProducts}
                    className="px-4 py-2 border border-[#704C35] text-[#704C35] hover:bg-[#704C35] hover:text-white text-xs font-medium cursor-pointer"
                  >
                    {lang === 'ar' ? 'إزالة منتجات العرض التجريبية' : 'Clear All Demo Products'}
                  </button>
                </div>
              )}

              {/* Low-Stock Alert Table */}
              <div className="bg-white border border-[#171511]/10 p-6 space-y-4">
                <h2 className="text-sm font-semibold text-[#171511]">{t.admin.stats.lowStock}</h2>
                {stats.lowStockProducts.length === 0 ? (
                  <p className="text-sm text-[#33302B]/70">
                    {lang === 'ar' ? 'لا توجد منتجات منخفضة المخزون حاليًا.' : 'No low-stock products.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#171511]/8 text-sm">
                    {stats.lowStockProducts.map((item) => (
                      <li key={item.id} className="py-2.5 flex items-center justify-between">
                        <span className="font-medium text-[#171511]">
                          {lang === 'ar' ? item.name_ar : item.name_en}
                        </span>
                        <span className="text-xs font-semibold text-[#704C35] tabular-nums">
                          {lang === 'ar' ? `المتبقي: ${item.stock}` : `Stock: ${item.stock}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* ================= ORDERS MANAGEMENT TAB ================= */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              {/* Filter Bar: Search, Status, Date Range, Sort */}
              <div className="bg-white border border-[#171511]/10 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                <div className="relative lg:col-span-4">
                  <Search className="w-4 h-4 text-[#704C35] absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => {
                      setOrderSearch(e.target.value);
                      setOrdersPage(1);
                    }}
                    placeholder={
                      lang === 'ar'
                        ? 'بحث برقم الطلب، اسم العميل، الهاتف...'
                        : 'Search Order ID, name, phone...'
                    }
                    className="w-full bg-[#FAF7F2] border border-[#171511]/20 py-2 ps-9 pe-3 text-xs outline-none focus:border-[#C6A15B]"
                  />
                </div>

                <select
                  value={orderStatusFilter}
                  onChange={(e) => {
                    setOrderStatusFilter(e.target.value);
                    setOrdersPage(1);
                  }}
                  className="lg:col-span-2 bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none"
                >
                  <option value="">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
                  {ALL_ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {getOrderStatusLabel(st, lang)}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  value={orderDateFrom}
                  onChange={(e) => {
                    setOrderDateFrom(e.target.value);
                    setOrdersPage(1);
                  }}
                  aria-label="Date from"
                  className="lg:col-span-2 bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none"
                />

                <input
                  type="date"
                  value={orderDateTo}
                  onChange={(e) => {
                    setOrderDateTo(e.target.value);
                    setOrdersPage(1);
                  }}
                  aria-label="Date to"
                  className="lg:col-span-2 bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none"
                />

                <select
                  value={orderSort}
                  onChange={(e) => {
                    setOrderSort(e.target.value);
                    setOrdersPage(1);
                  }}
                  className="lg:col-span-2 bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none"
                >
                  <option value="newest">{lang === 'ar' ? 'الأحدث أولًا' : 'Newest First'}</option>
                  <option value="oldest">{lang === 'ar' ? 'الأقدم أولًا' : 'Oldest First'}</option>
                  <option value="total_desc">
                    {lang === 'ar' ? 'الأعلى قيمة' : 'Highest Total'}
                  </option>
                  <option value="total_asc">
                    {lang === 'ar' ? 'الأقل قيمة' : 'Lowest Total'}
                  </option>
                </select>
              </div>

              {/* Orders Table (All 9 Required Columns) */}
              <div className="bg-white border border-[#171511]/10 overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-start">
                  <thead className="bg-[#FAF7F2] border-b border-[#171511]/10 text-xs text-[#33302B]">
                    <tr>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الطلب' : 'Order ID'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الهاتف' : 'Phone'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                      <th className="py-3 px-4 text-center">{lang === 'ar' ? 'القطع' : 'Items'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الدفع' : 'Payment'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      <th className="py-3 px-4 text-end">{lang === 'ar' ? 'تفاصيل' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171511]/8">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-sm text-[#33302B]/70">
                          {lang === 'ar'
                            ? 'لا توجد طلبات مطابقة لخيارات البحث.'
                            : 'No orders match the current filters.'}
                        </td>
                      </tr>
                    ) : (
                      orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FAF7F2]/70">
                          <td className="py-3.5 px-4 font-semibold text-[#171511] tabular-nums whitespace-nowrap" dir="ltr">
                            {ord.order_number}
                            {ord.is_demo && (
                              <span className="block text-[10px] text-[#704C35] font-normal">
                                Demo
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[#171511]">{ord.customer_name}</p>
                            {ord.city && (
                              <p className="text-[11px] text-[#33302B]/65">{ord.city}</p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums whitespace-nowrap" dir="ltr">
                            {ord.customer_phone}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#33302B]/80 whitespace-nowrap">
                            {formatDate(ord.created_at, lang)}
                          </td>
                          <td className="py-3.5 px-4 text-center tabular-nums font-medium">
                            {ord.item_count}
                          </td>
                          <td className="py-3.5 px-4 font-semibold tabular-nums whitespace-nowrap">
                            {formatJOD(ord.total_jod, lang)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#33302B] whitespace-nowrap">
                            {ord.payment_method === 'cash_on_delivery'
                              ? lang === 'ar'
                                ? 'عند الاستلام'
                                : 'COD'
                              : ord.payment_method}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-1 text-[11px] font-semibold border ${getStatusBadgeClasses(
                                ord.status
                              )}`}
                            >
                              {getOrderStatusLabel(ord.status, lang)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-end whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(ord)}
                              className="px-3 py-1.5 bg-[#171511] text-[#F5F0E7] text-xs font-medium hover:bg-[#704C35] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#C6A15B]" />
                              <span>{lang === 'ar' ? 'عرض' : 'Details'}</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between text-xs text-[#33302B]">
                <span className="tabular-nums">
                  {lang === 'ar'
                    ? `عرض صفحة ${ordersPage} من ${ordersTotalPages} (إجمالي ${ordersTotal} طلب)`
                    : `Page ${ordersPage} of ${ordersTotalPages} (${ordersTotal} orders)`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={ordersPage <= 1}
                    onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 bg-white border border-[#171511]/20 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {isRtl ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                    <span>{lang === 'ar' ? 'السابق' : 'Prev'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={ordersPage >= ordersTotalPages}
                    onClick={() => setOrdersPage((p) => Math.min(ordersTotalPages, p + 1))}
                    className="px-3 py-1.5 bg-white border border-[#171511]/20 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'التالي' : 'Next'}</span>
                    {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= PRODUCTS MANAGEMENT TAB ================= */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search className="w-4 h-4 text-[#704C35] absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={t.catalog.searchPlaceholder}
                    className="w-full bg-white border border-[#171511]/20 py-2.5 ps-9 pe-4 text-sm outline-none focus:border-[#C6A15B]"
                  />
                </div>

                {canManageCatalog && (
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-5 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-semibold hover:bg-[#704C35] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#C6A15B]" />
                    <span>{lang === 'ar' ? 'إضافة منتج' : 'Add Product'}</span>
                  </button>
                )}
              </div>

              <div className="bg-white border border-[#171511]/10 overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[#FAF7F2] border-b border-[#171511]/10 text-xs text-[#33302B]">
                    <tr>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'القسم' : 'Category'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المخزون' : 'Stock'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171511]/8">
                    {filteredProducts.map((p) => {
                      const cat = categories.find((c) => c.slug === p.category_slug);
                      return (
                        <tr
                          key={p.id}
                          className={`hover:bg-[#FAF7F2]/60 ${!p.is_active ? 'opacity-60' : ''}`}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-10 bg-[#F5F0E7] shrink-0 overflow-hidden">
                                <LuxuryImage src={p.images[0]} alt={p.name_en} />
                              </div>
                              <div>
                                <p className="font-medium text-[#171511]">
                                  {lang === 'ar' ? p.name_ar : p.name_en}
                                </p>
                                <p className="text-[11px] text-[#33302B]/65">
                                  {p.volume_label} {p.is_demo ? '· Demo' : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#33302B]">
                            {cat ? (lang === 'ar' ? cat.name_ar : cat.name_en) : p.category_slug}
                          </td>
                          <td className="py-3 px-4 font-medium tabular-nums">
                            {formatJOD(p.price_jod, lang)}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <span className={p.stock <= 5 ? 'text-[#704C35] font-semibold' : ''}>
                              {p.stock}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              disabled={!canManageCatalog}
                              onClick={() => handleToggleProductActive(p)}
                              className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer disabled:cursor-default ${
                                p.is_active
                                  ? 'bg-emerald-950/10 text-emerald-900 border-emerald-800/30'
                                  : 'bg-[#F5F0E7] text-[#33302B]/70 border-[#171511]/20'
                              }`}
                            >
                              {p.is_active
                                ? lang === 'ar'
                                  ? 'مفعّل'
                                  : 'Active'
                                : lang === 'ar'
                                ? 'معطّل'
                                : 'Disabled'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-end whitespace-nowrap">
                            {canManageCatalog && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingProduct(p)}
                                  aria-label="Edit"
                                  className="p-2 text-[#171511] hover:text-[#C6A15B] cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(p.id)}
                                  aria-label="Delete"
                                  className="p-2 text-[#33302B]/60 hover:text-[#704C35] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= CUSTOMERS TAB ================= */}
          {activeTab === 'customers' && (
            <div className="space-y-6">
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-[#704C35] absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'ابحث باسم العميل، الهاتف، أو المدينة...'
                      : 'Search customer name, phone, city...'
                  }
                  className="w-full bg-white border border-[#171511]/20 py-2.5 ps-9 pe-4 text-sm outline-none focus:border-[#C6A15B]"
                />
              </div>

              <div className="bg-white border border-[#171511]/10 overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[#FAF7F2] border-b border-[#171511]/10 text-xs text-[#33302B]">
                    <tr>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'اسم العميل' : 'Customer Name'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الهاتف' : 'Phone'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المدينة / المنطقة' : 'City / Area'}</th>
                      <th className="py-3 px-4 text-center">{lang === 'ar' ? 'عدد الطلبات' : 'Total Orders'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'إجمالي المشتريات' : 'Total Spent'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'آخر طلب' : 'Last Order Date'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171511]/8">
                    {customers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-sm text-[#33302B]/70">
                          {lang === 'ar' ? 'لا يوجد عملاء مسجلون بعد.' : 'No customers recorded yet.'}
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => (
                        <tr key={c.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="py-3.5 px-4 font-medium text-[#171511]">{c.full_name}</td>
                          <td className="py-3.5 px-4 tabular-nums" dir="ltr">
                            {c.phone}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#33302B]">
                            {[c.city, c.area].filter(Boolean).join(' — ') || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-center tabular-nums font-semibold">
                            {c.total_orders}
                          </td>
                          <td className="py-3.5 px-4 font-semibold tabular-nums text-[#704C35]">
                            {formatJOD(c.total_spent_jod, lang)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#33302B]/75">
                            {formatDate(c.last_order_date, lang)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= DISCOUNTS TAB ================= */}
          {activeTab === 'discounts' && (
            <div className="space-y-8">
              {canManageCatalog && (
                <form
                  onSubmit={handleCreateDiscount}
                  className="bg-white border border-[#171511]/10 p-6 space-y-4"
                >
                  <h2 className="text-sm font-semibold text-[#171511]">
                    {lang === 'ar' ? 'إنشاء كود خصم جديد' : 'Create New Discount Code'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                      placeholder="EID15"
                      className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm uppercase outline-none"
                    />
                    <select
                      value={newDiscountType}
                      onChange={(e) => setNewDiscountType(e.target.value as 'percent' | 'fixed')}
                      className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                    >
                      <option value="percent">{lang === 'ar' ? 'نسبة مئوية (%)' : 'Percentage (%)'}</option>
                      <option value="fixed">{lang === 'ar' ? 'مبلغ ثابت (د.أ)' : 'Fixed Amount (JOD)'}</option>
                    </select>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      required
                      value={newDiscountVal}
                      onChange={(e) => setNewDiscountVal(e.target.value)}
                      placeholder={lang === 'ar' ? 'قيمة الخصم' : 'Value'}
                      className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm tabular-nums outline-none"
                    />
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={newDiscountMin}
                      onChange={(e) => setNewDiscountMin(e.target.value)}
                      placeholder={lang === 'ar' ? 'الحد الأدنى للطلب (د.أ)' : 'Min Order (JOD)'}
                      className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm tabular-nums outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      dir="rtl"
                      value={newDiscountDescAr}
                      onChange={(e) => setNewDiscountDescAr(e.target.value)}
                      placeholder="وصف الخصم (عربي - اختياري)"
                      className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={newDiscountDescEn}
                      onChange={(e) => setNewDiscountDescEn(e.target.value)}
                      placeholder="Description (English - optional)"
                      className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-xs outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-semibold hover:bg-[#704C35] cursor-pointer"
                  >
                    {lang === 'ar' ? 'حفظ كود الخصم' : 'Create Discount Code'}
                  </button>
                </form>
              )}

              <div className="bg-white border border-[#171511]/10 overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[#FAF7F2] border-b border-[#171511]/10 text-xs text-[#33302B]">
                    <tr>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الكود' : 'Code'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الخصم' : 'Discount'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحد الأدنى' : 'Min Order'}</th>
                      <th className="py-3 px-4 text-center">{lang === 'ar' ? 'الاستخدام' : 'Uses'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171511]/8">
                    {discounts.map((d) => (
                      <tr key={d.id}>
                        <td className="py-3.5 px-4 font-semibold text-[#171511]" dir="ltr">
                          {d.code}{' '}
                          {d.is_demo && (
                            <span className="text-[10px] font-normal text-[#704C35]">(Demo)</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums">
                          {d.type === 'percent' ? `${d.value}%` : formatJOD(d.value, lang)}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums">
                          {formatJOD(d.min_order_jod, lang)}
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums">{d.usage_count}</td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={!canManageCatalog}
                            onClick={() => handleToggleDiscount(d)}
                            className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                              d.is_active
                                ? 'bg-emerald-950/10 text-emerald-900 border-emerald-800/30'
                                : 'bg-[#F5F0E7] text-[#33302B]/70 border-[#171511]/20'
                            }`}
                          >
                            {d.is_active
                              ? lang === 'ar'
                                ? 'مفعّل'
                                : 'Active'
                              : lang === 'ar'
                              ? 'معطّل'
                              : 'Inactive'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-end">
                          {canManageCatalog && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDiscount(d.id)}
                              aria-label="Delete discount"
                              className="p-2 text-[#33302B]/60 hover:text-[#704C35] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= CONTENT & SETTINGS TAB ================= */}
          {activeTab === 'content' && <ContentSettingsTab token={token} />}

          {/* ================= REVIEWS TAB ================= */}
          {activeTab === 'reviews' && (
            <div className="space-y-8">
              <form
                onSubmit={handleAddAdminReview}
                className="bg-white border border-[#171511]/10 p-6 space-y-4"
              >
                <h2 className="text-sm font-semibold text-[#171511]">
                  {lang === 'ar' ? 'إضافة تقييم عميل موثّق' : 'Add Verified Customer Review'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    value={newRevName}
                    onChange={(e) => setNewRevName(e.target.value)}
                    placeholder={lang === 'ar' ? 'اسم العميل' : 'Customer Name'}
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-xs">{lang === 'ar' ? 'التقييم:' : 'Rating:'}</span>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setNewRevRating(n)}
                        className="cursor-pointer"
                      >
                        <Star
                          className="w-4 h-4 text-[#C6A15B]"
                          fill={n <= newRevRating ? '#C6A15B' : 'none'}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={newRevAr}
                    onChange={(e) => setNewRevAr(e.target.value)}
                    placeholder="نص التقييم بالعربية"
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  />
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={newRevEn}
                    onChange={(e) => setNewRevEn(e.target.value)}
                    placeholder="Review comment in English"
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-semibold hover:bg-[#704C35] cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة واعتماد التقييم' : 'Add & Publish Verified Review'}
                </button>
              </form>

              <div className="space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-sm text-[#33302B]/70 bg-white border border-[#171511]/10 p-8 text-center">
                    {lang === 'ar' ? 'لا توجد تقييمات حتى الآن.' : 'No customer reviews yet.'}
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-[#171511]/10 p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#171511]">{rev.customer_name}</span>
                          <span>·</span>
                          <span className="text-[#C6A15B]">{rev.rating}/5</span>
                          <span>·</span>
                          <span className="text-[#704C35]">{rev.status}</span>
                        </div>
                        <p className="text-sm text-[#33302B]">
                          {rev.comment_ar || rev.comment_en}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {rev.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateReviewStatus(rev, 'approved')}
                            className="px-3 py-1.5 bg-[#171511] text-[#F5F0E7] text-xs inline-flex items-center gap-1 hover:bg-[#704C35] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'اعتماد' : 'Approve'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          className="p-2 text-[#33302B]/60 hover:text-[#704C35] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ================= MESSAGES & SUBSCRIBERS TAB ================= */}
          {activeTab === 'messages' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-sm font-semibold text-[#171511]">
                  {lang === 'ar' ? 'رسائل التواصل' : 'Contact Inquiries'} ({messages.length})
                </h2>
                {messages.length === 0 ? (
                  <p className="bg-white border border-[#171511]/10 p-8 text-sm text-[#33302B]/70 text-center">
                    {lang === 'ar' ? 'لا توجد رسائل بعد.' : 'No messages yet.'}
                  </p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="bg-white border border-[#171511]/10 p-5 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#33302B]/70">
                        <span className="font-semibold text-[#171511]">
                          {m.name} {m.phone ? `· ${m.phone}` : ''}
                        </span>
                        <span>{m.status}</span>
                      </div>
                      {m.subject && <p className="text-xs font-medium text-[#704C35]">{m.subject}</p>}
                      <p className="text-sm text-[#33302B]">{m.message}</p>
                      {m.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleMarkMessage(m.id, 'resolved')}
                          className="text-xs text-[#704C35] hover:underline cursor-pointer"
                        >
                          {lang === 'ar' ? 'تحديد كمُعالج' : 'Mark Resolved'}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-sm font-semibold text-[#171511]">
                  {lang === 'ar' ? 'مشتركو النشرة البريدية' : 'Newsletter Subscribers'} ({subscribers.length})
                </h2>
                <div className="bg-white border border-[#171511]/10 divide-y divide-[#171511]/8">
                  {subscribers.length === 0 ? (
                    <p className="p-8 text-sm text-[#33302B]/70 text-center">
                      {lang === 'ar' ? 'لا يوجد مشتركين بعد.' : 'No subscribers yet.'}
                    </p>
                  ) : (
                    subscribers.map((sub) => (
                      <div
                        key={sub.id}
                        className="px-4 py-3 flex items-center justify-between text-xs"
                      >
                        <span dir="ltr" className="font-medium text-[#171511]">
                          {sub.email}
                        </span>
                        <span className="text-[#33302B]/65">{formatDate(sub.created_at, lang)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= TEAM & RBAC USERS TAB (super_admin) ================= */}
          {activeTab === 'users' && isSuperAdmin && (
            <div className="space-y-8">
              <form
                onSubmit={handleCreateAdminUser}
                className="bg-white border border-[#171511]/10 p-6 space-y-4"
              >
                <h2 className="text-sm font-semibold text-[#171511]">
                  {lang === 'ar' ? 'إضافة مستخدم إداري جديد (RBAC)' : 'Add Administrator Account (RBAC)'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newUserUsername}
                    onChange={(e) => setNewUserUsername(e.target.value)}
                    placeholder="username"
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newUserDisplay}
                    onChange={(e) => setNewUserDisplay(e.target.value)}
                    placeholder={lang === 'ar' ? 'الاسم الكامل' : 'Display Name'}
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  />
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as AdminRole)}
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  >
                    <option value="staff">Staff (Orders &amp; Messages)</option>
                    <option value="manager">Manager (Catalog, Discounts &amp; Orders)</option>
                    <option value="super_admin">Super Admin (Full Access)</option>
                  </select>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                    className="bg-[#FAF7F2] border border-[#171511]/20 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#171511] text-[#F5F0E7] text-xs font-semibold hover:bg-[#704C35] cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة المستخدم' : 'Create Admin Account'}
                </button>
              </form>

              <div className="bg-white border border-[#171511]/10 overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[#FAF7F2] border-b border-[#171511]/10 text-xs text-[#33302B]">
                    <tr>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'اسم المستخدم' : 'Username'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الاسم الظاهر' : 'Display Name'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الصلاحية' : 'Role'}</th>
                      <th className="py-3 px-4 text-start">{lang === 'ar' ? 'تاريخ الإنشاء' : 'Created'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171511]/8">
                    {adminUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 px-4 font-semibold" dir="ltr">
                          {u.username}
                        </td>
                        <td className="py-3 px-4">{u.display_name}</td>
                        <td className="py-3 px-4 text-xs uppercase text-[#704C35] font-semibold">
                          {u.role.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#33302B]/70">
                          {formatDate(u.created_at, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          token={token}
          onClose={() => setSelectedOrder(null)}
          onUpdated={(updated) => {
            setSelectedOrder(updated);
            loadOrders();
            loadDashboardData();
            loadCustomers();
          }}
        />
      )}

      {/* Add / Edit Product Modal */}
      {editingProduct !== undefined && (
        <ProductFormModal
          product={editingProduct}
          token={token}
          onClose={() => setEditingProduct(undefined)}
          onSaved={() => {
            setEditingProduct(undefined);
            loadDashboardData();
          }}
        />
      )}
    </div>
  );
};
