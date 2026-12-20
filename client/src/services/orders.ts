import type {
  AdminOrder,
  CreateOrderPayload,
  OrderListResponse,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderStatus,
  PublicOrder,
  StoreSettings,
} from "../types/order";
import { api } from "./api";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface OrderQueryParams {
  orderStatus?: OrderStatus;
  paymentStatus?: OrderPaymentStatus;
  paymentMethod?: OrderPaymentMethod;
  search?: string;
  page?: number;
  limit?: number;
}

export async function fetchPublicSettings(): Promise<StoreSettings> {
  const res = await api.get<ApiSuccess<{ settings: StoreSettings }>>("/settings");
  return res.data.data.settings;
}

export async function fetchAdminSettings(): Promise<StoreSettings> {
  const res = await api.get<ApiSuccess<{ settings: StoreSettings }>>(
    "/admin/settings"
  );
  return res.data.data.settings;
}

export async function updateAdminSettings(
  payload: Partial<Omit<StoreSettings, "key" | "updatedAt">>
): Promise<StoreSettings> {
  const res = await api.patch<ApiSuccess<{ settings: StoreSettings }>>(
    "/admin/settings",
    payload
  );
  return res.data.data.settings;
}

export async function createOrder(
  payload: CreateOrderPayload,
  idempotencyKey?: string
): Promise<{ order: PublicOrder; deduplicated: boolean }> {
  const res = await api.post<
    ApiSuccess<{ order: PublicOrder; deduplicated: boolean }>
  >("/orders", payload, {
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
  });
  return res.data.data;
}

export async function fetchMyOrders(
  params: OrderQueryParams = {}
): Promise<OrderListResponse<PublicOrder>> {
  const res = await api.get<ApiSuccess<OrderListResponse<PublicOrder>>>(
    "/orders",
    { params }
  );
  return res.data.data;
}

export async function fetchMyOrderById(id: string): Promise<PublicOrder> {
  const res = await api.get<ApiSuccess<{ order: PublicOrder }>>(`/orders/${id}`);
  return res.data.data.order;
}

export async function cancelMyOrder(
  id: string,
  note?: string | null
): Promise<PublicOrder> {
  const res = await api.post<ApiSuccess<{ order: PublicOrder }>>(
    `/orders/${id}/cancel`,
    note ? { note } : {}
  );
  return res.data.data.order;
}

export async function fetchAdminOrders(
  params: OrderQueryParams = {}
): Promise<OrderListResponse<AdminOrder>> {
  const res = await api.get<ApiSuccess<OrderListResponse<AdminOrder>>>(
    "/admin/orders",
    { params }
  );
  return res.data.data;
}

export async function fetchAdminOrderById(id: string): Promise<AdminOrder> {
  const res = await api.get<ApiSuccess<{ order: AdminOrder }>>(
    `/admin/orders/${id}`
  );
  return res.data.data.order;
}

export async function updateAdminOrderStatus(
  id: string,
  payload: {
    orderStatus?: OrderStatus;
    paymentStatus?: OrderPaymentStatus;
    note?: string | null;
  }
): Promise<AdminOrder> {
  const res = await api.patch<ApiSuccess<{ order: AdminOrder }>>(
    `/admin/orders/${id}/status`,
    payload
  );
  return res.data.data.order;
}
