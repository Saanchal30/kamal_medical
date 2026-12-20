export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "READY_FOR_DISPATCH"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type OrderPaymentMethod = "COD" | "STORE_PICKUP";

export type OrderPaymentStatus = "PENDING" | "PAID";

export interface OrderBatchAllocation {
  batchId: string;
  batchNumber: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productSku: string;
  mrp: number;
  unitPrice: number;
  gstPercent: number;
  taxAmount: number;
  quantity: number;
  lineTotal: number;
}

export interface AdminOrderItem extends OrderItem {
  batchAllocations: OrderBatchAllocation[];
}

export interface OrderStatusHistoryEntry {
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedByUserId: string | null;
  changedByName: string;
  createdAt: string;
}

export interface PublicOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: OrderPaymentStatus;
  orderStatus: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  deliveryFee: number;
  totalAmount: number;
  notes: string | null;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrder extends Omit<PublicOrder, "items"> {
  items: AdminOrderItem[];
  stockDeducted: boolean;
}

export interface OrderListResponse<T> {
  orders: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateOrderPayload {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  paymentMethod: OrderPaymentMethod;
  notes?: string | null;
  items: Array<{ productId: string; quantity: number }>;
}

export interface StoreSettings {
  key: "default";
  codEnabled: boolean;
  storePickupEnabled: boolean;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  minOrderValue: number;
  updatedAt: string | null;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  sku: string;
  brand: string;
  imageUrl: string;
  mrp: number;
  price: number;
  stock: number;
  quantity: number;
  isAvailable?: boolean;
}
