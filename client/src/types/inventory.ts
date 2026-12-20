export type InventoryTransactionType =
  | "STOCK_IN"
  | "STOCK_OUT"
  | "ADJUSTMENT"
  | "ORDER_DEDUCTION"
  | "ORDER_RESTORE";

export type BatchExpiryStatus =
  | "all"
  | "expired"
  | "expiring30"
  | "expiring60"
  | "healthy";

export type BatchSortOption =
  | "expiry-asc"
  | "expiry-desc"
  | "received-desc"
  | "received-asc";

export interface InventoryBatch {
  id: string;
  productId: string;
  productName?: string;
  productSku?: string;
  productBrand?: string;
  batchNumber: string;
  expiryDate: string;
  purchasePrice: number | null;
  quantityReceived: number;
  quantityAvailable: number;
  isActive: boolean;
  receivedAt: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryTransaction {
  id: string;
  productId: string;
  productName?: string;
  productSku?: string;
  batchId: string | null;
  batchNumber?: string | null;
  transactionType: InventoryTransactionType;
  previousQuantity: number;
  quantityDelta: number;
  newQuantity: number;
  reason: string;
  referenceId: string | null;
  adminUserId: string | null;
  adminUserName: string | null;
  createdAt: string;
}

export interface InventoryAlertProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  stock: number;
  minStockAlert: number;
}

export interface InventoryOverview {
  summary: {
    totalProducts: number;
    activeProducts: number;
    totalSellableStock: number;
    lowStockCount: number;
    outOfStockCount: number;
    activeBatchesCount: number;
    expiredBatchesCount: number;
    expiringSoonCount: number;
  };
  lowStockProducts: InventoryAlertProduct[];
  outOfStockProducts: InventoryAlertProduct[];
  expiredBatches: InventoryBatch[];
  expiringSoonBatches: InventoryBatch[];
  recentTransactions: InventoryTransaction[];
}

export interface InventoryBatchListResponse {
  batches: InventoryBatch[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InventoryTransactionListResponse {
  transactions: InventoryTransaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StockInPayload {
  productId: string;
  batchNumber: string;
  expiryDate: string;
  quantityReceived: number;
  purchasePrice?: number | null;
  notes?: string | null;
}

export interface AdjustBatchPayload {
  newQuantity: number;
  expectedPreviousQuantity?: number;
  reason: string;
}

export type InventoryAlertType =
  | "OUT_OF_STOCK"
  | "LOW_STOCK"
  | "EXPIRING_SOON"
  | "EXPIRING_MEDIUM"
  | "EXPIRED";

export type InventoryAlertSeverity = "CRITICAL" | "WARNING" | "INFO";

export interface InventoryAlertItem {
  id: string;
  type: InventoryAlertType;
  severity: InventoryAlertSeverity;
  title: string;
  message: string;
  productId: string;
  productName: string;
  productSku: string;
  productBrand: string;
  batchId: string | null;
  batchNumber: string | null;
  quantity: number;
  minStockAlert: number | null;
  expiryDate: string | null;
  daysUntilExpiry: number | null;
}

export interface InventoryAlertCounts {
  total: number;
  OUT_OF_STOCK: number;
  LOW_STOCK: number;
  EXPIRING_SOON: number;
  EXPIRING_MEDIUM: number;
  EXPIRED: number;
}

export interface InventoryAlertListResponse {
  alerts: InventoryAlertItem[];
  counts: InventoryAlertCounts;
  filteredTotal: number;
  page: number;
  limit: number;
  totalPages: number;
}
