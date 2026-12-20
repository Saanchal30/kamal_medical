import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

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
const {
  InventoryTransactionModel,
  toInventoryTransactionDto,
} = await import("../src/modules/inventory/inventory-transaction.model.js");
const {
  adjustProductBatchSchema,
  createInventoryTransactionSchema,
  createProductBatchSchema,
} = await import("../src/modules/inventory/inventory.schema.js");
const { ProductBatchModel, toProductBatchDto } = await import(
  "../src/modules/inventory/product-batch.model.js"
);

describe("M4.1: Inventory Data Models & Validation", () => {
  let productId: mongoose.Types.ObjectId;

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
    await Promise.all([
      ProductBatchModel.syncIndexes(),
      InventoryTransactionModel.syncIndexes(),
    ]);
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

    const product = await ProductModel.create({
      sku: "KMS-INV-001",
      name: "Paracetamol 500mg",
      slug: "paracetamol-500mg",
      brand: "CareLab",
      categoryId: category._id,
      description: "Fever and mild pain relief tablets.",
      mrp: 40,
      price: 32,
      imageUrl: "/images/products/medicine-strip.svg",
    });
    productId = product._id;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("creates valid ProductBatch documents with defaults and allows non-unique batchNumbers", async () => {
    const expiry = new Date("2028-06-30T00:00:00.000Z");

    const parsed = createProductBatchSchema.safeParse({
      productId: productId.toString(),
      batchNumber: "B-2026-01",
      expiryDate: "2028-06-30",
      purchasePrice: 18.5,
      quantityReceived: 50,
      notes: "Initial stock batch",
    });
    expect(parsed.success).toBe(true);

    const batch1 = await ProductBatchModel.create({
      productId,
      batchNumber: "B-2026-01",
      expiryDate: expiry,
      purchasePrice: 18.5,
      quantityReceived: 50,
      quantityAvailable: 50,
    });

    // Same batchNumber allowed (matches legacy behaviour)
    const batch2 = await ProductBatchModel.create({
      productId,
      batchNumber: "B-2026-01",
      expiryDate: expiry,
      quantityReceived: 25,
      quantityAvailable: 25,
    });

    expect(batch1.isActive).toBe(true);
    expect(batch1.receivedAt).toBeInstanceOf(Date);
    expect(batch1.createdAt).toBeInstanceOf(Date);
    expect(batch1.updatedAt).toBeInstanceOf(Date);
    expect(batch2.purchasePrice).toBeNull();

    const dto = toProductBatchDto(batch1);
    expect(dto.productId).toBe(productId.toString());
    expect(dto.quantityAvailable).toBe(50);
  });

  it("rejects negative, fractional, invalid expiry date, negative purchasePrice, and missing required fields on ProductBatch", async () => {
    const negativeZod = createProductBatchSchema.safeParse({
      productId: productId.toString(),
      batchNumber: "B-NEG",
      expiryDate: "2028-01-01",
      quantityReceived: -5,
    });
    expect(negativeZod.success).toBe(false);

    const fractionalZod = createProductBatchSchema.safeParse({
      productId: productId.toString(),
      batchNumber: "B-FRAC",
      expiryDate: "2028-01-01",
      quantityReceived: 12.5,
    });
    expect(fractionalZod.success).toBe(false);

    const badDateZod = createProductBatchSchema.safeParse({
      productId: productId.toString(),
      batchNumber: "B-DATE",
      expiryDate: "not-a-valid-date",
      quantityReceived: 10,
    });
    expect(badDateZod.success).toBe(false);

    const negPriceZod = createProductBatchSchema.safeParse({
      productId: productId.toString(),
      batchNumber: "B-PRICE",
      expiryDate: "2028-01-01",
      purchasePrice: -1,
      quantityReceived: 10,
    });
    expect(negPriceZod.success).toBe(false);

    const badObjectId = createProductBatchSchema.safeParse({
      productId: "not-an-object-id",
      batchNumber: "B-ID",
      expiryDate: "2028-01-01",
      quantityReceived: 10,
    });
    expect(badObjectId.success).toBe(false);

    await expect(
      ProductBatchModel.create({
        productId,
        batchNumber: "B-MONGO-NEG",
        expiryDate: new Date("2028-01-01"),
        quantityReceived: -1,
        quantityAvailable: 0,
      })
    ).rejects.toThrow();

    await expect(
      ProductBatchModel.create({
        productId,
        batchNumber: "B-MONGO-FRAC",
        expiryDate: new Date("2028-01-01"),
        quantityReceived: 10,
        quantityAvailable: 4.5,
      })
    ).rejects.toThrow();

    await expect(
      ProductBatchModel.create({
        productId,
        batchNumber: "B-MONGO-BADDATE",
        expiryDate: new Date("invalid"),
        quantityReceived: 10,
        quantityAvailable: 10,
      })
    ).rejects.toThrow();

    await expect(
      ProductBatchModel.create({
        productId,
        // missing batchNumber and expiryDate
        quantityReceived: 10,
        quantityAvailable: 10,
      })
    ).rejects.toThrow();
  });

  it("validates adjustProductBatchSchema constraints", () => {
    expect(
      adjustProductBatchSchema.safeParse({
        batchId: new mongoose.Types.ObjectId().toString(),
        newQuantity: 0,
        reason: "Physical count reconciliation",
      }).success
    ).toBe(true);

    expect(
      adjustProductBatchSchema.safeParse({
        batchId: "bad-id",
        newQuantity: 5,
        reason: "Physical count",
      }).success
    ).toBe(false);

    expect(
      adjustProductBatchSchema.safeParse({
        batchId: new mongoose.Types.ObjectId().toString(),
        newQuantity: 1.5,
        reason: "Fractional test",
      }).success
    ).toBe(false);
  });

  it("creates valid immutable InventoryTransaction records for positive and negative deltas", async () => {
    const batch = await ProductBatchModel.create({
      productId,
      batchNumber: "B-TX-1",
      expiryDate: new Date("2028-05-01"),
      quantityReceived: 30,
      quantityAvailable: 30,
    });

    const validZod = createInventoryTransactionSchema.safeParse({
      productId: productId.toString(),
      batchId: batch._id.toString(),
      transactionType: "ORDER_DEDUCTION",
      previousQuantity: 30,
      quantityDelta: -5,
      newQuantity: 25,
      reason: "Order KMS-20261220-0001 allocation",
      referenceId: "ord-123",
      adminUserId: null,
      adminUserName: "System",
    });
    expect(validZod.success).toBe(true);

    const tx = await InventoryTransactionModel.create({
      productId,
      batchId: batch._id,
      transactionType: "ORDER_DEDUCTION",
      previousQuantity: 30,
      quantityDelta: -5,
      newQuantity: 25,
      reason: "Order KMS-20261220-0001 allocation",
      referenceId: "ord-123",
      adminUserId: null,
      adminUserName: "System",
    });

    expect(tx.createdAt).toBeInstanceOf(Date);
    expect((tx as unknown as { updatedAt?: Date }).updatedAt).toBeUndefined();

    const dto = toInventoryTransactionDto(tx);
    expect(dto.quantityDelta).toBe(-5);
    expect(dto.newQuantity).toBe(25);
    expect(dto.adminUserId).toBeNull();
  });

  it("rejects invalid transaction types, fractional deltas, and invalid quantity arithmetic", async () => {
    const badTypeZod = createInventoryTransactionSchema.safeParse({
      productId: productId.toString(),
      transactionType: "INVALID_TYPE",
      previousQuantity: 10,
      quantityDelta: 5,
      newQuantity: 15,
      reason: "Invalid type test",
    });
    expect(badTypeZod.success).toBe(false);

    const badMathZod = createInventoryTransactionSchema.safeParse({
      productId: productId.toString(),
      transactionType: "ADJUSTMENT",
      previousQuantity: 10,
      quantityDelta: -3,
      newQuantity: 9,
      reason: "Arithmetic mismatch",
    });
    expect(badMathZod.success).toBe(false);

    const fracDeltaZod = createInventoryTransactionSchema.safeParse({
      productId: productId.toString(),
      transactionType: "ADJUSTMENT",
      previousQuantity: 10,
      quantityDelta: -2.5,
      newQuantity: 7.5,
      reason: "Fractional delta",
    });
    expect(fracDeltaZod.success).toBe(false);

    await expect(
      InventoryTransactionModel.create({
        productId,
        transactionType: "INVALID_TYPE",
        previousQuantity: 10,
        quantityDelta: 5,
        newQuantity: 15,
        reason: "Invalid type test",
      })
    ).rejects.toThrow();

    await expect(
      InventoryTransactionModel.create({
        productId,
        transactionType: "ADJUSTMENT",
        previousQuantity: 10,
        quantityDelta: -3,
        newQuantity: 8,
        reason: "Arithmetic mismatch at Mongoose level",
      })
    ).rejects.toThrow("newQuantity must equal previousQuantity + quantityDelta.");
  });

  it("registers required MongoDB indexes on ProductBatch and InventoryTransaction", async () => {
    const batchIndexes = await ProductBatchModel.collection.indexes();
    const batchKeys = batchIndexes.map((idx) => JSON.stringify(idx.key));
    expect(batchKeys).toContain(
      JSON.stringify({ productId: 1, isActive: 1, expiryDate: 1 })
    );
    expect(batchKeys).toContain(JSON.stringify({ expiryDate: 1, isActive: 1 }));

    const txIndexes = await InventoryTransactionModel.collection.indexes();
    const txKeys = txIndexes.map((idx) => JSON.stringify(idx.key));
    expect(txKeys).toContain(JSON.stringify({ productId: 1, createdAt: -1 }));
    expect(txKeys).toContain(JSON.stringify({ batchId: 1, createdAt: -1 }));
    expect(txKeys).toContain(JSON.stringify({ transactionType: 1, createdAt: -1 }));
  });
});
