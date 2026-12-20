export const INVENTORY_TRANSACTION_TYPES = [
  "STOCK_IN",
  "STOCK_OUT",
  "ADJUSTMENT",
  "ORDER_DEDUCTION",
  "ORDER_RESTORE",
] as const;

export type InventoryTransactionType =
  (typeof INVENTORY_TRANSACTION_TYPES)[number];

export interface ProductBatchDto {
  id: string;
  productId: string;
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

export interface InventoryTransactionDto {
  id: string;
  productId: string;
  batchId: string | null;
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

export interface InventoryActor {
  adminUserId?: string | null;
  adminUserName?: string | null;
}

export interface StockInResult {
  batch: ProductBatchDto;
  transaction: InventoryTransactionDto;
  sellableStock: number;
}

export interface BatchAdjustmentResult {
  batch: ProductBatchDto;
  transaction: InventoryTransactionDto;
  sellableStock: number;
}

export interface FefoBatchAllocation {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantityAllocated: number;
  availableBefore: number;
  availableAfter: number;
}

export interface FefoAllocationResult {
  productId: string;
  requestedQuantity: number;
  totalAllocated: number;
  remainingUnfulfilled: number;
  allocations: FefoBatchAllocation[];
}

export const INVENTORY_ALERT_TYPES = [
  "OUT_OF_STOCK",
  "LOW_STOCK",
  "EXPIRING_SOON",
  "EXPIRING_MEDIUM",
  "EXPIRED",
] as const;

export type InventoryAlertType = (typeof INVENTORY_ALERT_TYPES)[number];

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

export interface InventoryAlertsResult {
  alerts: InventoryAlertItem[];
  counts: InventoryAlertCounts;
  filteredTotal: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OrderBatchDeductionItem {
  batchId: string;
  batchNumber: string;
  quantity: number;
}

export interface OrderStockDeductionResult {
  productId: string;
  requestedQuantity: number;
  deductedQuantity: number;
  allocations: OrderBatchDeductionItem[];
  transactions: InventoryTransactionDto[];
  sellableStock: number;
}

export interface OrderStockRestoreResult {
  productId: string;
  orderReference: string;
  restoredQuantity: number;
  allocations: OrderBatchDeductionItem[];
  transactions: InventoryTransactionDto[];
  sellableStock: number;
}


