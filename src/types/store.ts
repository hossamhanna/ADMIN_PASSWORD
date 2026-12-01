export type Language = 'ar' | 'en';

export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'upon_request';

export type OrderStatus =
  | 'NEW'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type AdminRole = 'super_admin' | 'manager' | 'staff';

export interface SubcategoryItem {
  slug: string;
  ar: string;
  en: string;
}

export interface Category {
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  subcategories: SubcategoryItem[];
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProductSizeOption {
  label: string;
  price_jod: number;
  stock: number;
}

export interface Product {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  category_slug: string;
  subcategory_ar: string;
  subcategory_en: string;
  description_ar: string;
  description_en: string;
  price_jod: number;
  original_price_jod: number | null;
  volume_label: string;
  sizes: ProductSizeOption[];
  stock: number;
  availability_status: AvailabilityStatus;
  fragrance_family_ar: string;
  fragrance_family_en: string;
  top_notes_ar: string;
  top_notes_en: string;
  heart_notes_ar: string;
  heart_notes_en: string;
  base_notes_ar: string;
  base_notes_en: string;
  usage_ar: string;
  usage_en: string;
  images: string[];
  is_active: boolean;
  is_featured: boolean;
  is_bestseller: boolean;
  is_promotional: boolean;
  is_demo: boolean;
  views_count: number;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  productId: number;
  slug: string;
  name_ar: string;
  name_en: string;
  category_slug: string;
  image: string;
  size: string;
  price_jod: number;
  quantity: number;
  maxStock: number;
  is_demo?: boolean;
}

export interface OrderItemRecord {
  id?: number;
  productId: number;
  name_ar: string;
  name_en: string;
  image: string;
  size: string;
  quantity: number;
  unit_price_jod: number;
  line_total_jod: number;
}

export interface OrderStatusHistoryRecord {
  id: number;
  order_id: number;
  previous_status: OrderStatus | null;
  new_status: OrderStatus;
  changed_by: string;
  note: string;
  changed_at: string;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  customer_id: number | null;
  customer_name: string;
  customer_phone: string;
  city: string;
  area: string;
  delivery_address: string;
  notes: string;
  items: OrderItemRecord[];
  item_count: number;
  subtotal_jod: number;
  delivery_fee_jod: number;
  discount_code: string;
  discount_amount_jod: number;
  total_jod: number;
  payment_method: 'cash_on_delivery' | 'whatsapp';
  status: OrderStatus;
  is_demo: boolean;
  history?: OrderStatusHistoryRecord[];
  created_at: string;
  updated_at: string;
}

export interface PublicTrackedOrder {
  order_number: string;
  created_at: string;
  subtotal_jod: number;
  delivery_fee_jod: number;
  discount_amount_jod: number;
  total_jod: number;
  payment_method: string;
  status: OrderStatus;
  items: OrderItemRecord[];
  history: OrderStatusHistoryRecord[];
}

export interface CustomerSummaryRecord {
  id: number;
  full_name: string;
  phone: string;
  city: string;
  area: string;
  total_orders: number;
  total_spent_jod: number;
  last_order_date: string;
}

export interface DiscountRecord {
  id: number;
  code: string;
  description_ar: string;
  description_en: string;
  type: 'percent' | 'fixed';
  value: number;
  min_order_jod: number;
  is_active: boolean;
  is_demo: boolean;
  usage_count: number;
  created_at: string;
}

export interface AdminUserRecord {
  id: number;
  username: string;
  display_name: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

export interface ReviewRecord {
  id: number;
  customer_name: string;
  rating: number;
  comment_ar: string;
  comment_en: string;
  product_id: number | null;
  is_verified: boolean;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export interface SpecialOfferItem {
  id: string;
  title_ar: string;
  title_en: string;
  subtitle_ar: string;
  subtitle_en: string;
  cta_ar: string;
  cta_en: string;
  link: string;
  image_url: string;
  active: boolean;
}

export interface GalleryItem {
  id: string;
  image_url: string;
  caption_ar: string;
  caption_en: string;
}

export interface SiteSettings {
  hero: {
    headline_en: string;
    headline_ar: string;
    subtitle_en: string;
    subtitle_ar: string;
    image_url: string;
  };
  brandStory: {
    headline_en: string;
    headline_ar: string;
    body_en: string;
    body_ar: string;
    secondary_en: string;
    secondary_ar: string;
    image_url: string;
  };
  offers: {
    section_title_ar: string;
    section_title_en: string;
    section_subtitle_ar: string;
    section_subtitle_en: string;
    items: SpecialOfferItem[];
  };
  gallery: GalleryItem[];
  contact: {
    country_ar: string;
    country_en: string;
    address_ar: string;
    address_en: string;
    hours_ar: string;
    hours_en: string;
    phone: string;
    whatsapp_number: string;
    whatsapp_url: string;
    maps_url: string;
    email: string;
    instagram_url: string;
    youtube_url: string;
    delivery_fee_jod: number;
    free_delivery_threshold_jod: number | null;
    cod_enabled: boolean;
    online_payment_enabled: boolean;
    online_payment_provider: string;
  };
  policies: {
    privacy_ar: string;
    privacy_en: string;
    shipping_ar: string;
    shipping_en: string;
    returns_ar: string;
    returns_en: string;
  };
}

export interface ContactMessageRecord {
  id: number;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'resolved';
  created_at: string;
}

export interface SubscriberRecord {
  id: number;
  email: string;
  consent: boolean;
  language: string;
  created_at: string;
}

export interface AdminStats {
  totalProducts: number;
  activeProducts: number;
  demoProducts: number;
  totalOrders: number;
  newOrders: number;
  confirmedOrders: number;
  processingOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  recordedRevenueJod: number;
  totalCustomers: number;
  lowStockProducts: { id: number; name_ar: string; name_en: string; stock: number; slug: string }[];
  pendingReviews: number;
  unreadMessages: number;
  totalSubscribers: number;
  dailySeries: { date: string; orders: number; revenue: number }[];
}
