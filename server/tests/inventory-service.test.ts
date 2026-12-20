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
  getIndiaBusinessDateString,
  isBatchSellable,
} = await import("../src/modules/inventory/inventory.date.js");
const {
  adjustBatchStock,
  allocateFefoBatches,
  receiveStockBatch,
  syncProductSellableStock,
} = await import("../src/modules/inventory/inventory.service.js");
const { ProductBatchModel } = await import(
  "../src/modules/inventory/product-batch.model.js"
);

describe("M4.2: Inventory Business Logic & Services", () => {
  let productId: string;
  let inactiveProductId: string;
  const fixedNow = new Date("2026-12-20T12:00:00.000Z"); // 2026-12-20 17:30 IST

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
  });

  beforeEach(async () => {
    await Promise.all([
      InventoryTransactionModel.deleteMany({}),
      ProductBatchModel.deleteMany({}),
      ProductModel.deleteMany({}),
      CategoryModel.deleteMany({}),
    ]);

    const category = await CategoryModel.create({
      name: "Medicines",
      slug: "medicines",
    });

    const activeProd = await ProductModel.create({
      sku: "KMS-SVC-001",
      name: "Paracetamol 500mg",
      slug: "paracetamol-500mg",
      brand: "CareLab",
      categoryId: category._id,
      description: "Fever and pain relief tablets.",
      mrp: 40,
      price: 32,
      imageUrl: "/images/products/medicine-strip.svg",
    });
    productId = activeProd._id.toString();

    const inactiveProd = await ProductModel.create({
      sku: "KMS-SVC-INACT",
      name: "Archived Syrup",
      slug: "archived-syrup",
      brand: "CareLab",
      categoryId: category._id,
      description: "Inactive product for test.",
      mrp: 100,
      price: 80,
      isActive: false,
      imageUrl: "/images/products/syrup-bottle.svg",
    });
    inactiveProductId = inactiveProd._id.toString();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("enforces India (IST) business-date expiry boundary consistently", () => {
    // fixedNow = 2026-12-20 17:30 IST
    expect(getIndiaBusinessDateString(fixedNow)).toBe("2026-12-20");

    // Expiring today (2026-12-20) -> NOT sellable
    expect(isBatchSellable(new Date("2026-12-20T00:00:00.000Z"), fixedNow)).toBe(false);
    // Expiring at 23:59:59 IST today -> NOT sellable
    expect(isBatchSellable(new Date("2026-12-20T18:29:59.999Z"), fixedNow)).toBe(false);
    // Expiring tomorrow (2026-12-21) -> sellable
    expect(isBatchSellable(new Date("2026-12-21T00:00:00.000Z"), fixedNow)).toBe(true);
  });

  it("syncProductSellableStock excludes expired, inactive, and zero-quantity batches", async () => {
    await ProductBatchModel.insertMany([
      {
        productId,
        batchNumber: "SELLABLE-1",
        expiryDate: new Date("2027-03-01T00:00:00.000Z"),
        quantityReceived: 40,
        quantityAvailable: 25,
        isActive: true,
      },
      {
        productId,
        batchNumber: "SELLABLE-2",
        expiryDate: new Date("2027-06-01T00:00:00.000Z"),
        quantityReceived: 20,
        quantityAvailable: 15,
        isActive: true,
      },
      {
        productId,
        batchNumber: "EXPIRED-TODAY",
        expiryDate: new Date("2026-12-20T00:00:00.000Z"),
        quantityReceived: 50,
        quantityAvailable: 50,
        isActive: true,
      },
      {
        productId,
        batchNumber: "INACTIVE-BATCH",
        expiryDate: new Date("2027-08-01T00:00:00.000Z"),
        quantityReceived: 30,
        quantityAvailable: 30,
        isActive: false,
      },
      {
        productId,
        batchNumber: "ZERO-BATCH",
        expiryDate: new Date("2027-09-01T00:00:00.000Z"),
        quantityReceived: 10,
        quantityAvailable: 0,
        isActive: true,
      },
    ]);

    const synced = await syncProductSellableStock(productId, fixedNow);
    expect(synced).toBe(40);

    const updatedProd = await ProductModel.findById(productId).lean();
    expect(updatedProd?.stock).toBe(40);
  });

  it("receives new stock, logs STOCK_IN transaction, and syncs Product.stock", async () => {
    const adminId = new mongoose.Types.ObjectId().toString();
    const res = await receiveStockBatch(
      {
        productId,
        batchNumber: "B-2027-A",
        expiryDate: "2027-05-15",
        quantityReceived: 60,
        purchasePrice: 19.5,
        notes: "Invoice #INV-101",
      },
      { adminUserId: adminId, adminUserName: "Prakash Vaya" },
      fixedNow
    );

    expect(res.batch.quantityReceived).toBe(60);
    expect(res.batch.quantityAvailable).toBe(60);
    expect(res.transaction.transactionType).toBe("STOCK_IN");
    expect(res.transaction.previousQuantity).toBe(0);
    expect(res.transaction.quantityDelta).toBe(60);
    expect(res.transaction.newQuantity).toBe(60);
    expect(res.sellableStock).toBe(60);

    const prod = await ProductModel.findById(productId).lean();
    expect(prod?.stock).toBe(60);
  });

  it("rejects invalid stock-in requests and compensates if transaction creation fails", async () => {
    await expect(
      receiveStockBatch(
        {
          productId: new mongoose.Types.ObjectId().toString(),
          batchNumber: "B-MISSING",
          expiryDate: "2027-05-15",
          quantityReceived: 10,
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("Product not found.");

    await expect(
      receiveStockBatch(
        {
          productId: inactiveProductId,
          batchNumber: "B-INACT",
          expiryDate: "2027-05-15",
          quantityReceived: 10,
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("inactive product");

    await expect(
      receiveStockBatch(
        {
          productId,
          batchNumber: "B-EXP",
          expiryDate: "2026-12-20",
          quantityReceived: 10,
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("strictly after today's India business date");

    await expect(
      receiveStockBatch(
        {
          productId,
          batchNumber: "B-ZERO",
          expiryDate: "2027-05-15",
          quantityReceived: 0,
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow();

    // Simulate failure during transaction write -> created batch must be rolled back
    const spy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockRejectedValueOnce(new Error("Simulated tx failure"));

    await expect(
      receiveStockBatch(
        {
          productId,
          batchNumber: "B-ROLLBACK",
          expiryDate: "2027-05-15",
          quantityReceived: 25,
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("Simulated tx failure");

    spy.mockRestore();

    expect(await ProductBatchModel.countDocuments({ productId })).toBe(0);
    const prod = await ProductModel.findById(productId).lean();
    expect(prod?.stock).toBe(0);
  });

  it("adjusts batch quantities (ADJUSTMENT & STOCK_OUT), logs transactions, and prevents inconsistent state", async () => {
    const stocked = await receiveStockBatch(
      {
        productId,
        batchNumber: "B-ADJ-1",
        expiryDate: "2027-06-01",
        quantityReceived: 30,
      },
      undefined,
      fixedNow
    );

    const inc = await adjustBatchStock(
      {
        batchId: stocked.batch.id,
        newQuantity: 45,
        expectedPreviousQuantity: 30,
        reason: "Found extra sealed strip during audit",
      },
      { adminUserName: "Auditor" },
      fixedNow
    );
    expect(inc.transaction.transactionType).toBe("ADJUSTMENT");
    expect(inc.transaction.previousQuantity).toBe(30);
    expect(inc.transaction.quantityDelta).toBe(15);
    expect(inc.transaction.newQuantity).toBe(45);
    expect(inc.sellableStock).toBe(45);

    const dec = await adjustBatchStock(
      {
        batchId: stocked.batch.id,
        newQuantity: 40,
        reason: "Damaged strip removed",
      },
      { adminUserName: "Auditor" },
      fixedNow
    );
    expect(dec.transaction.transactionType).toBe("STOCK_OUT");
    expect(dec.transaction.previousQuantity).toBe(45);
    expect(dec.transaction.quantityDelta).toBe(-5);
    expect(dec.transaction.newQuantity).toBe(40);
    expect(dec.sellableStock).toBe(40);

    // Invalid adjustments
    await expect(
      adjustBatchStock({
        batchId: stocked.batch.id,
        newQuantity: -2,
        reason: "Negative check",
      })
    ).rejects.toThrow();

    await expect(
      adjustBatchStock({
        batchId: new mongoose.Types.ObjectId().toString(),
        newQuantity: 10,
        reason: "Missing batch",
      })
    ).rejects.toThrow("Product batch not found.");

    // Inactive batch rejection
    await ProductBatchModel.updateOne(
      { _id: stocked.batch.id },
      { $set: { isActive: false } }
    );
    await expect(
      adjustBatchStock({
        batchId: stocked.batch.id,
        newQuantity: 35,
        reason: "Adjust inactive",
      })
    ).rejects.toThrow("inactive batch");

    // Re-activate & simulate tx failure -> batch quantity must roll back to 40
    await ProductBatchModel.updateOne(
      { _id: stocked.batch.id },
      { $set: { isActive: true } }
    );
    const txSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockRejectedValueOnce(new Error("Tx write error"));

    await expect(
      adjustBatchStock(
        {
          batchId: stocked.batch.id,
          newQuantity: 12,
          reason: "Should rollback",
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("Tx write error");
    txSpy.mockRestore();

    const batchAfterRollback = await ProductBatchModel.findById(
      stocked.batch.id
    ).lean();
    expect(batchAfterRollback?.quantityAvailable).toBe(40);
  });

  it("detects concurrent modifications during batch adjustment", async () => {
    const stocked = await receiveStockBatch(
      {
        productId,
        batchNumber: "B-CONC-1",
        expiryDate: "2027-07-01",
        quantityReceived: 20,
      },
      undefined,
      fixedNow
    );

    // Stale expectedPreviousQuantity
    await expect(
      adjustBatchStock(
        {
          batchId: stocked.batch.id,
          newQuantity: 15,
          expectedPreviousQuantity: 18,
          reason: "Stale client expectation",
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("modified concurrently");

    // Simulate race condition where findOneAndUpdate returns null
    const raceSpy = vi
      .spyOn(ProductBatchModel, "findOneAndUpdate")
      .mockResolvedValueOnce(null);

    await expect(
      adjustBatchStock(
        {
          batchId: stocked.batch.id,
          newQuantity: 10,
          reason: "Simulated concurrent write",
        },
        undefined,
        fixedNow
      )
    ).rejects.toThrow("Concurrent modification detected");

    raceSpy.mockRestore();
  });

  it("computes pure FEFO allocation across multiple batches without mutating DB and throws on insufficient stock", async () => {
    const bLater = await ProductBatchModel.create({
      productId,
      batchNumber: "B-LATER",
      expiryDate: new Date("2027-10-01T00:00:00.000Z"),
      quantityReceived: 30,
      quantityAvailable: 30,
      isActive: true,
    });
    const bEarliest = await ProductBatchModel.create({
      productId,
      batchNumber: "B-EARLIEST",
      expiryDate: new Date("2027-02-01T00:00:00.000Z"),
      quantityReceived: 10,
      quantityAvailable: 10,
      isActive: true,
    });
    // Expired batch should be ignored by FEFO
    await ProductBatchModel.create({
      productId,
      batchNumber: "B-EXPIRED",
      expiryDate: new Date("2026-12-19T00:00:00.000Z"),
      quantityReceived: 100,
      quantityAvailable: 100,
      isActive: true,
    });

    const allocation = await allocateFefoBatches(
      { productId, requestedQuantity: 25 },
      fixedNow
    );

    expect(allocation.totalAllocated).toBe(25);
    expect(allocation.remainingUnfulfilled).toBe(0);
    expect(allocation.allocations).toHaveLength(2);
    expect(allocation.allocations[0]).toMatchObject({
      batchId: bEarliest._id.toString(),
      batchNumber: "B-EARLIEST",
      quantityAllocated: 10,
      availableBefore: 10,
      availableAfter: 0,
    });
    expect(allocation.allocations[1]).toMatchObject({
      batchId: bLater._id.toString(),
      batchNumber: "B-LATER",
      quantityAllocated: 15,
      availableBefore: 30,
      availableAfter: 15,
    });

    // Verify FEFO allocation is pure (no DB mutation)
    const earliestCheck = await ProductBatchModel.findById(bEarliest._id).lean();
    const laterCheck = await ProductBatchModel.findById(bLater._id).lean();
    expect(earliestCheck?.quantityAvailable).toBe(10);
    expect(laterCheck?.quantityAvailable).toBe(30);

    // Insufficient stock error
    await expect(
      allocateFefoBatches({ productId, requestedQuantity: 50 }, fixedNow)
    ).rejects.toThrow("Insufficient non-expired stock");
  });

  it("propagates database errors cleanly in syncProductSellableStock", async () => {
    const spy = vi
      .spyOn(ProductBatchModel, "aggregate")
      .mockRejectedValueOnce(new Error("Simulated aggregation failure"));

    await expect(syncProductSellableStock(productId, fixedNow)).rejects.toThrow(
      "Simulated aggregation failure"
    );

    spy.mockRestore();
  });
});
