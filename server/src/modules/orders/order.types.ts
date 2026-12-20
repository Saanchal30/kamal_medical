export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_PAYMENT_METHODS = ["COD", "STORE_PICKUP"] as const;

export type OrderPaymentMethod = (typeof ORDER_PAYMENT_METHODS)[number];

export const ORDER_PAYMENT_STATUSES = ["PENDING", "PAID"] as const;

export type OrderPaymentStatus = (typeof ORDER_PAYMENT_STATUSES)[number];

export interface OrderBatchAllocationDto {
  batchId: string;
  batchNumber: string;
  quantity: number;
}

export interface OrderItemDto {
  productId: string;
  productName: string;
  productSku: string;
  mrp: number;
  unitPrice: number;
  gstPercent: number;
  taxAmount: number;
  quantity: number;
  lineTotal: number;
  batchAllocations: OrderBatchAllocationDto[];
}

export interface OrderStatusHistoryDto {
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedByUserId: string | null;
  changedByName: string;
  createdAt: string;
}

export interface PublicOrderDto {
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
  items: Array<Omit<OrderItemDto, "batchAllocations">>;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  deliveryFee: number;
  totalAmount: number;
  notes: string | null;
  statusHistory: OrderStatusHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderDto extends Omit<PublicOrderDto, "items"> {
  items: OrderItemDto[];
  stockDeducted: boolean;
}
