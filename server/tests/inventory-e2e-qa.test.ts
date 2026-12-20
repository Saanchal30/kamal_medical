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

describe("M4.6: Inventory E2E Integration Workflow & Regression QA", () => {
  const app = createApp();
  let adminCookie = "";
  let customerCookie = "";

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
      name: "QA Admin",
      email: "qa-admin@example.com",
      password: "AdminPassword123!",
    });
    await UserModel.updateOne(
      { email: "qa-admin@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "qa-admin@example.com",
      password: "AdminPassword123!",
    });
    adminCookie = adminLogin.headers["set-cookie"]?.[0] ?? "";

    await request(app).post("/api/auth/register").send({
      name: "QA Customer",
      email: "qa-customer@example.com",
      password: "CustomerPassword123!",
    });
    const custLogin = await request(app).post("/api/auth/login").send({
      email: "qa-customer@example.com",
      password: "CustomerPassword123!",
    });
    customerCookie = custLogin.headers["set-cookie"]?.[0] ?? "";
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("executes the complete 10-step inventory workflow end-to-end", async () => {
    // 1. Create active category & product
    const catRes = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "QA Pain Relief" });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.id as string;

    const prodRes = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "QA-DOLO-650",
        name: "QA Dolo 650",
        brand: "Micro Labs",
        categoryId,
        description: "Pain relief tablet",
        mrp: 35,
        price: 30,
        purchasePrice: 18,
        gstPercent: 12,
        minStockAlert: 10,
        imageUrl: "/uploads/products/qa-dolo.png",
      });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.body.data.product.id as string;
    const productSlug = prodRes.body.data.product.slug as string;

    // 2. Record stock-in for a batch expiring in 15 days + a second batch in 45 days
    const in15Days = new Date(Date.now() + 15 * 86400 * 1000).toISOString();
    const in45Days = new Date(Date.now() + 45 * 86400 * 1000).toISOString();

    const stockIn1 = await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId,
        batchNumber: "QA-BATCH-15D",
        expiryDate: in15Days,
        quantityReceived: 15,
        purchasePrice: 18.5,
      });
    expect(stockIn1.status).toBe(201);
    expect(stockIn1.body.data.sellableStock).toBe(15);
    const batch1Id = stockIn1.body.data.batch.id as string;

    // 3. Confirm Product.stock updates & public API hides purchasePrice
    const pubProd = await request(app).get(`/api/products/slug/${productSlug}`);
    expect(pubProd.status).toBe(200);
    expect(pubProd.body.data.product.stock).toBe(15);
    expect(pubProd.body.data.product.purchasePrice).toBeUndefined();

    // 4. Verify batch appears in batch management
    const batchesRes = await request(app)
      .get(`/api/admin/inventory/batches?productId=${productId}`)
      .set("Cookie", adminCookie);
    expect(batchesRes.status).toBe(200);
    expect(batchesRes.body.data.total).toBe(1);
    expect(batchesRes.body.data.batches[0].batchNumber).toBe("QA-BATCH-15D");
    expect(batchesRes.body.data.batches[0].purchasePrice).toBe(18.5);

    // 5. Adjust quantity down to 8 (crosses minStockAlert=10 -> LOW_STOCK)
    const adjLow = await request(app)
      .patch(`/api/admin/inventory/batches/${batch1Id}/adjust`)
      .set("Cookie", adminCookie)
      .send({
        newQuantity: 8,
        expectedPreviousQuantity: 15,
        reason: "QA partial dispatch",
      });
    expect(adjLow.status).toBe(200);
    expect(adjLow.body.data.sellableStock).toBe(8);

    // 7 & 8. Verify LOW_STOCK + EXPIRING_SOON alerts
    const alertsLow = await request(app)
      .get("/api/admin/inventory/alerts")
      .set("Cookie", adminCookie);
    expect(alertsLow.status).toBe(200);
    expect(alertsLow.body.data.counts.LOW_STOCK).toBe(1);
    expect(alertsLow.body.data.counts.EXPIRING_SOON).toBe(1);

    // 9. Stale adjustment with expectedPreviousQuantity=15 must return 409
    const staleAdj = await request(app)
      .patch(`/api/admin/inventory/batches/${batch1Id}/adjust`)
      .set("Cookie", adminCookie)
      .send({
        newQuantity: 5,
        expectedPreviousQuantity: 15,
        reason: "Stale client retry",
      });
    expect(staleAdj.status).toBe(409);

    // Adjust to 0 -> OUT_OF_STOCK alert, then add 45d batch -> EXPIRING_MEDIUM
    const adjZero = await request(app)
      .patch(`/api/admin/inventory/batches/${batch1Id}/adjust`)
      .set("Cookie", adminCookie)
      .send({
        newQuantity: 0,
        expectedPreviousQuantity: 8,
        reason: "Cleared remaining units",
      });
    expect(adjZero.status).toBe(200);
    expect(adjZero.body.data.sellableStock).toBe(0);

    const alertsOos = await request(app)
      .get("/api/admin/inventory/alerts?type=OUT_OF_STOCK")
      .set("Cookie", adminCookie);
    expect(alertsOos.status).toBe(200);
    expect(alertsOos.body.data.counts.OUT_OF_STOCK).toBe(1);

    const stockIn2 = await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId,
        batchNumber: "QA-BATCH-45D",
        expiryDate: in45Days,
        quantityReceived: 20,
      });
    expect(stockIn2.status).toBe(201);

    const alertsMed = await request(app)
      .get("/api/admin/inventory/alerts?type=EXPIRING_MEDIUM")
      .set("Cookie", adminCookie);
    expect(alertsMed.status).toBe(200);
    expect(alertsMed.body.data.counts.EXPIRING_MEDIUM).toBe(1);

    // 6. Verify transaction ledger has all 4 immutable entries
    const txRes = await request(app)
      .get(`/api/admin/inventory/transactions?productId=${productId}`)
      .set("Cookie", adminCookie);
    expect(txRes.status).toBe(200);
    expect(txRes.body.data.total).toBe(4);

    // 10. Customer & unauthenticated blocked on admin inventory endpoints
    const custDenied = await request(app)
      .get("/api/admin/inventory/alerts")
      .set("Cookie", customerCookie);
    expect(custDenied.status).toBe(403);

    const unauthDenied = await request(app).get("/api/admin/inventory");
    expect(unauthDenied.status).toBe(401);
  });
});
