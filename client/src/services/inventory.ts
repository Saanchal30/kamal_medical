import type {
  AdjustBatchPayload,
  BatchExpiryStatus,
  BatchSortOption,
  InventoryAlertListResponse,
  InventoryAlertType,
  InventoryBatch,
  InventoryBatchListResponse,
  InventoryOverview,
  InventoryTransaction,
  InventoryTransactionListResponse,
  InventoryTransactionType,
  StockInPayload,
} from "../types/inventory";
import { api } from "./api";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface BatchQueryParams {
  productId?: string;
  search?: string;
  isActive?: "true" | "false";
  expiryStatus?: BatchExpiryStatus;
  sort?: BatchSortOption;
  page?: number;
  limit?: number;
}

export interface TransactionQueryParams {
  productId?: string;
  batchId?: string;
  transactionType?: InventoryTransactionType;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface AlertQueryParams {
  type?: InventoryAlertType;
  page?: number;
  limit?: number;
}

export async function fetchInventoryOverview(): Promise<InventoryOverview> {
  const res = await api.get<ApiSuccess<InventoryOverview>>("/admin/inventory");
  return res.data.data;
}

export async function fetchInventoryAlerts(
  params: AlertQueryParams
): Promise<InventoryAlertListResponse> {
  const res = await api.get<ApiSuccess<InventoryAlertListResponse>>(
    "/admin/inventory/alerts",
    { params }
  );
  return res.data.data;
}

export async function fetchInventoryBatches(
  params: BatchQueryParams
): Promise<InventoryBatchListResponse> {
  const res = await api.get<ApiSuccess<InventoryBatchListResponse>>(
    "/admin/inventory/batches",
    { params }
  );
  return res.data.data;
}

export async function fetchInventoryTransactions(
  params: TransactionQueryParams
): Promise<InventoryTransactionListResponse> {
  const res = await api.get<ApiSuccess<InventoryTransactionListResponse>>(
    "/admin/inventory/transactions",
    { params }
  );
  return res.data.data;
}

export async function createStockInBatch(payload: StockInPayload): Promise<{
  batch: InventoryBatch;
  transaction: InventoryTransaction;
  sellableStock: number;
}> {
  const res = await api.post<
    ApiSuccess<{
      batch: InventoryBatch;
      transaction: InventoryTransaction;
      sellableStock: number;
    }>
  >("/admin/inventory/batches", payload);
  return res.data.data;
}

export async function adjustInventoryBatch(
  batchId: string,
  payload: AdjustBatchPayload
): Promise<{
  batch: InventoryBatch;
  transaction: InventoryTransaction;
  sellableStock: number;
}> {
  const res = await api.patch<
    ApiSuccess<{
      batch: InventoryBatch;
      transaction: InventoryTransaction;
      sellableStock: number;
    }>
  >(`/admin/inventory/batches/${batchId}/adjust`, payload);
  return res.data.data;
}
