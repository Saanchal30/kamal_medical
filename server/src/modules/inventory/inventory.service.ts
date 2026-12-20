import mongoose from "mongoose";
import { AppError } from "../../utils/appError.js";
import { escapeRegex } from "../../utils/slug.js";
import { ProductModel } from "../products/product.model.js";
import {
  InventoryTransactionModel,
  toInventoryTransactionDto,
} from "./inventory-transaction.model.js";
import { getIndiaBusinessDayCutoff, isBatchSellable } from "./inventory.date.js";
import {
  adjustProductBatchSchema,
  fefoAllocationSchema,
  stockInSchema,
  type ListBatchesQuery,
  type ListTransactionsQuery,
} from "./inventory.schema.js";
import type {
  BatchAdjustmentResult,
  FefoAllocationResult,
  FefoBatchAllocation,
  InventoryActor,
  StockInResult,
} from "./inventory.types.js";
import {
  ProductBatchModel,
  toProductBatchDto,
  type ProductBatchDocument,
} from "./product-batch.model.js";

function assertValidObjectId(id: string, label: string): mongoose.Types.ObjectId {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest(`Invalid ${label}.`);
  }
  return new mongoose.Types.ObjectId(id);
}

/**
 * Recalculates aggregate sellable stock for a product from active, non-expired,
 * non-zero batches and updates Product.stock.
 */
export async function syncProductSellableStock(
  productId: string,
  now: Date = new Date()
): Promise<number> {
  const objectId = assertValidObjectId(productId, "product ID");

  const productExists = await ProductModel.exists({ _id: objectId });
  if (!productExists) {
    throw AppError.notFound("Product not found.");
  }

  const cutoff = getIndiaBusinessDayCutoff(now);

  const aggregation = await ProductBatchModel.aggregate<{ total: number }>([
    {
      $match: {
        productId: objectId,
        isActive: true,
        quantityAvailable: { $gt: 0 },
        expiryDate: { $gt: cutoff },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: "$quantityAvailable" },
      },
    },
  ]);

  const sellableStock = Math.max(0, Math.floor(aggregation[0]?.total ?? 0));

  const updateRes = await ProductModel.updateOne(
    { _id: objectId },
    { $set: { stock: sellableStock } }
  );

  if (updateRes.matchedCount === 0) {
    throw AppError.notFound("Product not found.");
  }

  return sellableStock;
}

/**
 * Receives a new stock batch for an active product, logs a STOCK_IN transaction,
 * and synchronizes Product.stock. Compensates on downstream failure so partial
 * inconsistent records are not left behind.
 */
export async function receiveStockBatch(
  rawInput: unknown,
  actor?: InventoryActor,
  now: Date = new Date()
): Promise<StockInResult> {
  const input = stockInSchema.parse(rawInput);
  const productObjectId = assertValidObjectId(input.productId, "product ID");

  const product = await ProductModel.findById(productObjectId)
    .select("_id isActive")
    .lean();
  if (!product) {
    throw AppError.notFound("Product not found.");
  }
  if (!product.isActive) {
    throw AppError.badRequest("Cannot receive stock for an inactive product.");
  }

  if (!isBatchSellable(input.expiryDate, now)) {
    throw AppError.badRequest(
      "Batch expiryDate must be strictly after today's India business date."
    );
  }

  const batch = await ProductBatchModel.create({
    productId: productObjectId,
    batchNumber: input.batchNumber,
    expiryDate: input.expiryDate,
    purchasePrice: input.purchasePrice ?? null,
    quantityReceived: input.quantityReceived,
    quantityAvailable: input.quantityReceived,
    isActive: true,
    receivedAt: now,
    notes: input.notes ?? null,
  });

  let createdTxId: mongoose.Types.ObjectId | null = null;

  try {
    const tx = await InventoryTransactionModel.create({
      productId: productObjectId,
      batchId: batch._id,
      transactionType: "STOCK_IN",
      previousQuantity: 0,
      quantityDelta: input.quantityReceived,
      newQuantity: input.quantityReceived,
      reason: input.notes ?? `Stock-in batch ${input.batchNumber}`,
      referenceId: batch._id.toString(),
      adminUserId:
        actor?.adminUserId && mongoose.isValidObjectId(actor.adminUserId)
          ? new mongoose.Types.ObjectId(actor.adminUserId)
          : null,
      adminUserName: actor?.adminUserName ?? null,
    });
    createdTxId = tx._id;

    const sellableStock = await syncProductSellableStock(
      productObjectId.toString(),
      now
    );

    return {
      batch: toProductBatchDto(batch),
      transaction: toInventoryTransactionDto(tx),
      sellableStock,
    };
  } catch (err) {
    if (createdTxId) {
      await InventoryTransactionModel.deleteOne({ _id: createdTxId }).catch(
        () => undefined
      );
    }
    await ProductBatchModel.deleteOne({ _id: batch._id }).catch(
      () => undefined
    );
    throw err;
  }
}

