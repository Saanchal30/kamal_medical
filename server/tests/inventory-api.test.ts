import mongoose from "mongoose";
import request from "supertest";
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

const { createApp } = await import("../src/app.js");
const { connectDatabase, disconnectDatabase } = await import(
  "../src/config/database.js"
);
const { UserModel } = await import("../src/modules/auth/user.model.js");
const { CategoryModel } = await import(
  "../src/modules/categories/category.model.js"
);
const { InventoryTransactionModel } = await import(
  "../src/modules/inventory/inventory-transaction.model.js"
);
const { ProductBatchModel } = await import(
  "../src/modules/inventory/product-batch.model.js"
);
const { ProductModel } = await import("../src/modules/products/product.model.js");

describe("M4.3: Inventory Admin APIs", () => {
  const app = createApp();
  let adminCookie = "";
  let customerCookie = "";
  let productAId = "";
  let productBId = "";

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
      UserModel.deleteMany({}),
    ]);

    await request(app).post("/api/auth/register").send({
      name: "Inventory Admin",
      email: "inv-admin@example.com",
      password: "AdminPassword123!",
    });
    await UserModel.updateOne(
      { email: "inv-admin@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "inv-admin@example.com",
      password: "AdminPassword123!",
    });
    adminCookie = adminLogin.headers["set-cookie"]![0];

    const custReg = await request(app).post("/api/auth/register").send({
      name: "Inventory Customer",
      email: "inv-customer@example.com",
      password: "CustPassword123!",
    });
    customerCookie = custReg.headers["set-cookie"]![0];

    const category = await CategoryModel.create({
      name: "Medicines",
      slug: "medicines",
    });

    const prodA = await ProductModel.create({
      sku: "INV-A-001",
      name: "Paracetamol 500mg",
      slug: "paracetamol-500mg",
      brand: "CareLab",
      categoryId: category._id,
      description: "Pain and fever tablets.",
      mrp: 40,
      price: 32,
      minStockAlert: 10,
      imageUrl: "/images/products/medicine-strip.svg",
    });
    const prodB = await ProductModel.create({
      sku: "INV-B-002",
      name: "Vitamin D3 Softgels",
      slug: "vitamin-d3-softgels",
      brand: "SunVita",
      categoryId: category._id,
      description: "Vitamin D3 supplement.",
      mrp: 200,
      price: 160,
      minStockAlert: 10,
      imageUrl: "/images/products/vitamin-bottle.svg",
    });
    productAId = prodA._id.toString();
    productBId = prodB._id.toString();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("blocks unauthenticated (401) and non-admin customer (403) access on all inventory endpoints", async () => {
    const unauthCalls = await Promise.all([
      request(app).get("/api/admin/inventory"),
      request(app).get("/api/admin/inventory/batches"),
      request(app).get("/api/admin/inventory/transactions"),
      request(app).post("/api/admin/inventory/batches").send({}),
      request(app)
        .patch(`/api/admin/inventory/batches/${new mongoose.Types.ObjectId()}/adjust`)
        .send({}),
    ]);
    for (const res of unauthCalls) {
      expect(res.status).toBe(401);
    }

    const custCalls = await Promise.all([
      request(app).get("/api/admin/inventory").set("Cookie", customerCookie),
      request(app)
        .get("/api/admin/inventory/batches")
        .set("Cookie", customerCookie),
      request(app)
        .get("/api/admin/inventory/transactions")
        .set("Cookie", customerCookie),
      request(app)
        .post("/api/admin/inventory/batches")
        .set("Cookie", customerCookie)
        .send({}),
      request(app)
        .patch(`/api/admin/inventory/batches/${new mongoose.Types.ObjectId()}/adjust`)
        .set("Cookie", customerCookie)
        .send({}),
    ]);
    for (const res of custCalls) {
      expect(res.status).toBe(403);
    }
  });

  it("performs stock-in, batch adjustment, concurrent conflict, and updates overview", async () => {
    const stockInRes = await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productAId,
        batchNumber: "B-2028-01",
        expiryDate: "2028-06-30",
        quantityReceived: 25,
        purchasePrice: 18,
        notes: "Distributor delivery #42",
      });

    expect(stockInRes.status).toBe(201);
    expect(stockInRes.body.success).toBe(true);
    expect(stockInRes.body.data.batch.batchNumber).toBe("B-2028-01");
    expect(stockInRes.body.data.batch.purchasePrice).toBe(18);
    expect(stockInRes.body.data.sellableStock).toBe(25);
    const batchId = stockInRes.body.data.batch.id;

    // Adjust down to 8 (triggers low-stock threshold <= 10)
    const adjustRes = await request(app)
      .patch(`/api/admin/inventory/batches/${batchId}/adjust`)
      .set("Cookie", adminCookie)
      .send({
        newQuantity: 8,
        expectedPreviousQuantity: 25,
        reason: "Physical count reconciliation",
      });

    expect(adjustRes.status).toBe(200);
    expect(adjustRes.body.data.batch.quantityAvailable).toBe(8);
    expect(adjustRes.body.data.transaction.transactionType).toBe("STOCK_OUT");
    expect(adjustRes.body.data.transaction.quantityDelta).toBe(-17);
    expect(adjustRes.body.data.transaction.adminUserName).toBe("Inventory Admin");
    expect(adjustRes.body.data.sellableStock).toBe(8);

    // Concurrent adjustment conflict with stale expectedPreviousQuantity
    const conflictRes = await request(app)
      .patch(`/api/admin/inventory/batches/${batchId}/adjust`)
      .set("Cookie", adminCookie)
      .send({
        newQuantity: 5,
        expectedPreviousQuantity: 25,
        reason: "Stale client attempt",
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe("CONFLICT");

    // Overview check
    const overviewRes = await request(app)
      .get("/api/admin/inventory")
      .set("Cookie", adminCookie);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary).toMatchObject({
      totalProducts: 2,
      activeProducts: 2,
      totalSellableStock: 8,
      lowStockCount: 1,
      outOfStockCount: 1,
      activeBatchesCount: 1,
      expiredBatchesCount: 0,
    });
    expect(overviewRes.body.data.lowStockProducts[0].sku).toBe("INV-A-001");
    expect(overviewRes.body.data.outOfStockProducts[0].sku).toBe("INV-B-002");
    expect(overviewRes.body.data.recentTransactions).toHaveLength(2);
  });

  it("supports batch listing, filtering, search, sorting, and pagination", async () => {
    await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productAId,
        batchNumber: "PARA-LATE",
        expiryDate: "2028-12-01",
        quantityReceived: 20,
      });
    await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productBId,
        batchNumber: "VIT-SOON",
        expiryDate: new Date(Date.now() + 10 * 86400 * 1000)
          .toISOString()
          .slice(0, 10),
        quantityReceived: 15,
      });
    await ProductBatchModel.create({
      productId: productAId,
      batchNumber: "PARA-EXPIRED",
      expiryDate: new Date("2025-01-01T00:00:00.000Z"),
      quantityReceived: 10,
      quantityAvailable: 10,
      isActive: true,
    });

    const page1 = await request(app)
      .get("/api/admin/inventory/batches?sort=expiry-asc&page=1&limit=2")
      .set("Cookie", adminCookie);
    expect(page1.status).toBe(200);
    expect(page1.body.data.total).toBe(3);
    expect(page1.body.data.totalPages).toBe(2);
    expect(page1.body.data.batches[0].batchNumber).toBe("PARA-EXPIRED");
    expect(page1.body.data.batches[0].productName).toBe("Paracetamol 500mg");

    const searchByProduct = await request(app)
      .get("/api/admin/inventory/batches?search=Vitamin")
      .set("Cookie", adminCookie);
    expect(searchByProduct.status).toBe(200);
    expect(searchByProduct.body.data.batches).toHaveLength(1);
    expect(searchByProduct.body.data.batches[0].batchNumber).toBe("VIT-SOON");

    const expiredOnly = await request(app)
      .get("/api/admin/inventory/batches?expiryStatus=expired")
      .set("Cookie", adminCookie);
    expect(expiredOnly.status).toBe(200);
    expect(expiredOnly.body.data.batches).toHaveLength(1);
    expect(expiredOnly.body.data.batches[0].batchNumber).toBe("PARA-EXPIRED");

    const expiring30 = await request(app)
      .get("/api/admin/inventory/batches?expiryStatus=expiring30")
      .set("Cookie", adminCookie);
    expect(expiring30.status).toBe(200);
    expect(expiring30.body.data.batches).toHaveLength(1);
    expect(expiring30.body.data.batches[0].batchNumber).toBe("VIT-SOON");
  });

  it("supports transaction history filtering by product, batch, type, date range, and pagination", async () => {
    const b1 = await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productAId,
        batchNumber: "TX-B1",
        expiryDate: "2028-05-01",
        quantityReceived: 30,
      });
    const batch1Id = b1.body.data.batch.id;

    await request(app)
      .patch(`/api/admin/inventory/batches/${batch1Id}/adjust`)
      .set("Cookie", adminCookie)
      .send({ newQuantity: 35, reason: "Recount surplus" });

    await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productBId,
        batchNumber: "TX-B2",
        expiryDate: "2028-06-01",
        quantityReceived: 12,
      });

    const todayIst = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(new Date());

    const adjOnly = await request(app)
      .get(
        `/api/admin/inventory/transactions?productId=${productAId}&batchId=${batch1Id}&transactionType=ADJUSTMENT&startDate=${todayIst}&endDate=${todayIst}`
      )
      .set("Cookie", adminCookie);

    expect(adjOnly.status).toBe(200);
    expect(adjOnly.body.data.total).toBe(1);
    expect(adjOnly.body.data.transactions[0]).toMatchObject({
      transactionType: "ADJUSTMENT",
      quantityDelta: 5,
      productName: "Paracetamol 500mg",
      batchNumber: "TX-B1",
    });

    const paged = await request(app)
      .get("/api/admin/inventory/transactions?page=1&limit=2")
      .set("Cookie", adminCookie);
    expect(paged.status).toBe(200);
    expect(paged.body.data.total).toBe(3);
    expect(paged.body.data.totalPages).toBe(2);
    expect(paged.body.data.transactions).toHaveLength(2);
    // Latest first -> TX-B2 STOCK_IN
    expect(paged.body.data.transactions[0].batchNumber).toBe("TX-B2");
  });

  it("validates ObjectIds, payloads, and returns 404 for missing products or batches", async () => {
    const missingProd = await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: new mongoose.Types.ObjectId().toString(),
        batchNumber: "B-404",
        expiryDate: "2028-05-01",
        quantityReceived: 10,
      });
    expect(missingProd.status).toBe(404);

    const missingBatch = await request(app)
      .patch(
        `/api/admin/inventory/batches/${new mongoose.Types.ObjectId().toString()}/adjust`
      )
      .set("Cookie", adminCookie)
      .send({ newQuantity: 5, reason: "Missing batch" });
    expect(missingBatch.status).toBe(404);

    const badId = await request(app)
      .patch("/api/admin/inventory/batches/not-an-id/adjust")
      .set("Cookie", adminCookie)
      .send({ newQuantity: 5, reason: "Bad id" });
    expect(badId.status).toBe(400);

    const badQty = await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productAId,
        batchNumber: "B-FRAC",
        expiryDate: "2028-05-01",
        quantityReceived: 1.5,
      });
    expect(badQty.status).toBe(400);

    const badFilter = await request(app)
      .get("/api/admin/inventory/transactions?startDate=invalid-date")
      .set("Cookie", adminCookie);
    expect(badFilter.status).toBe(400);
  });
});
