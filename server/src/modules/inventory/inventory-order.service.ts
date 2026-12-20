import crypto from "node:crypto";
import mongoose from "mongoose";
import { AppError } from "../../utils/appError.js";
import { ProductModel } from "../products/product.model.js";
import {
  InventoryTransactionModel,
  toInventoryTransactionDto,
} from "./inventory-transaction.model.js";
import { getIndiaBusinessDayCutoff } from "./inventory.date.js";
import {
  orderStockDeductionSchema,
  orderStockRestoreSchema,
} from "./inventory.schema.js";
import {
  allocateFefoBatches,
  syncProductSellableStock,
} from "./inventory.service.js";
import type {
  InventoryActor,
  InventoryTransactionDto,
  OrderBatchDeductionItem,
  OrderStockDeductionResult,
  OrderStockRestoreResult,
} from "./inventory.types.js";
import { ProductBatchModel } from "./product-batch.model.js";

function toActorIds(actor?: InventoryActor) {
  const adminUserId =
    actor?.adminUserId && mongoose.isValidObjectId(actor.adminUserId)
      ? new mongoose.Types.ObjectId(actor.adminUserId)
      : null;
  const adminUserName = actor?.adminUserName?.trim() || null;
  return { adminUserId, adminUserName };
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

/**
 * Deducts stock for an order item in FEFO order using conditional atomic updates.
 * If any batch deduction or transaction write fails mid-operation, compensates
 * prior deductions and deletes created transaction logs, surfacing any
 * compensation failure explicitly.
 */
export async function deductFefoStockForOrder(
  rawInput: unknown,
  actor?: InventoryActor,
  now: Date = new Date()
): Promise<OrderStockDeductionResult> {
  const input = orderStockDeductionSchema.parse(rawInput);
  const productObjectId = new mongoose.Types.ObjectId(input.productId);
  const cutoff = getIndiaBusinessDayCutoff(now);

  const plan = await allocateFefoBatches(
    {
      productId: input.productId,
      requestedQuantity: input.quantity,
    },
    now
  );

  const { adminUserId, adminUserName } = toActorIds(actor);
  const reasonLabel = input.orderNumber
    ? `Order ${input.orderNumber} allocation`
    : `Order ${input.orderReference} allocation`;

  const completedDeductions: Array<{
    batchId: mongoose.Types.ObjectId;
    quantity: number;
  }> = [];
  const createdTxIds: mongoose.Types.ObjectId[] = [];
  const allocations: OrderBatchDeductionItem[] = [];
  const transactions: InventoryTransactionDto[] = [];

  try {
    for (const step of plan.allocations) {
      const batchObjectId = new mongoose.Types.ObjectId(step.batchId);
      const updatedBatch = await ProductBatchModel.findOneAndUpdate(
        {
          _id: batchObjectId,
          productId: productObjectId,
          isActive: true,
          expiryDate: { $gt: cutoff },
          quantityAvailable: { $gte: step.quantityAllocated },
        },
        { $inc: { quantityAvailable: -step.quantityAllocated } },
        { new: true }
      );

      if (!updatedBatch) {
        throw AppError.conflict(
          `Concurrent stock depletion detected on batch ${step.batchNumber}. Please retry.`
        );
      }

      completedDeductions.push({
        batchId: batchObjectId,
        quantity: step.quantityAllocated,
      });

      const newQty = updatedBatch.quantityAvailable;
      const prevQty = newQty + step.quantityAllocated;

      const tx = await InventoryTransactionModel.create({
        productId: productObjectId,
        batchId: batchObjectId,
        transactionType: "ORDER_DEDUCTION",
        previousQuantity: prevQty,
        quantityDelta: -step.quantityAllocated,
        newQuantity: newQty,
        reason: reasonLabel,
        referenceId: input.orderReference,
        adminUserId,
        adminUserName,
      });

      createdTxIds.push(tx._id);
      allocations.push({
        batchId: batchObjectId.toString(),
        batchNumber: step.batchNumber,
        quantity: step.quantityAllocated,
      });
      transactions.push(toInventoryTransactionDto(tx));
    }

    const sellableStock = await syncProductSellableStock(input.productId, now);

    return {
      productId: input.productId,
      requestedQuantity: input.quantity,
      deductedQuantity: plan.totalAllocated,
      allocations,
      transactions,
      sellableStock,
    };
  } catch (originalErr) {
    const compensationErrors: string[] = [];

    for (const txId of [...createdTxIds].reverse()) {
      try {
        await InventoryTransactionModel.deleteOne({ _id: txId });
      } catch (compErr) {
        compensationErrors.push(
          `Failed to delete transaction ${txId.toString()}: ${
            compErr instanceof Error ? compErr.message : String(compErr)
          }`
        );
      }
    }

    for (const ded of [...completedDeductions].reverse()) {
      try {
        const res = await ProductBatchModel.updateOne(
          { _id: ded.batchId },
          { $inc: { quantityAvailable: ded.quantity } }
        );
        if (res.matchedCount === 0) {
          compensationErrors.push(
            `Batch ${ded.batchId.toString()} missing during deduction rollback.`
          );
        }
      } catch (compErr) {
        compensationErrors.push(
          `Failed to restore batch ${ded.batchId.toString()}: ${
            compErr instanceof Error ? compErr.message : String(compErr)
          }`
        );
      }
    }

    if (completedDeductions.length > 0) {
      try {
        await syncProductSellableStock(input.productId, now);
      } catch (compErr) {
        compensationErrors.push(
          `Failed to re-sync product stock: ${
            compErr instanceof Error ? compErr.message : String(compErr)
          }`
        );
      }
    }

    if (compensationErrors.length > 0) {
      throw new AppError(
        "Order stock deduction failed and compensation was incomplete.",
        500,
        "COMPENSATION_FAILED",
        {
          originalError:
            originalErr instanceof Error
              ? originalErr.message
              : String(originalErr),
          compensationErrors,
        }
      );
    }

    throw originalErr;
  }
}

const DEFAULT_RESTORATION_LEASE_MS = 30_000;

/**
 * Restores exact batch quantities for a cancelled order using fenced per-batch
 * restoration leases (`attemptId`, `status: IN_PROGRESS | COMPLETED`, `leaseExpiresAt`).
 * Combines the initial increment and `IN_PROGRESS` claim in one atomic MongoDB update,
 * allows newer retries to take over expired leases without double-incrementing,
 * fences ledger writes, finalization, and rollback on `attemptId`, and surfaces
 * `COMPENSATION_FAILED` if an owned rollback fails.
 */
export async function restoreOrderBatchStock(
  rawInput: unknown,
  actor?: InventoryActor,
  now: Date = new Date(),
  options?: { leaseMs?: number }
): Promise<OrderStockRestoreResult> {
  const input = orderStockRestoreSchema.parse(rawInput);
  const productObjectId = new mongoose.Types.ObjectId(input.productId);
  const leaseMs = Math.max(1, options?.leaseMs ?? DEFAULT_RESTORATION_LEASE_MS);
  const leaseExpiresAt = new Date(now.getTime() + leaseMs);
  const attemptId = crypto.randomUUID();

  const productExists = await ProductModel.exists({ _id: productObjectId });
  if (!productExists) {
    throw AppError.notFound("Product not found.");
  }

  // Consolidate any duplicate batchId entries in input to prevent false self-conflicts
  const mergedByBatch = new Map<string, number>();
  for (const alloc of input.allocations) {
    mergedByBatch.set(
      alloc.batchId,
      (mergedByBatch.get(alloc.batchId) ?? 0) + alloc.quantity
    );
  }

  const batchIds = [...mergedByBatch.keys()];
  const batchObjectIds = batchIds.map((id) => new mongoose.Types.ObjectId(id));

  const batches = await ProductBatchModel.find({
    _id: { $in: batchObjectIds },
    productId: productObjectId,
  })
    .select("_id batchNumber")
    .lean();

  const batchNumberMap = new Map(
    batches.map((b) => [b._id.toString(), b.batchNumber])
  );

  for (const batchId of batchIds) {
    if (!batchNumberMap.has(batchId)) {
      throw AppError.notFound(
        `Referenced batch ${batchId} not found for this product.`
      );
    }
  }

  const { adminUserId, adminUserName } = toActorIds(actor);
  const reasonLabel =
    input.reason?.trim() || `Order ${input.orderReference} cancelled`;

  const completedRestores: Array<{
    batchId: mongoose.Types.ObjectId;
    quantity: number;
    orderReference: string;
    attemptId: string;
    createdTxId: mongoose.Types.ObjectId | null;
  }> = [];
  const ownedBatchIdsForFinalization: mongoose.Types.ObjectId[] = [];
  const allocations: OrderBatchDeductionItem[] = [];
  const transactions: InventoryTransactionDto[] = [];
  let restoredQuantity = 0;
  let appliedAnyIncrement = false;
  let repairedAnyLedger = false;
  let finalizedAny = false;

  try {
    for (const [batchId, qty] of mergedByBatch.entries()) {
      const batchObjectId = new mongoose.Types.ObjectId(batchId);

      // 1. Try initial atomic claim: increment quantityAvailable AND push IN_PROGRESS lease
      const initialClaim = await ProductBatchModel.findOneAndUpdate(
        {
          _id: batchObjectId,
          productId: productObjectId,
          "orderRestorations.orderReference": { $ne: input.orderReference },
        },
        {
          $inc: { quantityAvailable: qty },
          $push: {
            orderRestorations: {
              orderReference: input.orderReference,
              quantity: qty,
              status: "IN_PROGRESS",
              attemptId,
              leaseExpiresAt,
              restoredAt: now,
            },
          },
        },
        { new: true }
      );

      let activeBatchDoc = initialClaim;
      let ownsInProgressLease = Boolean(initialClaim);

      if (initialClaim) {
        appliedAnyIncrement = true;
        completedRestores.push({
          batchId: batchObjectId,
          quantity: qty,
          orderReference: input.orderReference,
          attemptId,
          createdTxId: null,
        });
      } else {
        // 2. Marker already exists (or batch missing) — inspect state
        const existingBatch = await ProductBatchModel.findOne({
          _id: batchObjectId,
          productId: productObjectId,
        });

        if (!existingBatch) {
          throw AppError.notFound(
            `Referenced batch ${batchId} not found for this product.`
          );
        }

        const marker = existingBatch.orderRestorations?.find(
          (r) => r.orderReference === input.orderReference
        );
        if (!marker) {
          throw AppError.conflict(
            `Batch ${existingBatch.batchNumber} could not be updated concurrently.`
          );
        }

        if (marker.quantity !== qty) {
          throw AppError.conflict(
            `Conflicting restoration quantity for order ${input.orderReference} on batch ${existingBatch.batchNumber}: expected ${marker.quantity}, received ${qty}.`
          );
        }

        if (marker.status === "IN_PROGRESS") {
          if (marker.leaseExpiresAt.getTime() > now.getTime()) {
            throw AppError.conflict(
              "Order restoration is currently in progress."
            );
          }

          // Lease expired — fenced atomic takeover without re-incrementing stock
          const takenOver = await ProductBatchModel.findOneAndUpdate(
            {
              _id: batchObjectId,
              productId: productObjectId,
              orderRestorations: {
                $elemMatch: {
                  orderReference: input.orderReference,
                  status: "IN_PROGRESS",
                  attemptId: marker.attemptId,
                  leaseExpiresAt: { $lte: now },
                },
              },
            },
            {
              $set: {
                "orderRestorations.$.attemptId": attemptId,
                "orderRestorations.$.leaseExpiresAt": leaseExpiresAt,
                "orderRestorations.$.restoredAt": now,
              },
            },
            { new: true }
          );

          if (!takenOver) {
            throw AppError.conflict(
              "Restoration lease was already claimed by another attempt."
            );
          }

          activeBatchDoc = takenOver;
          ownsInProgressLease = true;
        } else {
          // status === "COMPLETED"
          activeBatchDoc = existingBatch;
          ownsInProgressLease = false;
        }
      }

      if (!activeBatchDoc) {
        throw AppError.notFound(
          `Referenced batch ${batchId} could not be loaded.`
        );
      }

      // 3. Verify ledger entry (fenced on attemptId when IN_PROGRESS)
      if (ownsInProgressLease) {
        const stillOwns = await ProductBatchModel.exists({
          _id: batchObjectId,
          orderRestorations: {
            $elemMatch: {
              orderReference: input.orderReference,
              status: "IN_PROGRESS",
              attemptId,
            },
          },
        });
        if (!stillOwns) {
          throw AppError.conflict(
            "Restoration ownership was lost to a newer attempt."
          );
        }
      }

      let tx = await InventoryTransactionModel.findOne({
        transactionType: "ORDER_RESTORE",
        referenceId: input.orderReference,
        batchId: batchObjectId,
      });

      if (!tx) {
        const newQty = activeBatchDoc.quantityAvailable;
        const prevQty = newQty >= qty ? newQty - qty : 0;
        const ledgerNewQty = prevQty + qty;

        try {
          tx = await InventoryTransactionModel.create({
            productId: productObjectId,
            batchId: batchObjectId,
            transactionType: "ORDER_RESTORE",
            previousQuantity: prevQty,
            quantityDelta: qty,
            newQuantity: ledgerNewQty,
            reason: reasonLabel,
            referenceId: input.orderReference,
            adminUserId,
            adminUserName,
          });
          repairedAnyLedger = !initialClaim;
          const ownedEntry = completedRestores.find(
            (r) => r.batchId.equals(batchObjectId) && r.attemptId === attemptId
          );
          if (ownedEntry) {
            ownedEntry.createdTxId = tx._id;
          }
        } catch (txErr) {
          if (isMongoDuplicateKeyError(txErr)) {
            const existingConcurrentTx = await InventoryTransactionModel.findOne({
              transactionType: "ORDER_RESTORE",
              referenceId: input.orderReference,
              batchId: batchObjectId,
            });
            if (!existingConcurrentTx) {
              throw AppError.conflict(
                "Concurrent duplicate restoration detected for this order batch."
              );
            }
            tx = existingConcurrentTx;
          } else {
            throw txErr;
          }
        }
      }

      if (ownsInProgressLease) {
        ownedBatchIdsForFinalization.push(batchObjectId);
      }

      restoredQuantity += qty;
      allocations.push({
        batchId,
        batchNumber: batchNumberMap.get(batchId) ?? activeBatchDoc.batchNumber,
        quantity: qty,
      });
      transactions.push(toInventoryTransactionDto(tx));
    }

    // 4. Fenced finalization from IN_PROGRESS -> COMPLETED across all owned batches
    for (const batchObjectId of ownedBatchIdsForFinalization) {
      const finalized = await ProductBatchModel.findOneAndUpdate(
        {
          _id: batchObjectId,
          productId: productObjectId,
          orderRestorations: {
            $elemMatch: {
              orderReference: input.orderReference,
              status: "IN_PROGRESS",
              attemptId,
            },
          },
        },
        {
          $set: {
            "orderRestorations.$.status": "COMPLETED",
          },
        },
        { new: true }
      );

      if (!finalized) {
        throw AppError.conflict(
          "Restoration ownership was lost before finalization."
        );
      }
      finalizedAny = true;
    }

    const preSyncProduct = await ProductModel.findById(productObjectId)
      .select("stock")
      .lean();
    const syncedStock = await syncProductSellableStock(input.productId, now);
    const stockWasOutOfSync =
      preSyncProduct !== null && preSyncProduct.stock !== syncedStock;

    if (
      !appliedAnyIncrement &&
      !repairedAnyLedger &&
      !finalizedAny &&
      !stockWasOutOfSync
    ) {
      throw AppError.conflict(
        "Stock for this order allocation has already been restored."
      );
    }

    return {
      productId: input.productId,
      orderReference: input.orderReference,
      restoredQuantity,
      allocations,
      transactions,
      sellableStock: syncedStock,
    };
  } catch (originalErr) {
    const compensationErrors: string[] = [];
    let rolledBackAny = false;

    for (const rest of [...completedRestores].reverse()) {
      try {
        // Fenced rollback: only roll back if THIS attempt still owns IN_PROGRESS
        const rollbackRes = await ProductBatchModel.updateOne(
          {
            _id: rest.batchId,
            quantityAvailable: { $gte: rest.quantity },
            orderRestorations: {
              $elemMatch: {
                orderReference: rest.orderReference,
                status: "IN_PROGRESS",
                attemptId: rest.attemptId,
              },
            },
          },
          {
            $inc: { quantityAvailable: -rest.quantity },
            $pull: {
              orderRestorations: {
                orderReference: rest.orderReference,
                attemptId: rest.attemptId,
              },
            },
          }
        );

        if (rollbackRes.matchedCount === 1) {
          rolledBackAny = true;
          if (rest.createdTxId) {
            try {
              await InventoryTransactionModel.deleteOne({
                _id: rest.createdTxId,
              });
            } catch (txDelErr) {
              compensationErrors.push(
                `Failed to delete restore transaction ${rest.createdTxId.toString()}: ${
                  txDelErr instanceof Error ? txDelErr.message : String(txDelErr)
                }`
              );
            }
          }
        } else {
          // Check whether ownership was lost to a newer attempt vs stock consumed
          const currentBatch = await ProductBatchModel.findById(rest.batchId)
            .select("orderRestorations")
            .lean();
          const currentMarker = currentBatch?.orderRestorations?.find(
            (r) => r.orderReference === rest.orderReference
          );
          const stillOwned =
            currentMarker !== undefined &&
            currentMarker.attemptId === rest.attemptId &&
            currentMarker.status === "IN_PROGRESS";

          if (stillOwned) {
            compensationErrors.push(
              `Failed to roll back restored batch ${rest.batchId.toString()} (matchedCount=0; stock may have been concurrently consumed).`
            );
          }
        }
      } catch (compErr) {
        compensationErrors.push(
          `Failed to roll back restored batch ${rest.batchId.toString()}: ${
            compErr instanceof Error ? compErr.message : String(compErr)
          }`
        );
      }
    }

    if (rolledBackAny) {
      try {
        await syncProductSellableStock(input.productId, now);
      } catch (compErr) {
        compensationErrors.push(
          `Failed to re-sync product stock: ${
            compErr instanceof Error ? compErr.message : String(compErr)
          }`
        );
      }
    }

    if (compensationErrors.length > 0) {
      throw new AppError(
        "Order stock restoration failed and compensation was incomplete.",
        500,
        "COMPENSATION_FAILED",
        {
          originalError:
            originalErr instanceof Error
              ? originalErr.message
              : String(originalErr),
          compensationErrors,
        }
      );
    }

    throw originalErr;
  }
}