/**
 * Atomically adjusts an active batch's available quantity, logs an immutable
 * ADJUSTMENT (increase/no-op) or STOCK_OUT (decrease) transaction, and
 * synchronizes Product.stock. Compensates batch quantity if transaction logging fails.
 */
export async function adjustBatchStock(
  rawInput: unknown,
  actor?: InventoryActor,
  now: Date = new Date()
): Promise<BatchAdjustmentResult> {
  const input = adjustProductBatchSchema.parse(rawInput);
  const batchObjectId = assertValidObjectId(input.batchId, "batch ID");

  const existing = await ProductBatchModel.findById(batchObjectId);
  if (!existing) {
    throw AppError.notFound("Product batch not found.");
  }
  if (!existing.isActive) {
    throw AppError.badRequest("Cannot adjust an inactive batch.");
  }

  const previousQuantity = existing.quantityAvailable;
  if (
    input.expectedPreviousQuantity !== undefined &&
    input.expectedPreviousQuantity !== previousQuantity
  ) {
    throw AppError.conflict(
      "Batch quantity was modified concurrently. Refresh and try again."
    );
  }

  const updatedBatch = await ProductBatchModel.findOneAndUpdate(
    {
      _id: batchObjectId,
      isActive: true,
      quantityAvailable: previousQuantity,
    },
    { $set: { quantityAvailable: input.newQuantity } },
    { new: true }
  );

  if (!updatedBatch) {
    throw AppError.conflict(
      "Concurrent modification detected while adjusting batch stock."
    );
  }

  const quantityDelta = input.newQuantity - previousQuantity;
  const transactionType = quantityDelta >= 0 ? "ADJUSTMENT" : "STOCK_OUT";
  let createdTxId: mongoose.Types.ObjectId | null = null;

  try {
    const tx = await InventoryTransactionModel.create({
      productId: existing.productId,
      batchId: existing._id,
      transactionType,
      previousQuantity,
      quantityDelta,
      newQuantity: input.newQuantity,
      reason: input.reason,
      referenceId: existing._id.toString(),
      adminUserId:
        actor?.adminUserId && mongoose.isValidObjectId(actor.adminUserId)
          ? new mongoose.Types.ObjectId(actor.adminUserId)
          : null,
      adminUserName: actor?.adminUserName ?? null,
    });
    createdTxId = tx._id;

    const sellableStock = await syncProductSellableStock(
      existing.productId.toString(),
      now
    );

    return {
      batch: toProductBatchDto(updatedBatch),
      transaction: toInventoryTransactionDto(tx),
      sellableStock,
    };
  } catch (err) {
    if (createdTxId) {
      await InventoryTransactionModel.deleteOne({ _id: createdTxId }).catch(
        () => undefined
      );
    }
    await ProductBatchModel.updateOne(
      { _id: batchObjectId, quantityAvailable: input.newQuantity },
      { $set: { quantityAvailable: previousQuantity } }
    ).catch(() => undefined);
    throw err;
  }
}

/**
 * Pure FEFO allocation calculation over an already-sorted list of sellable batches.
 * Never mutates database records.
 */
