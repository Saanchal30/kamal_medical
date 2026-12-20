import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "5099",
  MONGODB_URI: "mongodb://127.0.0.1:27017/kamal_medical_mern_test",
  CLIENT_ORIGIN: "http://localhost:5173",
  JWT_SECRET: "test-jwt-secret-must-be-at-least-32-chars-long",
  JWT_EXPIRES_IN: "2h",
  JWT_COOKIE_NAME: "kamal_auth_token",
  LOGIN_RATE_LIMIT_MAX: "50",
  TRUST_PROXY: "1",
});

const { connectDatabase, disconnectDatabase } = await import(
  "../src/config/database.js"
);
const { CategoryModel } = await import(
  "../src/modules/categories/category.model.js"
);
const { ProductModel } = await import("../src/modules/products/product.model.js");
const { InventoryTransactionModel } = await import(
  "../src/modules/inventory/inventory-transaction.model.js"
);
const {
  deductFefoStockForOrder,
  restoreOrderBatchStock,
} = await import("../src/modules/inventory/inventory-order.service.js");
const { ProductBatchModel } = await import(
  "../src/modules/inventory/product-batch.model.js"
);

describe("M5.2: Safe FEFO Order Stock Deduction and Restoration", () => {
  const fixedNow = new Date("2026-12-20T12:00:00.000Z"); // 2026-12-20 17:30 IST
  const dayMs = 86400 * 1000;
  let productId = "";
  const actorId = new mongoose.Types.ObjectId().toString();

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
    await InventoryTransactionModel.syncIndexes();
    await ProductBatchModel.syncIndexes();
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await Promise.all([
      InventoryTransactionModel.deleteMany({}),
      ProductBatchModel.deleteMany({}),
      ProductModel.deleteMany({}),
      CategoryModel.deleteMany({}),
    ]);

    const category = await CategoryModel.create({
      name: "Antibiotics",
      slug: "antibiotics",
      isActive: true,
    });

    const product = await ProductModel.create({
      sku: "AMOX-500",
      name: "Amoxicillin 500mg",
      slug: "amoxicillin-500mg",
      brand: "Kamal Care",
      categoryId: category._id,
      description: "Test capsule",
      mrp: 120,
      price: 100,
      discountPercent: 17,
      gstPercent: 12,
      stock: 0,
      minStockAlert: 10,
      isActive: true,
      imageUrl: "/uploads/products/amox.png",
    });
    productId = product._id.toString();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  async function seedBatch(opts: {
    batchNumber: string;
    expiryOffsetDays: number;
    qty: number;
    isActive?: boolean;
    receivedAt?: Date;
  }) {
    return ProductBatchModel.create({
      productId,
      batchNumber: opts.batchNumber,
      expiryDate: new Date(fixedNow.getTime() + opts.expiryOffsetDays * dayMs),
      quantityReceived: opts.qty,
      quantityAvailable: opts.qty,
      isActive: opts.isActive ?? true,
      receivedAt: opts.receivedAt ?? fixedNow,
    });
  }

  describe("FEFO Deduction", () => {
    it("deducts from a single batch, records ORDER_DEDUCTION, and syncs Product.stock", async () => {
      const batch = await seedBatch({
        batchNumber: "SINGLE-1",
        expiryOffsetDays: 30,
        qty: 12,
      });

      const result = await deductFefoStockForOrder(
        {
          productId,
          quantity: 5,
          orderReference: "ord-single-1",
          orderNumber: "KM-1001",
        },
        { adminUserId: actorId, adminUserName: "Customer A" },
        fixedNow
      );

      expect(result.deductedQuantity).toBe(5);
      expect(result.sellableStock).toBe(7);
      expect(result.allocations).toEqual([
        { batchId: batch._id.toString(), batchNumber: "SINGLE-1", quantity: 5 },
      ]);
      expect(result.transactions).toHaveLength(1);
      expect(result.transactions[0]?.transactionType).toBe("ORDER_DEDUCTION");
      expect(result.transactions[0]?.previousQuantity).toBe(12);
      expect(result.transactions[0]?.quantityDelta).toBe(-5);
      expect(result.transactions[0]?.newQuantity).toBe(7);

      const updatedProd = await ProductModel.findById(productId).lean();
      expect(updatedProd?.stock).toBe(7);
    });

    it("deducts across multiple batches by earliest expiryDate, then receivedAt, excluding expired/inactive/zero batches", async () => {
      // Excluded batches: expired today, inactive, zero available
      await seedBatch({ batchNumber: "EXP-TODAY", expiryOffsetDays: 0, qty: 20 });
      await seedBatch({
        batchNumber: "INACTIVE-B",
        expiryOffsetDays: 5,
        qty: 20,
        isActive: false,
      });
      await seedBatch({ batchNumber: "ZERO-B", expiryOffsetDays: 6, qty: 0 });

      // Eligible batches: same expiry (10d) ordered by receivedAt, then later expiry (20d)
      const sameExpNewer = await seedBatch({
        batchNumber: "SAME-EXP-NEWER",
        expiryOffsetDays: 10,
        qty: 4,
        receivedAt: new Date(fixedNow.getTime() - 1 * dayMs),
      });
      const sameExpOlder = await seedBatch({
        batchNumber: "SAME-EXP-OLDER",
        expiryOffsetDays: 10,
        qty: 4,
        receivedAt: new Date(fixedNow.getTime() - 5 * dayMs),
      });
      const laterBatch = await seedBatch({
        batchNumber: "LATER-20D",
        expiryOffsetDays: 20,
        qty: 10,
      });

      const result = await deductFefoStockForOrder(
        {
          productId,
          quantity: 10,
          orderReference: "ord-multi-1",
        },
        undefined,
        fixedNow
      );

      expect(result.allocations).toEqual([
        {
          batchId: sameExpOlder._id.toString(),
          batchNumber: "SAME-EXP-OLDER",
          quantity: 4,
        },
        {
          batchId: sameExpNewer._id.toString(),
          batchNumber: "SAME-EXP-NEWER",
          quantity: 4,
        },
        {
          batchId: laterBatch._id.toString(),
          batchNumber: "LATER-20D",
          quantity: 2,
        },
      ]);
      expect(result.sellableStock).toBe(8);
    });

    it("rejects insufficient stock without modifying any batches or creating transactions", async () => {
      const b = await seedBatch({
        batchNumber: "SMALL-1",
        expiryOffsetDays: 15,
        qty: 4,
      });

      await expect(
        deductFefoStockForOrder(
          {
            productId,
            quantity: 6,
            orderReference: "ord-insuff",
          },
          undefined,
          fixedNow
        )
      ).rejects.toThrow(/Insufficient non-expired stock/);

      const batchAfter = await ProductBatchModel.findById(b._id).lean();
      expect(batchAfter?.quantityAvailable).toBe(4);
      expect(await InventoryTransactionModel.countDocuments({})).toBe(0);
    });
  });

  describe("Concurrency & Compensation", () => {
    it("prevents negative batch quantities under concurrent deduction attempts", async () => {
      const batch = await seedBatch({
        batchNumber: "RACE-1",
        expiryOffsetDays: 20,
        qty: 6,
      });

      const [r1, r2] = await Promise.allSettled([
        deductFefoStockForOrder(
          { productId, quantity: 4, orderReference: "ord-race-1" },
          undefined,
          fixedNow
        ),
        deductFefoStockForOrder(
          { productId, quantity: 4, orderReference: "ord-race-2" },
          undefined,
          fixedNow
        ),
      ]);

      const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
      const rejected = [r1, r2].filter((r) => r.status === "rejected");
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const batchAfter = await ProductBatchModel.findById(batch._id).lean();
      expect(batchAfter?.quantityAvailable).toBe(2);
      const prodAfter = await ProductModel.findById(productId).lean();
      expect(prodAfter?.stock).toBe(2);
    });

    it("compensates first batch deduction and deletes its transaction if a later batch fails mid-order", async () => {
      const batchA = await seedBatch({
        batchNumber: "COMP-A",
        expiryOffsetDays: 10,
        qty: 4,
      });
      const batchB = await seedBatch({
        batchNumber: "COMP-B",
        expiryOffsetDays: 20,
        qty: 6,
      });

      const origFindOneAndUpdate = ProductBatchModel.findOneAndUpdate.bind(
        ProductBatchModel
      );
      let callCount = 0;
      vi.spyOn(ProductBatchModel, "findOneAndUpdate").mockImplementation(((
        ...args: Parameters<typeof ProductBatchModel.findOneAndUpdate>
      ) => {
        callCount += 1;
        if (callCount === 2) {
          return Promise.resolve(null) as ReturnType<
            typeof ProductBatchModel.findOneAndUpdate
          >;
        }
        return origFindOneAndUpdate(...args);
      }) as typeof ProductBatchModel.findOneAndUpdate);

      await expect(
        deductFefoStockForOrder(
          { productId, quantity: 10, orderReference: "ord-comp-1" },
          undefined,
          fixedNow
        )
      ).rejects.toThrow(/Concurrent stock depletion/);

      const afterA = await ProductBatchModel.findById(batchA._id).lean();
      const afterB = await ProductBatchModel.findById(batchB._id).lean();
      expect(afterA?.quantityAvailable).toBe(4);
      expect(afterB?.quantityAvailable).toBe(6);
      expect(await InventoryTransactionModel.countDocuments({})).toBe(0);
    });

    it("compensates batch deduction if transaction creation fails", async () => {
      const batch = await seedBatch({
        batchNumber: "TX-FAIL-1",
        expiryOffsetDays: 15,
        qty: 10,
      });

      vi.spyOn(InventoryTransactionModel, "create").mockRejectedValueOnce(
        new Error("Simulated transaction write failure")
      );

      await expect(
        deductFefoStockForOrder(
          { productId, quantity: 5, orderReference: "ord-tx-fail" },
          undefined,
          fixedNow
        )
      ).rejects.toThrow("Simulated transaction write failure");

      const after = await ProductBatchModel.findById(batch._id).lean();
      expect(after?.quantityAvailable).toBe(10);
      expect(await InventoryTransactionModel.countDocuments({})).toBe(0);
    });

    it("surfaces COMPENSATION_FAILED explicitly when rollback itself fails", async () => {
      await seedBatch({
        batchNumber: "COMP-FAIL-A",
        expiryOffsetDays: 10,
        qty: 4,
      });
      await seedBatch({
        batchNumber: "COMP-FAIL-B",
        expiryOffsetDays: 20,
        qty: 6,
      });

      const origFindOneAndUpdate = ProductBatchModel.findOneAndUpdate.bind(
        ProductBatchModel
      );
      let callCount = 0;
      vi.spyOn(ProductBatchModel, "findOneAndUpdate").mockImplementation(((
        ...args: Parameters<typeof ProductBatchModel.findOneAndUpdate>
      ) => {
        callCount += 1;
        if (callCount === 2) {
          return Promise.resolve(null) as ReturnType<
            typeof ProductBatchModel.findOneAndUpdate
          >;
        }
        return origFindOneAndUpdate(...args);
      }) as typeof ProductBatchModel.findOneAndUpdate);

      vi.spyOn(ProductBatchModel, "updateOne").mockRejectedValueOnce(
        new Error("Database offline during rollback")
      );

      await expect(
        deductFefoStockForOrder(
          { productId, quantity: 10, orderReference: "ord-comp-err" },
          undefined,
          fixedNow
        )
      ).rejects.toMatchObject({
        code: "COMPENSATION_FAILED",
        statusCode: 500,
      });
    });
  });

  describe("Exact Batch Restoration", () => {
    it("restores quantities to exact original batches, creates ORDER_RESTORE logs, and syncs Product.stock", async () => {
      const b1 = await seedBatch({
        batchNumber: "REST-1",
        expiryOffsetDays: 10,
        qty: 4,
      });
      const b2 = await seedBatch({
        batchNumber: "REST-2",
        expiryOffsetDays: 20,
        qty: 6,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 7, orderReference: "ord-restore-1" },
        { adminUserId: actorId, adminUserName: "Customer" },
        fixedNow
      );
      expect(deduction.sellableStock).toBe(3);

      const restored = await restoreOrderBatchStock(
        {
          productId,
          orderReference: "ord-restore-1",
          allocations: deduction.allocations,
          reason: "Order cancelled by customer",
        },
        { adminUserId: actorId, adminUserName: "Admin" },
        fixedNow
      );

      expect(restored.restoredQuantity).toBe(7);
      expect(restored.sellableStock).toBe(10);
      expect(restored.transactions).toHaveLength(2);
      expect(restored.transactions[0]?.transactionType).toBe("ORDER_RESTORE");
      expect(restored.transactions[0]?.quantityDelta).toBe(4);
      expect(restored.transactions[1]?.quantityDelta).toBe(3);

      const after1 = await ProductBatchModel.findById(b1._id).lean();
      const after2 = await ProductBatchModel.findById(b2._id).lean();
      expect(after1?.quantityAvailable).toBe(4);
      expect(after2?.quantityAvailable).toBe(6);
      const prodAfter = await ProductModel.findById(productId).lean();
      expect(prodAfter?.stock).toBe(10);
    });

    it("rejects repeated and concurrent restoration attempts for the same order allocation", async () => {
      const b1 = await seedBatch({
        batchNumber: "IDEMP-1",
        expiryOffsetDays: 25,
        qty: 10,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 4, orderReference: "ord-idemp-1" },
        undefined,
        fixedNow
      );

      // Concurrent restoration race
      const [r1, r2] = await Promise.allSettled([
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-idemp-1",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        ),
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-idemp-1",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        ),
      ]);

      const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
      const rejected = [r1, r2].filter((r) => r.status === "rejected");
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0]?.reason).toMatchObject({ statusCode: 409 });
      expect(
        await InventoryTransactionModel.countDocuments({
          transactionType: "ORDER_RESTORE",
          referenceId: "ord-idemp-1",
        })
      ).toBe(1);

      // Subsequent sequential repeat must fail with 409
      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-idemp-1",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        )
      ).rejects.toMatchObject({ statusCode: 409 });

      const after = await ProductBatchModel.findById(b1._id).lean();
      expect(after?.quantityAvailable).toBe(10);
    });

    it("rejects missing or invalid batch references safely without mutating stock", async () => {
      const missingBatchId = new mongoose.Types.ObjectId().toString();
      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-missing-batch",
            allocations: [{ batchId: missingBatchId, quantity: 2 }],
          },
          undefined,
          fixedNow
        )
      ).rejects.toMatchObject({ statusCode: 404 });

      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-bad-id",
            allocations: [{ batchId: "invalid-id", quantity: 2 }],
          },
          undefined,
          fixedNow
        )
      ).rejects.toThrow();

      expect(await InventoryTransactionModel.countDocuments({})).toBe(0);
    });

    it("restores a single batch and records the atomic orderRestorations marker", async () => {
      const b1 = await seedBatch({
        batchNumber: "SINGLE-REST-1",
        expiryOffsetDays: 20,
        qty: 8,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 3, orderReference: "ord-single-rest" },
        undefined,
        fixedNow
      );

      const restored = await restoreOrderBatchStock(
        {
          productId,
          orderReference: "ord-single-rest",
          allocations: deduction.allocations,
        },
        undefined,
        fixedNow
      );

      expect(restored.restoredQuantity).toBe(3);
      expect(restored.sellableStock).toBe(8);

      const batchDoc = await ProductBatchModel.findById(b1._id).lean();
      expect(batchDoc?.quantityAvailable).toBe(8);
      expect(batchDoc?.orderRestorations).toHaveLength(1);
      expect(batchDoc?.orderRestorations[0]?.orderReference).toBe("ord-single-rest");
      expect(batchDoc?.orderRestorations[0]?.quantity).toBe(3);
      expect(batchDoc?.orderRestorations[0]?.status).toBe("COMPLETED");
      expect(batchDoc?.orderRestorations[0]?.attemptId).toBeTruthy();
    });

    it("recovers from simulated expired IN_PROGRESS marker before ORDER_RESTORE ledger insert without double-incrementing", async () => {
      const b1 = await seedBatch({
        batchNumber: "CRASH-LEDGER-1",
        expiryOffsetDays: 20,
        qty: 10,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 4, orderReference: "ord-crash-ledger" },
        undefined,
        fixedNow
      );
      expect(deduction.sellableStock).toBe(6);

      // Simulate persisted state if an attempt incremented stock & pushed an
      // IN_PROGRESS lease, then stopped before InventoryTransactionModel.create().
      const expiredLease = new Date(fixedNow.getTime() - 1000);
      await ProductBatchModel.updateOne(
        { _id: b1._id },
        {
          $inc: { quantityAvailable: 4 },
          $push: {
            orderRestorations: {
              orderReference: "ord-crash-ledger",
              quantity: 4,
              status: "IN_PROGRESS",
              attemptId: "crashed-attempt-1",
              leaseExpiresAt: expiredLease,
              restoredAt: expiredLease,
            },
          },
        }
      );

      // Concurrent retries racing on the expired lease: only 1 takes over & repairs
      const [rec1, rec2] = await Promise.allSettled([
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-crash-ledger",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        ),
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-crash-ledger",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        ),
      ]);

      expect([rec1, rec2].filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect([rec1, rec2].filter((r) => r.status === "rejected")).toHaveLength(1);

      const after = await ProductBatchModel.findById(b1._id).lean();
      expect(after?.quantityAvailable).toBe(10);
      expect(after?.orderRestorations[0]?.status).toBe("COMPLETED");
      expect(after?.orderRestorations[0]?.attemptId).not.toBe("crashed-attempt-1");
      expect(
        await InventoryTransactionModel.countDocuments({
          transactionType: "ORDER_RESTORE",
          referenceId: "ord-crash-ledger",
        })
      ).toBe(1);
    });

    it("recovers from simulated interruption after ORDER_RESTORE ledger insert before Product.stock sync", async () => {
      const b1 = await seedBatch({
        batchNumber: "CRASH-SYNC-1",
        expiryOffsetDays: 20,
        qty: 10,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 5, orderReference: "ord-crash-sync" },
        undefined,
        fixedNow
      );

      await ProductBatchModel.updateOne(
        { _id: b1._id },
        {
          $inc: { quantityAvailable: 5 },
          $push: {
            orderRestorations: {
              orderReference: "ord-crash-sync",
              quantity: 5,
              status: "COMPLETED",
              attemptId: "sync-interrupted-attempt",
              leaseExpiresAt: fixedNow,
              restoredAt: fixedNow,
            },
          },
        }
      );
      await InventoryTransactionModel.create({
        productId,
        batchId: b1._id,
        transactionType: "ORDER_RESTORE",
        previousQuantity: 5,
        quantityDelta: 5,
        newQuantity: 10,
        reason: "Order ord-crash-sync cancelled",
        referenceId: "ord-crash-sync",
      });
      // Product.stock is still stale at 5
      expect((await ProductModel.findById(productId).lean())?.stock).toBe(5);

      const recovered = await restoreOrderBatchStock(
        {
          productId,
          orderReference: "ord-crash-sync",
          allocations: deduction.allocations,
        },
        undefined,
        fixedNow
      );

      expect(recovered.sellableStock).toBe(10);
      expect((await ProductModel.findById(productId).lean())?.stock).toBe(10);
      expect((await ProductBatchModel.findById(b1._id).lean())?.quantityAvailable).toBe(10);
      expect(
        await InventoryTransactionModel.countDocuments({
          transactionType: "ORDER_RESTORE",
          referenceId: "ord-crash-sync",
        })
      ).toBe(1);
    });

    it("prevents an older attempt from finalizing or compensating after a newer attempt takes over an expired lease", async () => {
      const b1 = await seedBatch({
        batchNumber: "FENCE-1",
        expiryOffsetDays: 20,
        qty: 10,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 4, orderReference: "ord-fence-1" },
        undefined,
        fixedNow
      );

      // Pause Attempt A right after its initial findOneAndUpdate claim, when it checks
      // ProductBatchModel.exists() before ledger creation, while Attempt B takes over.
      const origExists = ProductBatchModel.exists.bind(ProductBatchModel);
      let takeoverPromise: Promise<unknown> | null = null;

      vi.spyOn(ProductBatchModel, "exists").mockImplementation(((
        filter: Parameters<typeof ProductBatchModel.exists>[0]
      ) => {
        const res = origExists(filter);
        if (
          filter &&
          typeof filter === "object" &&
          "orderRestorations" in filter &&
          !takeoverPromise
        ) {
          // Restore real exists for Attempt B, then run Attempt B after Attempt A's 50ms lease expires
          vi.restoreAllMocks();
          const afterExpiry = new Date(fixedNow.getTime() + 100);
          takeoverPromise = restoreOrderBatchStock(
            {
              productId,
              orderReference: "ord-fence-1",
              allocations: deduction.allocations,
            },
            undefined,
            afterExpiry
          );
          return res.then(async (val) => {
            await takeoverPromise;
            return val;
          });
        }
        return res;
      }) as typeof ProductBatchModel.exists);

      // Attempt A must fail fencing with 409 and MUST NOT roll back Attempt B's work
      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-fence-1",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow,
          { leaseMs: 50 }
        )
      ).rejects.toMatchObject({ statusCode: 409 });

      const batchAfter = await ProductBatchModel.findById(b1._id).lean();
      expect(batchAfter?.quantityAvailable).toBe(10);
      expect(batchAfter?.orderRestorations).toHaveLength(1);
      expect(batchAfter?.orderRestorations[0]?.status).toBe("COMPLETED");
      expect((await ProductModel.findById(productId).lean())?.stock).toBe(10);
      expect(
        await InventoryTransactionModel.countDocuments({
          transactionType: "ORDER_RESTORE",
          referenceId: "ord-fence-1",
        })
      ).toBe(1);
    });

    it("rolls back Batch 1 increment, marker, and transaction on partial multi-batch restoration failure so retry succeeds", async () => {
      const b1 = await seedBatch({
        batchNumber: "PART-R1",
        expiryOffsetDays: 10,
        qty: 4,
      });
      const b2 = await seedBatch({
        batchNumber: "PART-R2",
        expiryOffsetDays: 20,
        qty: 6,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 7, orderReference: "ord-part-restore" },
        undefined,
        fixedNow
      );

      const origCreate = InventoryTransactionModel.create.bind(
        InventoryTransactionModel
      );
      let createCount = 0;
      vi.spyOn(InventoryTransactionModel, "create").mockImplementation(((
        ...args: Parameters<typeof InventoryTransactionModel.create>
      ) => {
        createCount += 1;
        if (createCount === 2) {
          return Promise.reject(new Error("Simulated failure on Batch 2 ledger"));
        }
        return origCreate(...args);
      }) as typeof InventoryTransactionModel.create);

      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-part-restore",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        )
      ).rejects.toThrow("Simulated failure on Batch 2 ledger");

      vi.restoreAllMocks();

      // Batch 1 must be rolled back (qty 0, no marker) and Batch 2 untouched (qty 3)
      const afterFail1 = await ProductBatchModel.findById(b1._id).lean();
      const afterFail2 = await ProductBatchModel.findById(b2._id).lean();
      expect(afterFail1?.quantityAvailable).toBe(0);
      expect(afterFail1?.orderRestorations).toHaveLength(0);
      expect(afterFail2?.quantityAvailable).toBe(3);
      expect(
        await InventoryTransactionModel.countDocuments({
          transactionType: "ORDER_RESTORE",
        })
      ).toBe(0);

      // Retry now succeeds cleanly
      const retried = await restoreOrderBatchStock(
        {
          productId,
          orderReference: "ord-part-restore",
          allocations: deduction.allocations,
        },
        undefined,
        fixedNow
      );
      expect(retried.sellableStock).toBe(10);
    });

    it("surfaces COMPENSATION_FAILED when restoration rollback matchedCount is 0", async () => {
      await seedBatch({
        batchNumber: "ROLLBACK-ZERO-1",
        expiryOffsetDays: 20,
        qty: 10,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 4, orderReference: "ord-rb-zero" },
        undefined,
        fixedNow
      );

      vi.spyOn(InventoryTransactionModel, "create").mockRejectedValueOnce(
        new Error("Ledger write failure")
      );
      vi.spyOn(ProductBatchModel, "updateOne").mockResolvedValueOnce({
        acknowledged: true,
        matchedCount: 0,
        modifiedCount: 0,
        upsertedCount: 0,
        upsertedId: null,
      });

      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-rb-zero",
            allocations: deduction.allocations,
          },
          undefined,
          fixedNow
        )
      ).rejects.toMatchObject({
        code: "COMPENSATION_FAILED",
        statusCode: 500,
      });
    });

    it("rejects conflicting restoration quantity for the same order and batch reference", async () => {
      await seedBatch({
        batchNumber: "CONFLICT-QTY-1",
        expiryOffsetDays: 20,
        qty: 10,
      });

      const deduction = await deductFefoStockForOrder(
        { productId, quantity: 4, orderReference: "ord-qty-conflict" },
        undefined,
        fixedNow
      );

      await restoreOrderBatchStock(
        {
          productId,
          orderReference: "ord-qty-conflict",
          allocations: deduction.allocations,
        },
        undefined,
        fixedNow
      );

      await expect(
        restoreOrderBatchStock(
          {
            productId,
            orderReference: "ord-qty-conflict",
            allocations: [{ batchId: deduction.allocations[0]!.batchId, quantity: 2 }],
          },
          undefined,
          fixedNow
        )
      ).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringMatching(/Conflicting restoration quantity/),
      });
    });
  });
});
