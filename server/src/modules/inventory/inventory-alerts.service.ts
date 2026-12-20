import mongoose from "mongoose";
import { ProductModel } from "../products/product.model.js";
import { getIndiaBusinessDayCutoff } from "./inventory.date.js";
import type { ListAlertsQuery } from "./inventory.schema.js";
import type {
  InventoryAlertCounts,
  InventoryAlertItem,
  InventoryAlertSeverity,
  InventoryAlertsResult,
  InventoryAlertType,
} from "./inventory.types.js";
import { ProductBatchModel } from "./product-batch.model.js";

const DAY_MS = 86400 * 1000;

const SEVERITY_RANK: Record<InventoryAlertSeverity, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2,
};

const TYPE_RANK: Record<InventoryAlertType, number> = {
  OUT_OF_STOCK: 0,
  EXPIRED: 1,
  LOW_STOCK: 2,
  EXPIRING_SOON: 3,
  EXPIRING_MEDIUM: 4,
};

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Calculates read-only inventory alerts directly from active products and
 * active batches using IST business-date boundaries. Never writes to the DB.
 */
export async function getInventoryAlerts(
  query: ListAlertsQuery,
  now: Date = new Date()
): Promise<InventoryAlertsResult> {
  const cutoffToday = getIndiaBusinessDayCutoff(now);
  const cutoffIn30 = addDays(cutoffToday, 30);
  const cutoffIn60 = addDays(cutoffToday, 60);

  const activeProducts = await ProductModel.find({ isActive: true })
    .select("_id name sku brand minStockAlert")
    .lean();

  const activeProductMap = new Map(
    activeProducts.map((product) => [product._id.toString(), product])
  );
  const activeProductIds = activeProducts.map((product) => product._id);

  const [sellableAgg, alertBatches] = await Promise.all([
    activeProductIds.length > 0
      ? ProductBatchModel.aggregate<{
          _id: mongoose.Types.ObjectId;
          sellableStock: number;
        }>([
          {
            $match: {
              productId: { $in: activeProductIds },
              isActive: true,
              quantityAvailable: { $gt: 0 },
              expiryDate: { $gt: cutoffToday },
            },
          },
          {
            $group: {
              _id: "$productId",
              sellableStock: { $sum: "$quantityAvailable" },
            },
          },
        ])
      : Promise.resolve([]),
    activeProductIds.length > 0
      ? ProductBatchModel.find({
          productId: { $in: activeProductIds },
          isActive: true,
          quantityAvailable: { $gt: 0 },
          expiryDate: { $lte: cutoffIn60 },
        })
          .select("_id productId batchNumber expiryDate quantityAvailable")
          .sort({ expiryDate: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  const sellableStockByProduct = new Map<string, number>(
    sellableAgg.map((entry) => [
      entry._id.toString(),
      Math.max(0, Math.floor(entry.sellableStock)),
    ])
  );

  const allAlerts: InventoryAlertItem[] = [];

  for (const product of activeProducts) {
    const productId = product._id.toString();
    const sellableStock = sellableStockByProduct.get(productId) ?? 0;

    if (sellableStock === 0) {
      allAlerts.push({
        id: `stock:OUT_OF_STOCK:${productId}`,
        type: "OUT_OF_STOCK",
        severity: "CRITICAL",
        title: "Out of stock",
        message: `${product.name} (${product.sku}) has 0 sellable units remaining.`,
        productId,
        productName: product.name,
        productSku: product.sku,
        productBrand: product.brand,
        batchId: null,
        batchNumber: null,
        quantity: 0,
        minStockAlert: product.minStockAlert,
        expiryDate: null,
        daysUntilExpiry: null,
      });
    } else if (sellableStock <= product.minStockAlert) {
      allAlerts.push({
        id: `stock:LOW_STOCK:${productId}`,
        type: "LOW_STOCK",
        severity: "WARNING",
        title: "Low stock",
        message: `${product.name} (${product.sku}) has ${sellableStock} units left (min alert: ${product.minStockAlert}).`,
        productId,
        productName: product.name,
        productSku: product.sku,
        productBrand: product.brand,
        batchId: null,
        batchNumber: null,
        quantity: sellableStock,
        minStockAlert: product.minStockAlert,
        expiryDate: null,
        daysUntilExpiry: null,
      });
    }
  }

  for (const batch of alertBatches) {
    const productId = batch.productId.toString();
    const product = activeProductMap.get(productId);
    if (!product) continue;

    const batchId = batch._id.toString();
    const expTime = batch.expiryDate.getTime();
    const cutoffTime = cutoffToday.getTime();

    let type: InventoryAlertType;
    let severity: InventoryAlertSeverity;
    let title: string;
    let daysUntilExpiry: number;

    if (expTime <= cutoffTime) {
      type = "EXPIRED";
      severity = "CRITICAL";
      title = "Batch expired";
      daysUntilExpiry = Math.floor((expTime - cutoffTime) / DAY_MS);
    } else if (expTime <= cutoffIn30.getTime()) {
      type = "EXPIRING_SOON";
      severity = "WARNING";
      title = "Expiring within 30 days";
      daysUntilExpiry = Math.ceil((expTime - cutoffTime) / DAY_MS);
    } else {
      type = "EXPIRING_MEDIUM";
      severity = "INFO";
      title = "Expiring in 31–60 days";
      daysUntilExpiry = Math.ceil((expTime - cutoffTime) / DAY_MS);
    }

    allAlerts.push({
      id: `batch:${type}:${batchId}`,
      type,
      severity,
      title,
      message:
        type === "EXPIRED"
          ? `Batch ${batch.batchNumber} of ${product.name} (${product.sku}) is expired with ${batch.quantityAvailable} units.`
          : `Batch ${batch.batchNumber} of ${product.name} (${product.sku}) expires in ${daysUntilExpiry} day(s) (${batch.quantityAvailable} units).`,
      productId,
      productName: product.name,
      productSku: product.sku,
      productBrand: product.brand,
      batchId,
      batchNumber: batch.batchNumber,
      quantity: batch.quantityAvailable,
      minStockAlert: null,
      expiryDate: batch.expiryDate.toISOString(),
      daysUntilExpiry,
    });
  }

  allAlerts.sort((a, b) => {
    const sevDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (sevDiff !== 0) return sevDiff;

    const typeDiff = TYPE_RANK[a.type] - TYPE_RANK[b.type];
    if (typeDiff !== 0) return typeDiff;

    if (a.expiryDate && b.expiryDate) {
      return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
    }
    return a.productName.localeCompare(b.productName);
  });

  const counts: InventoryAlertCounts = {
    total: allAlerts.length,
    OUT_OF_STOCK: 0,
    LOW_STOCK: 0,
    EXPIRING_SOON: 0,
    EXPIRING_MEDIUM: 0,
    EXPIRED: 0,
  };

  for (const alert of allAlerts) {
    counts[alert.type] += 1;
  }

  const filtered = query.type
    ? allAlerts.filter((alert) => alert.type === query.type)
    : allAlerts;

  const filteredTotal = filtered.length;
  const totalPages = filteredTotal === 0 ? 0 : Math.ceil(filteredTotal / query.limit);
  const skip = (query.page - 1) * query.limit;
  const alerts = filtered.slice(skip, skip + query.limit);

  return {
    alerts,
    counts,
    filteredTotal,
    page: query.page,
    limit: query.limit,
    totalPages,
  };
}