export function computeFefoAllocation(
  productId: string,
  batches: ReadonlyArray<
    Pick<
      ProductBatchDocument,
      "_id" | "batchNumber" | "expiryDate" | "quantityAvailable"
    >
  >,
  requestedQuantity: number
): FefoAllocationResult {
  let remaining = requestedQuantity;
  const allocations: FefoBatchAllocation[] = [];

  for (const batch of batches) {
    if (remaining <= 0) break;
    if (batch.quantityAvailable <= 0) continue;

    const take = Math.min(batch.quantityAvailable, remaining);
    allocations.push({
      batchId: batch._id.toString(),
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate.toISOString(),
      quantityAllocated: take,
      availableBefore: batch.quantityAvailable,
      availableAfter: batch.quantityAvailable - take,
    });
    remaining -= take;
  }

  const totalAllocated = requestedQuantity - remaining;
  return {
    productId,
    requestedQuantity,
    totalAllocated,
    remainingUnfulfilled: remaining,
    allocations,
  };
}

/**
 * Queries active, non-expired, non-zero batches in FEFO order and computes
 * allocation without mutating database state. Throws INSUFFICIENT_STOCK if
 * requestedQuantity cannot be fulfilled.
 */
export async function allocateFefoBatches(
  rawInput: unknown,
  now: Date = new Date()
): Promise<FefoAllocationResult> {
  const input = fefoAllocationSchema.parse(rawInput);
  const productObjectId = assertValidObjectId(input.productId, "product ID");

  const product = await ProductModel.findById(productObjectId)
    .select("_id isActive")
    .lean();
  if (!product) {
    throw AppError.notFound("Product not found.");
  }
  if (!product.isActive) {
    throw AppError.badRequest("Cannot allocate stock for an inactive product.");
  }

  const cutoff = getIndiaBusinessDayCutoff(now);
  const batches = await ProductBatchModel.find({
    productId: productObjectId,
    isActive: true,
    quantityAvailable: { $gt: 0 },
    expiryDate: { $gt: cutoff },
  })
    .sort({ expiryDate: 1, receivedAt: 1, _id: 1 })
    .lean();

  const result = computeFefoAllocation(
    productObjectId.toString(),
    batches,
    input.requestedQuantity
  );

  if (result.remainingUnfulfilled > 0) {
    throw new AppError(
      `Insufficient non-expired stock. Requested ${input.requestedQuantity}, available ${result.totalAllocated}.`,
      400,
      "INSUFFICIENT_STOCK",
      {
        productId: result.productId,
        requestedQuantity: result.requestedQuantity,
        availableQuantity: result.totalAllocated,
        remainingUnfulfilled: result.remainingUnfulfilled,
        allocations: result.allocations,
      }
    );
  }

  return result;
}

interface PopulatedProductRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  sku: string;
  brand?: string;
}

interface PopulatedBatchRef {
  _id: mongoose.Types.ObjectId;
  batchNumber: string;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 86400 * 1000);
}

