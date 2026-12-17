export interface DeliveryCoordinates {
  latitude: number;
  longitude: number;
}

/** Body for POST /order/order/create/ (add ?ref=CODE when a referral is active) */
export interface CreateOrderPayload extends Partial<DeliveryCoordinates> {
  customer_name: string;
  mobile: string;
  address: string;
  product: number;
  quantity: number;
}

/** Raw order from the API */
export interface ApiOrder {
  id: number;
  customer_name: string;
  mobile: string;
  address: string;
  product: number;
  quantity: number;
  price: string;
  total_amount: string;
  order_status: string;
  payment_status: string;
  referred_by?: string | number | null;
  /** present in the admin order list */
  product_name?: string;
  product_weight?: string;
  latitude: number | string | null;
  longitude: number | string | null;
  created_at: string;
}

export interface Order {
  id: number;
  customerName: string;
  mobile: string;
  address: string;
  productId: number;
  quantity: number;
  price: number;
  totalAmount: number;
  orderStatus: string;
  paymentStatus: string;
  referredBy: string | number | null;
  productName?: string;
  productWeight?: string;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
}

/** Body for POST /order/update-status/ */
export interface UpdateStatusPayload {
  id: number;
  order_status: string;
  payment_status: string;
}

// ----------------------------------------------------------- referral data
/** One row of POST /order/referred-user-list/ (admin) */
export interface ReferralOwner {
  userId: number;
  name: string;
  phoneNumber: string;
  referralCode: string;
  totalOrders: number;
  totalOrderAmount: number;
  /** reached the free-delivery target */
  freeDeliveryEligible: boolean;
  /** free delivery already handed over */
  freeDeliveryGiven: boolean;
  /** free delivery is due right now – the admin has to deliver */
  freeDelivery: boolean;
}

export interface ReferralOrder {
  orderId: number;
  customerName: string;
  mobile: string;
  address: string;
  product: string;
  quantity: number;
  orderStatus: string;
  paymentStatus: string;
  createdAt: string;
}

/** POST /order/my-referral-orders/ (logged-in customer) */
export interface MyReferrals {
  name: string;
  referralCode: string;
  totalOrders: number;
  freeDeliveryEligible: boolean;
  freeDeliveryGiven: boolean;
  freeDelivery: boolean;
  orders: ReferralOrder[];
}

export const isDelivered = (o: { orderStatus: string }) => o.orderStatus.toLowerCase() === 'delivered';
export const isPaid = (o: { paymentStatus: string }) => o.paymentStatus.toLowerCase() === 'paid';

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid: 'Unpaid',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
};

/** English label for known statuses, otherwise the value as sent by the backend */
export const orderStatusLabel = (s: string): string => ORDER_STATUS_LABELS[s.toLowerCase()] ?? s;
export const paymentStatusLabel = (s: string): string => PAYMENT_STATUS_LABELS[s.toLowerCase()] ?? s;
