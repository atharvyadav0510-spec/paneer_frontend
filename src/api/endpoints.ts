import type { ApiOrder, CreateOrderPayload, MyReferrals, Order, ReferralOwner, ReferralOrder, UpdateStatusPayload } from '../models/OrderModel';
import type { ApiProduct, Product } from '../models/ProductModel';
import type { ApiLoginUser, ApiProfile, AuthUser, LoginRequest, RegisterRequest, Tokens } from '../models/UserModel';
import { ApiError, request, resolveMediaUrl } from './client';

export const ENDPOINTS = {
  login: '/accounts/login/',
  profile: '/accounts/profile/',
  products: '/product/product/list/',
  register: '/accounts/register/',
  createOrder: '/order/order/create/',
  // customer (token required)
  myReferralOrders: '/order/my-referral-orders/',
  // admin (token of an admin required)
  orderList: '/order/order/list/',
  updateStatus: '/order/update-status/',
  productCreate: '/product/product/create/',
  productUpdate: '/product/product/update/',
  referredUsers: '/order/referred-user-list/',
  freeDeliveryGiven: '/accounts/free-delivery-given/',
  dashboard: '/accounts/dashboard/',
} as const;

/** Every response is wrapped as { status, message, data } – reject when status is false. */
interface Envelope<T> {
  status: boolean;
  message?: string;
  data: T;
  tokens?: Tokens;
}
const unwrap = <T>(res: Envelope<T>, fallback: string): Envelope<T> => {
  if (!res || res.status !== true) throw new ApiError(res?.message || fallback);
  return res;
};

// ------------------------------------------------------------------ mappers
const toUser = (u: ApiLoginUser): AuthUser => ({
  id: u.id,
  name: u.name,
  username: u.username,
  phoneNumber: u.phone_number ?? '',
  email: u.email ?? '',
  isAdmin: u.is_admin === true,
  isSuperuser: u.is_superuser === true,
});

const toProduct = (p: ApiProduct): Product => ({
  id: p.id,
  name: p.name,
  description: p.description ?? '',
  image: resolveMediaUrl(p.image),
  weight: p.weight ?? '',
  price: Number(p.price),
  stockQuantity: Number(p.stock_quantity ?? 0),
  isActive: p.is_active !== false,
});