export async function getInventoryOverview(now: Date = new Date()) {
  const cutoffToday = getIndiaBusinessDayCutoff(now);
  const cutoffIn30 = addDays(cutoffToday, 30);

  const [
    totalProducts,
    activeProducts,
    activeBatchesCount,
    expiredBatchesCount,
    expiringSoonCount,
    expiredBatchesDocs,
    expiringSoonDocs,
    recentTxDocs,
  ] = await Promise.all([
    ProductModel.countDocuments({}),
    ProductModel.find({ isActive: true })
      .select("name sku brand stock minStockAlert")
      .lean(),
    ProductBatchModel.countDocuments({
      isActive: true,
      quantityAvailable: { $gt: 0 },
    }),
    ProductBatchModel.countDocuments({
      isActive: true,
      quantityAvailable: { $gt: 0 },
      expiryDate: { $lte: cutoffToday },
    }),
    ProductBatchModel.countDocuments({
      isActive: true,
      quantityAvailable: { $gt: 0 },
      expiryDate: { $gt: cutoffToday, $lte: cutoffIn30 },
    }),
    ProductBatchModel.find({
      isActive: true,
      quantityAvailable: { $gt: 0 },
      expiryDate: { $lte: cutoffToday },
    })
      .populate("productId", "name sku brand")
      .sort({ expiryDate: 1 })
      .limit(20),
    ProductBatchModel.find({
      isActive: true,
      quantityAvailable: { $gt: 0 },
      expiryDate: { $gt: cutoffToday, $lte: cutoffIn30 },
    })
      .populate("productId", "name sku brand")
      .sort({ expiryDate: 1 })
      .limit(20),
    InventoryTransactionModel.find({})
      .populate("productId", "name sku")
      .populate("batchId", "batchNumber")
      .sort({ createdAt: -1 })
      .limit(15),
  ]);

  let totalSellableStock = 0;
  const lowStockProducts: Array<{
    id: string;
    sku: string;
    name: string;
    brand: string;
    stock: number;
    minStockAlert: number;
  }> = [];
  const outOfStockProducts: Array<{
    id: string;
    sku: string;
    name: string;
    brand: string;
    stock: number;
    minStockAlert: number;
  }> = [];

  for (const prod of activeProducts) {
    totalSellableStock += prod.stock;
    if (prod.stock <= 0) {
      outOfStockProducts.push({
        id: prod._id.toString(),
        sku: prod.sku,
        name: prod.name,
        brand: prod.brand,
        stock: prod.stock,
        minStockAlert: prod.minStockAlert,
      });
    } else if (prod.stock <= prod.minStockAlert) {
      lowStockProducts.push({
        id: prod._id.toString(),
        sku: prod.sku,
        name: prod.name,
        brand: prod.brand,
        stock: prod.stock,
        minStockAlert: prod.minStockAlert,
      });
    }
  }

  const mapPopulatedBatch = (doc: ProductBatchDocument) => {
    const prod = doc.productId as unknown as PopulatedProductRef | mongoose.Types.ObjectId;
    const isPopulated = prod && typeof prod === "object" && "name" in prod;
    const base = toProductBatchDto(doc);
    return {
      ...base,
      productId: isPopulated ? prod._id.toString() : base.productId,
      ...(isPopulated
        ? { productName: prod.name, productSku: prod.sku, productBrand: prod.brand }
        : {}),
    };
  };

  const mapPopulatedTx = (doc: (typeof recentTxDocs)[number]) => {
    const prod = doc.productId as unknown as PopulatedProductRef | mongoose.Types.ObjectId;
    const batch = doc.batchId as unknown as PopulatedBatchRef | mongoose.Types.ObjectId | null;
    const prodPop = prod && typeof prod === "object" && "name" in prod;
    const batchPop = batch && typeof batch === "object" && "batchNumber" in batch;
    const base = toInventoryTransactionDto(doc);
    return {
      ...base,
      productId: prodPop ? prod._id.toString() : base.productId,
      ...(prodPop ? { productName: prod.name, productSku: prod.sku } : {}),
      batchId: batchPop ? batch._id.toString() : base.batchId,
      ...(batchPop ? { batchNumber: batch.batchNumber } : {}),
    };
  };

  return {
    summary: {
      totalProducts,
      activeProducts: activeProducts.length,
      totalSellableStock,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      activeBatchesCount,
      expiredBatchesCount,
      expiringSoonCount,
    },
    lowStockProducts,
    outOfStockProducts,
    expiredBatches: expiredBatchesDocs.map(mapPopulatedBatch),
    expiringSoonBatches: expiringSoonDocs.map(mapPopulatedBatch),
    recentTransactions: recentTxDocs.map(mapPopulatedTx),
  };
}

