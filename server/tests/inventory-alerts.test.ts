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
const { getInventoryAlerts } = await import(
  "../src/modules/inventory/inventory-alerts.service.js"
);

describe("M4.5: Inventory Alerts & Notifications", () => {
  const app = createApp();
  let adminCookie = "";
  let customerCookie = "";
  let categoryId = "";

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
      name: "Alerts Admin",
      email: "alerts-admin@example.com",
      password: "AdminPassword123!",
    });
    await UserModel.updateOne(
      { email: "alerts-admin@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "alerts-admin@example.com",
      password: "AdminPassword123!",
    });
    adminCookie = adminLogin.headers["set-cookie"]?.[0] ?? "";

    await request(app).post("/api/auth/register").send({
      name: "Alerts Customer",
      email: "alerts-customer@example.com",
      password: "CustomerPassword123!",
    });
    const custLogin = await request(app).post("/api/auth/login").send({
      email: "alerts-customer@example.com",
      password: "CustomerPassword123!",
    });
    customerCookie = custLogin.headers["set-cookie"]?.[0] ?? "";

    const category = await CategoryModel.create({
      name: "General Tablets",
      slug: "general-tablets",
      isActive: true,
    });
    categoryId = category._id.toString();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  async function createProduct(overrides: {
    sku: string;
    name: string;
    slug: string;
    minStockAlert?: number;
    stock?: number;
    isActive?: boolean;
  }) {
    return ProductModel.create({
      sku: overrides.sku,
      name: overrides.name,
      slug: overrides.slug,
      brand: "Kamal",
      categoryId,
      description: "Test medicine",
      mrp: 100,
      price: 90,
      discountPercent: 10,
      gstPercent: 12,
      stock: overrides.stock ?? 0,
      minStockAlert: overrides.minStockAlert ?? 10,
      isActive: overrides.isActive ?? true,
      imageUrl: "/uploads/products/test.png",
    });
  }

  it("requires authentication and ADMIN role on GET /api/admin/inventory/alerts", async () => {
    const unauth = await request(app).get("/api/admin/inventory/alerts");
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get("/api/admin/inventory/alerts")
      .set("Cookie", customerCookie);
    expect(forbidden.status).toBe(403);
  });

  it("calculates all 5 alert types, excludes inactive products/batches, and keeps GET read-only", async () => {
    const now = new Date();
    const dayMs = 86400 * 1000;

    // 1. Out of stock product (has only expired + inactive batches)
    const prodOut = await createProduct({
      sku: "OUT-01",
      name: "OutOfStock Med",
      slug: "out-of-stock-med",
      minStockAlert: 10,
      stock: 99, // intentionally stale to prove GET doesn't rely on or mutate Product.stock
    });
    await ProductBatchModel.create([
      {
        productId: prodOut._id,
        batchNumber: "EXP-01",
        expiryDate: new Date(now.getTime() - 2 * dayMs),
        quantityReceived: 15,
        quantityAvailable: 15,
        isActive: true,
      },
      {
        productId: prodOut._id,
        batchNumber: "INACT-01",
        expiryDate: new Date(now.getTime() + 90 * dayMs),
        quantityReceived: 50,
        quantityAvailable: 50,
        isActive: false,
      },
    ]);

    // 2. Low stock product with EXPIRING_SOON (10d) and EXPIRING_MEDIUM (45d) batches
    const prodLow = await createProduct({
      sku: "LOW-01",
      name: "LowStock Med",
      slug: "low-stock-med",
      minStockAlert: 15,
      stock: 8,
    });
    await ProductBatchModel.create([
      {
        productId: prodLow._id,
        batchNumber: "SOON-10",
        expiryDate: new Date(now.getTime() + 10 * dayMs),
        quantityReceived: 5,
        quantityAvailable: 5,
        isActive: true,
      },
      {
        productId: prodLow._id,
        batchNumber: "MED-45",
        expiryDate: new Date(now.getTime() + 45 * dayMs),
        quantityReceived: 3,
        quantityAvailable: 3,
        isActive: true,
      },
    ]);

    // 3. Healthy product (> minStockAlert, expiry > 60d) -> 0 alerts
    const prodHealthy = await createProduct({
      sku: "HLTH-01",
      name: "Healthy Med",
      slug: "healthy-med",
      minStockAlert: 5,
      stock: 25,
    });
    await ProductBatchModel.create({
      productId: prodHealthy._id,
      batchNumber: "HLTH-90",
      expiryDate: new Date(now.getTime() + 90 * dayMs),
      quantityReceived: 25,
      quantityAvailable: 25,
      isActive: true,
    });

    // 4. Inactive product with expired & empty stock -> 0 alerts
    const prodInactive = await createProduct({
      sku: "INACT-P",
      name: "Archived Med",
      slug: "archived-med",
      minStockAlert: 10,
      stock: 0,
      isActive: false,
    });
    await ProductBatchModel.create({
      productId: prodInactive._id,
      batchNumber: "ARCH-EXP",
      expiryDate: new Date(now.getTime() - 5 * dayMs),
      quantityReceived: 10,
      quantityAvailable: 10,
      isActive: true,
    });

    const txCountBefore = await InventoryTransactionModel.countDocuments({});

    const res = await request(app)
      .get("/api/admin/inventory/alerts")
      .set("Cookie", adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.counts).toEqual({
      total: 5,
      OUT_OF_STOCK: 1,
      LOW_STOCK: 1,
      EXPIRING_SOON: 1,
      EXPIRING_MEDIUM: 1,
      EXPIRED: 1,
    });

    const alertIds = res.body.data.alerts.map((a: { id: string }) => a.id);
    expect(new Set(alertIds).size).toBe(alertIds.length);

    // Verify GET did not mutate Product.stock or create transactions
    const prodOutAfter = await ProductModel.findById(prodOut._id).lean();
    expect(prodOutAfter?.stock).toBe(99);
    expect(await InventoryTransactionModel.countDocuments({})).toBe(txCountBefore);
  });

  it("handles IST expiry boundaries accurately (today expired, 30d soon, 31-60d medium)", async () => {
    const prod = await createProduct({
      sku: "IST-01",
      name: "IST Boundary Med",
      slug: "ist-boundary-med",
      minStockAlert: 1,
      stock: 40,
    });

    // Reference time: 2026-06-15 10:00 IST -> cutoffToday = 2026-06-15T23:59:59.999+05:30
    const nowIst = new Date("2026-06-15T10:00:00.000+05:30");

    await ProductBatchModel.create([
      {
        productId: prod._id,
        batchNumber: "TODAY-IST",
        expiryDate: new Date("2026-06-15T23:59:59.999+05:30"),
        quantityReceived: 10,
        quantityAvailable: 10,
        isActive: true,
      },
      {
        productId: prod._id,
        batchNumber: "DAY-30",
        expiryDate: new Date("2026-07-15T23:59:59.999+05:30"),
        quantityReceived: 10,
        quantityAvailable: 10,
        isActive: true,
      },
      {
        productId: prod._id,
        batchNumber: "DAY-31",
        expiryDate: new Date("2026-07-16T23:59:59.999+05:30"),
        quantityReceived: 10,
        quantityAvailable: 10,
        isActive: true,
      },
      {
        productId: prod._id,
        batchNumber: "DAY-61",
        expiryDate: new Date("2026-08-15T23:59:59.999+05:30"),
        quantityReceived: 10,
        quantityAvailable: 10,
        isActive: true,
      },
    ]);

    const result = await getInventoryAlerts({ page: 1, limit: 20 }, nowIst);

    expect(result.counts).toEqual({
      total: 3,
      OUT_OF_STOCK: 0,
      LOW_STOCK: 0,
      EXPIRING_SOON: 1,
      EXPIRING_MEDIUM: 1,
      EXPIRED: 1,
    });

    const byBatch = new Map(
      result.alerts.map((a) => [a.batchNumber, a.type])
    );
    expect(byBatch.get("TODAY-IST")).toBe("EXPIRED");
    expect(byBatch.get("DAY-30")).toBe("EXPIRING_SOON");
    expect(byBatch.get("DAY-31")).toBe("EXPIRING_MEDIUM");
    expect(byBatch.has("DAY-61")).toBe(false);
  });

  it("supports filtering by alert type and pagination while preserving exact counts", async () => {
    for (let i = 1; i <= 3; i += 1) {
      await createProduct({
        sku: `OOS-${i}`,
        name: `OOS Product ${i}`,
        slug: `oos-product-${i}`,
        minStockAlert: 5,
        stock: 0,
      });
    }
    const lowProd = await createProduct({
      sku: "LOW-ONLY",
      name: "Low Product",
      slug: "low-product",
      minStockAlert: 10,
      stock: 4,
    });
    await ProductBatchModel.create({
      productId: lowProd._id,
      batchNumber: "SAFE-BATCH",
      expiryDate: new Date(Date.now() + 120 * 86400 * 1000),
      quantityReceived: 4,
      quantityAvailable: 4,
      isActive: true,
    });

    const page1 = await request(app)
      .get("/api/admin/inventory/alerts?type=OUT_OF_STOCK&page=1&limit=2")
      .set("Cookie", adminCookie);

    expect(page1.status).toBe(200);
    expect(page1.body.data.alerts).toHaveLength(2);
    expect(page1.body.data.filteredTotal).toBe(3);
    expect(page1.body.data.totalPages).toBe(2);
    expect(page1.body.data.counts).toEqual({
      total: 4,
      OUT_OF_STOCK: 3,
      LOW_STOCK: 1,
      EXPIRING_SOON: 0,
      EXPIRING_MEDIUM: 0,
      EXPIRED: 0,
    });

    const page2 = await request(app)
      .get("/api/admin/inventory/alerts?type=OUT_OF_STOCK&page=2&limit=2")
      .set("Cookie", adminCookie);

    expect(page2.status).toBe(200);
    expect(page2.body.data.alerts).toHaveLength(1);
    expect(page2.body.data.alerts[0].type).toBe("OUT_OF_STOCK");
  });
});