const coordinate = (value: number | string | null | undefined, limit: number): number | null => {
  if (value == null || (typeof value === 'string' && !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
};

const toOrder = (o: ApiOrder): Order => ({
  id: o.id,
  customerName: o.customer_name,
  mobile: o.mobile,
  address: o.address,
  productId: o.product,
  quantity: o.quantity,
  price: Number(o.price),
  totalAmount: Number(o.total_amount),
  orderStatus: o.order_status,
  paymentStatus: o.payment_status,
  referredBy: o.referred_by ?? null,
  productName: o.product_name,
  productWeight: o.product_weight,
  latitude: coordinate(o.latitude, 90),
  longitude: coordinate(o.longitude, 180),
  createdAt: o.created_at,
});

// ---------------------------------------------------------------------- auth
/** POST /accounts/login/ */
export async function login(body: LoginRequest): Promise<{ user: AuthUser; tokens: Tokens }> {
  const res = unwrap(
    await request<Envelope<ApiLoginUser>>((c) => c.post(ENDPOINTS.login, body, { skipAuth: true })),
    'Could not sign in.',
  );
  if (!res.tokens) throw new ApiError('The sign-in response did not include a session token.');
  return { user: toUser(res.data), tokens: res.tokens };
}

/** POST /accounts/profile/ (needs a logged-in token) – adds the referral code and link. */
export async function getProfile(): Promise<AuthUser & { referralCode: string; referralLink: string }> {
  const res = unwrap(await request<Envelope<ApiProfile>>((c) => c.post(ENDPOINTS.profile, {})), 'Could not load your profile.');
  return { ...toUser(res.data), referralCode: res.data.referral_code, referralLink: res.data.referral_link };
}

// ------------------------------------------------------------------ products
/** POST /product/product/list/ */
export async function getProducts(includeInactive = false): Promise<Product[]> {
  const res = unwrap(await request<Envelope<ApiProduct[]> & { count?: number }>((c) => c.post(ENDPOINTS.products, {})), 'Could not load products.');
  const list = (res.data ?? []).map(toProduct);
  return includeInactive ? list : list.filter((p) => p.isActive);
}

export interface UpdateProductInput {
  id: number;
  name: string;
  description: string;
  weight: string;
  price: string;
  stockQuantity: string;
  image: File | null;
}

/** POST /product/product/update/ (multipart/form-data) */
export async function updateProduct(input: UpdateProductInput): Promise<Product> {
  const form = new FormData();
  form.append('product_id', String(input.id)); // Note: API expects product_id
  form.append('name', input.name);
  form.append('description', input.description);
  form.append('weight', input.weight);
  form.append('price', input.price);
  form.append('stock_quantity', input.stockQuantity);
  
  // Only append image if a new file was selected
  if (input.image) {
    form.append('image', input.image);
  }

  const res = unwrap(
    await request<Envelope<ApiProduct>>((c) => 
      c.post(ENDPOINTS.productUpdate, form, { headers: { 'Content-Type': 'multipart/form-data' } })
    ),
    'Could not update the product.',
  );
  return toProduct(res.data);
}

// -------------------------------------------------------------------- orders
/**
 * POST /order/order/create/[?ref=CODE]
 * Works for guests and logged-in customers (client.ts adds the token only when there is one).
 * Resolves ONLY after the backend answered status:true.
 */
export async function createOrder(payload: CreateOrderPayload, referralCode?: string | null): Promise<Order> {
  const res = unwrap(
    await request<Envelope<ApiOrder>>((c) =>
      c.post(ENDPOINTS.createOrder, payload, { params: referralCode ? { ref: referralCode } : undefined }),
    ),
    'Could not place your order.',
  );
  return toOrder(res.data);
}

// ------------------------------------------------------------ registration
/** POST /accounts/register/ – the response has no tokens, so the caller logs in afterwards. */
export async function register(body: RegisterRequest): Promise<{ id: number; username: string; referralCode?: string }> {
  const res = unwrap(await request<Envelope<ApiLoginUser & { referral_code?: string }>>((c) => c.post(ENDPOINTS.register, body, { skipAuth: true })), 'Could not create your account.');
  return { id: res.data.id, username: res.data.username, referralCode: res.data.referral_code };
}

// ------------------------------------------------- customer: referral orders
interface ApiMyReferrals {
  name: string;
  referral_code: string;
  total_orders: number;
  free_delivery_eligible: boolean;
  free_delivery_given: boolean;
  free_delivery: boolean;
  orders: {
    order_id: number; customer_name: string; mobile: string; address: string; product: string;
    quantity: number; order_status: string; payment_status: string; created_at: string;
  }[];
}

const toReferralOrder = (o: ApiMyReferrals['orders'][number]): ReferralOrder => ({
  orderId: o.order_id, customerName: o.customer_name, mobile: o.mobile, address: o.address, product: o.product,
  quantity: o.quantity, orderStatus: o.order_status, paymentStatus: o.payment_status, createdAt: o.created_at,
});

/** POST /order/my-referral-orders/ (token required) */
export async function getMyReferralOrders(): Promise<MyReferrals> {
  const res = unwrap(await request<Envelope<ApiMyReferrals>>((c) => c.post(ENDPOINTS.myReferralOrders, {})), 'Could not load referral orders.');
  const d = res.data;
  return {
    name: d.name,
    referralCode: d.referral_code,
    totalOrders: d.total_orders ?? 0,
    freeDeliveryEligible: d.free_delivery_eligible === true,
    freeDeliveryGiven: d.free_delivery_given === true,
    freeDelivery: d.free_delivery === true,
    orders: (d.orders ?? []).map(toReferralOrder),
  };
}

// --------------------------------------------------------------------- admin
/** POST /order/order/list/ */
export async function getAdminOrders(): Promise<Order[]> {
  const res = unwrap(await request<Envelope<ApiOrder[]>>((c) => c.post(ENDPOINTS.orderList, {})), 'Could not load orders.');
  return (res.data ?? []).map(toOrder);
}

/** POST /order/update-status/ */
export async function updateOrderStatus(payload: UpdateStatusPayload): Promise<{ id: number; orderStatus: string; paymentStatus: string }> {
  const res = unwrap(
    await request<Envelope<{ id: number; order_status: string; payment_status: string }>>((c) => c.post(ENDPOINTS.updateStatus, payload)),
    'Could not update the status.',
  );
  return { id: res.data.id, orderStatus: res.data.order_status, paymentStatus: res.data.payment_status };
}

export interface NewProductInput {
  name: string;
  description: string;
  weight: string;
  price: string;
  stockQuantity: string;
  image: File | null;
}

/** POST /product/product/create/ (multipart/form-data) */
export async function createProduct(input: NewProductInput): Promise<Product> {
  const form = new FormData();
  form.append('name', input.name);
  form.append('description', input.description);
  form.append('weight', input.weight);
  form.append('price', input.price);
  form.append('stock_quantity', input.stockQuantity);
  if (input.image) form.append('image', input.image);
  const res = unwrap(
    await request<Envelope<ApiProduct>>((c) => c.post(ENDPOINTS.productCreate, form, { headers: { 'Content-Type': 'multipart/form-data' } })),
    'Could not create the product.',
  );
  return toProduct(res.data);
}

interface ApiReferralOwner {
  user_id: number; name: string; phone_number: string; referral_code: string; total_orders: number;
  total_order_amount: number; free_delivery_eligible: boolean; free_delivery_given: boolean; free_delivery: boolean;
}

/** POST /order/referred-user-list/ */
export async function getReferredUsers(): Promise<ReferralOwner[]> {
  const res = unwrap(await request<Envelope<ApiReferralOwner[]>>((c) => c.post(ENDPOINTS.referredUsers, {})), 'Could not load the referral list.');
  return (res.data ?? []).map((u) => ({
    userId: u.user_id,
    name: u.name,
    phoneNumber: u.phone_number,
    referralCode: u.referral_code,
    totalOrders: u.total_orders ?? 0,
    totalOrderAmount: Number(u.total_order_amount ?? 0),
    freeDeliveryEligible: u.free_delivery_eligible === true,
    freeDeliveryGiven: u.free_delivery_given === true,
    freeDelivery: u.free_delivery === true,
  }));
}

/** POST /accounts/free-delivery-given/ */
export async function markFreeDeliveryGiven(userId: number): Promise<void> {
  unwrap(await request<Envelope<unknown>>((c) => c.post(ENDPOINTS.freeDeliveryGiven, { user_id: userId })), 'Could not save changes.');
}

// --------------------------------------------------------------- dashboard
export interface DashboardData {
  counts: {
    totalProducts: number; activeProducts: number; inactiveProducts: number; outOfStock: number;
    totalCustomers: number; totalOrders: number; pendingOrders: number; deliveredOrders: number;
    paidOrders: number; unpaidOrders: number; referralOrders: number;
  };
  sales: { totalSales: number; collectedAmount: number; pendingAmount: number };
  monthlySales: { month: string; totalOrders: number; totalSales: number }[];
  topProducts: { productId: number; productName: string; totalQuantity: number; totalOrders: number }[];
  orderStatus: { label: string; value: number }[];
  paymentStatus: { label: string; value: number }[];
}

interface ApiDashboard {
  counts?: Record<string, number>;
  sales?: Record<string, number>;
  charts?: {
    monthly_sales?: { month: string; total_orders: number; total_sales: number }[];
    top_products?: { product_id: number; product_name: string; total_quantity: number; total_orders: number }[];
    order_status?: { label: string; value: number }[];
    payment_status?: { label: string; value: number }[];
  };
}

/** POST /accounts/dashboard/ – one call for the whole admin dashboard */
export async function getDashboard(): Promise<DashboardData> {
  const res = unwrap(await request<Envelope<ApiDashboard>>((c) => c.post(ENDPOINTS.dashboard, {})), 'Could not load the dashboard.');
  const c = res.data.counts ?? {};
  const sl = res.data.sales ?? {};
  const ch = res.data.charts ?? {};
  const n = (v: unknown) => Number(v) || 0;
  return {
    counts: {
      totalProducts: n(c.total_products), activeProducts: n(c.active_products), inactiveProducts: n(c.inactive_products),
      outOfStock: n(c.out_of_stock), totalCustomers: n(c.total_customers), totalOrders: n(c.total_orders),
      pendingOrders: n(c.pending_orders), deliveredOrders: n(c.delivered_orders), paidOrders: n(c.paid_orders),
      unpaidOrders: n(c.unpaid_orders), referralOrders: n(c.referral_orders),
    },
    sales: { totalSales: n(sl.total_sales), collectedAmount: n(sl.collected_amount), pendingAmount: n(sl.pending_amount) },
    monthlySales: (ch.monthly_sales ?? []).map((m) => ({ month: m.month, totalOrders: n(m.total_orders), totalSales: n(m.total_sales) })),
    topProducts: (ch.top_products ?? []).map((p) => ({ productId: p.product_id, productName: p.product_name, totalQuantity: n(p.total_quantity), totalOrders: n(p.total_orders) })),
    orderStatus: (ch.order_status ?? []).map((o) => ({ label: o.label, value: n(o.value) })),
    paymentStatus: (ch.payment_status ?? []).map((o) => ({ label: o.label, value: n(o.value) })),
  };
}