export async function listInventoryBatches(
  query: ListBatchesQuery,
  now: Date = new Date()
) {
  const filter: Record<string, unknown> = {};

  if (query.productId) {
    filter.productId = new mongoose.Types.ObjectId(query.productId);
  }
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }

  const cutoffToday = getIndiaBusinessDayCutoff(now);
  const cutoffIn30 = addDays(cutoffToday, 30);
  const cutoffIn60 = addDays(cutoffToday, 60);

  if (query.expiryStatus === "expired") {
    filter.expiryDate = { $lte: cutoffToday };
  } else if (query.expiryStatus === "expiring30") {
    filter.expiryDate = { $gt: cutoffToday, $lte: cutoffIn30 };
  } else if (query.expiryStatus === "expiring60") {
    filter.expiryDate = { $gt: cutoffToday, $lte: cutoffIn60 };
  } else if (query.expiryStatus === "healthy") {
    filter.expiryDate = { $gt: cutoffIn60 };
  }

  if (query.search) {
    const pattern = escapeRegex(query.search);
    const matchingProducts = await ProductModel.find({
      $or: [
        { name: { $regex: pattern, $options: "i" } },
        { sku: { $regex: pattern, $options: "i" } },
      ],
    })
      .select("_id")
      .lean();

    filter.$or = [
      { batchNumber: { $regex: pattern, $options: "i" } },
      ...(matchingProducts.length > 0
        ? [{ productId: { $in: matchingProducts.map((p) => p._id) } }]
        : []),
    ];
  }

  let sortSpec: Record<string, 1 | -1> = { expiryDate: 1, receivedAt: -1 };
  if (query.sort === "expiry-desc") sortSpec = { expiryDate: -1, receivedAt: -1 };
  else if (query.sort === "received-desc") sortSpec = { receivedAt: -1 };
  else if (query.sort === "received-asc") sortSpec = { receivedAt: 1 };

  const skip = (query.page - 1) * query.limit;

  const [total, docs] = await Promise.all([
    ProductBatchModel.countDocuments(filter),
    ProductBatchModel.find(filter)
      .populate("productId", "name sku brand")
      .sort(sortSpec)
      .skip(skip)
      .limit(query.limit),
  ]);

  const batches = docs.map((doc) => {
    const prod = doc.productId as unknown as PopulatedProductRef | mongoose.Types.ObjectId;
    const isPop = prod && typeof prod === "object" && "name" in prod;
    const base = toProductBatchDto(doc);
    return {
      ...base,
      productId: isPop ? prod._id.toString() : base.productId,
      ...(isPop
        ? { productName: prod.name, productSku: prod.sku, productBrand: prod.brand }
        : {}),
    };
  });

  return {
    batches,
    total,
    page: query.page,
    limit: query.limit,
    totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
  };
}

export async function listInventoryTransactions(query: ListTransactionsQuery) {
  const filter: Record<string, unknown> = {};

  if (query.productId) {
    filter.productId = new mongoose.Types.ObjectId(query.productId);
  }
  if (query.batchId) {
    filter.batchId = new mongoose.Types.ObjectId(query.batchId);
  }
  if (query.transactionType) {
    filter.transactionType = query.transactionType;
  }

  if (query.startDate || query.endDate) {
    const createdRange: Record<string, Date> = {};
    if (query.startDate) {
      createdRange.$gte = new Date(`${query.startDate}T00:00:00.000+05:30`);
    }
    if (query.endDate) {
      createdRange.$lte = new Date(`${query.endDate}T23:59:59.999+05:30`);
    }
    filter.createdAt = createdRange;
  }

  const skip = (query.page - 1) * query.limit;

  const [total, docs] = await Promise.all([
    InventoryTransactionModel.countDocuments(filter),
    InventoryTransactionModel.find(filter)
      .populate("productId", "name sku")
      .populate("batchId", "batchNumber")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
  ]);

  const transactions = docs.map((doc) => {
    const prod = doc.productId as unknown as PopulatedProductRef | mongoose.Types.ObjectId;
    const batch = doc.batchId as unknown as PopulatedBatchRef | mongoose.Types.ObjectId | null;
    const prodPop = prod && typeof prod === "object" && "name" in prod;
    const batchPop = batch && typeof batch === "object" && "batchNumber" in batch;
    const base = toInventoryTransactionDto(doc);
    return {
      ...base,
      productId: prodPop ? prod._id.toString() : base.productId,
      ...(prodPop ? { productName: prod.name, productSku: prod.sku } : {}),
      batchId: batchPop ? batch._id.toString() : base.batchId,
      ...(batchPop ? { batchNumber: batch.batchNumber } : {}),
    };
  });

  return {
    transactions,
    total,
    page: query.page,
    limit: query.limit,
    totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
  };
}

export {
  deductFefoStockForOrder,
  restoreOrderBatchStock,
} from "./inventory-order.service.js";
