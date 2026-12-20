import mongoose from "mongoose";
import request from "supertest";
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
const { OrderModel } = await import("../src/modules/orders/order.model.js");
const { ProductModel } = await import("../src/modules/products/product.model.js");
const { StoreSettingsModel } = await import(
  "../src/modules/settings/settings.model.js"
);

describe("Order Management APIs & Reliability", () => {
  const app = createApp();
  let adminCookie = "";
  let customer1Cookie = "";
  let customer2Cookie = "";
  let productAId = "";
  let productBId = "";
  let inactiveProductId = "";

  const futureExpiry1 = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
  const futureExpiry2 = new Date(Date.now() + 90 * 86400 * 1000).toISOString();

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
    await Promise.all([
      OrderModel.syncIndexes(),
      ProductBatchModel.syncIndexes(),
      InventoryTransactionModel.syncIndexes(),
      StoreSettingsModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await Promise.all([
      OrderModel.deleteMany({}),
      InventoryTransactionModel.deleteMany({}),
      ProductBatchModel.deleteMany({}),
      ProductModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      StoreSettingsModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);

    await request(app).post("/api/auth/register").send({
      name: "Order Admin",
      email: "order-admin@example.com",
      password: "AdminPassword123!",
    });
    await UserModel.updateOne(
      { email: "order-admin@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "order-admin@example.com",
      password: "AdminPassword123!",
    });
    adminCookie = adminLogin.headers["set-cookie"]?.[0] ?? "";

    await request(app).post("/api/auth/register").send({
      name: "Customer One",
      email: "cust1@example.com",
      password: "CustomerPassword123!",
    });
    const cust1Login = await request(app).post("/api/auth/login").send({
      email: "cust1@example.com",
      password: "CustomerPassword123!",
    });
    customer1Cookie = cust1Login.headers["set-cookie"]?.[0] ?? "";

    await request(app).post("/api/auth/register").send({
      name: "Customer Two",
      email: "cust2@example.com",
      password: "CustomerPassword123!",
    });
    const cust2Login = await request(app).post("/api/auth/login").send({
      email: "cust2@example.com",
      password: "CustomerPassword123!",
    });
    customer2Cookie = cust2Login.headers["set-cookie"]?.[0] ?? "";

    const cat = await CategoryModel.create({
      name: "Tablets",
      slug: "tablets",
      isActive: true,
    });

    const prodA = await ProductModel.create({
      sku: "ORD-A",
      name: "Medicine A",
      slug: "medicine-a",
      brand: "Kamal",
      categoryId: cat._id,
      description: "Medicine A description",
      mrp: 120,
      price: 100,
      discountPercent: 17,
      gstPercent: 12,
      stock: 0,
      minStockAlert: 5,
      isActive: true,
      imageUrl: "/uploads/products/a.png",
    });
    productAId = prodA._id.toString();

    const prodB = await ProductModel.create({
      sku: "ORD-B",
      name: "Medicine B",
      slug: "medicine-b",
      brand: "Kamal",
      categoryId: cat._id,
      description: "Medicine B description",
      mrp: 200,
      price: 200,
      discountPercent: 0,
      gstPercent: 5,
      stock: 0,
      minStockAlert: 5,
      isActive: true,
      imageUrl: "/uploads/products/b.png",
    });
    productBId = prodB._id.toString();

    const prodInactive = await ProductModel.create({
      sku: "ORD-INACT",
      name: "Inactive Medicine",
      slug: "inactive-medicine",
      brand: "Kamal",
      categoryId: cat._id,
      description: "Archived medicine",
      mrp: 50,
      price: 50,
      discountPercent: 0,
      gstPercent: 12,
      stock: 10,
      minStockAlert: 5,
      isActive: false,
      imageUrl: "/uploads/products/inact.png",
    });
    inactiveProductId = prodInactive._id.toString();

    // Seed batches via admin inventory API
    await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productAId,
        batchNumber: "A-EARLY",
        expiryDate: futureExpiry1,
        quantityReceived: 4,
      });
    await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productAId,
        batchNumber: "A-LATE",
        expiryDate: futureExpiry2,
        quantityReceived: 6,
      });
    await request(app)
      .post("/api/admin/inventory/batches")
      .set("Cookie", adminCookie)
      .send({
        productId: productBId,
        batchNumber: "B-ONE",
        expiryDate: futureExpiry1,
        quantityReceived: 5,
      });
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  function validCodPayload(overrides: Record<string, unknown> = {}) {
    return {
      customerName: "Customer One",
      customerPhone: "9876543210",
      customerEmail: "cust1@example.com",
      address: "123 MG Road",
      city: "Lucknow",
      state: "Uttar Pradesh",
      pincode: "226001",
      paymentMethod: "COD",
      items: [{ productId: productAId, quantity: 3 }],
      ...overrides,
    };
  }

  it("blocks unauthenticated requests and prevents customers from accessing admin order endpoints", async () => {
    expect((await request(app).get("/api/orders")).status).toBe(401);
    expect(
      (await request(app).post("/api/orders").send(validCodPayload())).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/admin/orders")
          .set("Cookie", customer1Cookie)
      ).status
    ).toBe(403);
  });

  it("creates COD and STORE_PICKUP orders with server-side totals, GST, delivery fee, and FEFO deduction", async () => {
    // COD below freeDeliveryThreshold (500): subtotal=300, deliveryFee=40, total=340
    const codRes = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(validCodPayload({ items: [{ productId: productAId, quantity: 3 }] }));

    expect(codRes.status).toBe(201);
    const codOrder = codRes.body.data.order;
    expect(codOrder.orderStatus).toBe("PENDING");
    expect(codOrder.paymentMethod).toBe("COD");
    expect(codOrder.subtotal).toBe(300);
    expect(codOrder.discountTotal).toBe(60); // (120 - 100) * 3
    expect(codOrder.taxTotal).toBe(32.14); // 300 * 12 / 112
    expect(codOrder.deliveryFee).toBe(40);
    expect(codOrder.totalAmount).toBe(340);
    expect(codOrder.items[0].batchAllocations).toBeUndefined(); // public DTO hides batchAllocations

    // Product A stock updated from 10 -> 7
    const prodA = await ProductModel.findById(productAId).lean();
    expect(prodA?.stock).toBe(7);

    // STORE_PICKUP without address -> deliveryFee=0
    const pickupRes = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send({
        customerName: "Customer One",
        customerPhone: "9876543210",
        customerEmail: "cust1@example.com",
        paymentMethod: "STORE_PICKUP",
        items: [{ productId: productBId, quantity: 2 }],
      });

    expect(pickupRes.status).toBe(201);
    expect(pickupRes.body.data.order.deliveryFee).toBe(0);
    expect(pickupRes.body.data.order.totalAmount).toBe(400);
  });

  it("rejects invalid/inactive products, insufficient stock, price tampering, and StoreSettings violations", async () => {
    // Inactive product
    const inact = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(
        validCodPayload({ items: [{ productId: inactiveProductId, quantity: 1 }] })
      );
    expect(inact.status).toBe(400);

    // Insufficient stock
    const insuff = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(validCodPayload({ items: [{ productId: productBId, quantity: 99 }] }));
    expect(insuff.status).toBe(400);

    // Price tampering rejected by strict Zod schema
    const tamper = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(validCodPayload({ totalAmount: 1 }));
    expect(tamper.status).toBe(400);

    // StoreSettings: disable COD & set minOrderValue=500
    await request(app)
      .patch("/api/admin/settings")
      .set("Cookie", adminCookie)
      .send({ codEnabled: false, minOrderValue: 500 });

    const codDisabled = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(validCodPayload());
    expect(codDisabled.status).toBe(400);

    const belowMin = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send({
        customerName: "Customer One",
        customerPhone: "9876543210",
        customerEmail: "cust1@example.com",
        paymentMethod: "STORE_PICKUP",
        items: [{ productId: productAId, quantity: 1 }],
      });
    expect(belowMin.status).toBe(400);
  });

  it("deduplicates idempotent retries and compensates prior products if a later product or Order.create fails", async () => {
    // Idempotency retry
    const first = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .set("Idempotency-Key", "idem-key-123")
      .send(validCodPayload({ items: [{ productId: productAId, quantity: 2 }] }));
    expect(first.status).toBe(201);

    const retry = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .set("Idempotency-Key", "idem-key-123")
      .send(validCodPayload({ items: [{ productId: productAId, quantity: 2 }] }));
    expect(retry.status).toBe(200);
    expect(retry.body.data.deduplicated).toBe(true);
    expect(retry.body.data.order.id).toBe(first.body.data.order.id);
    expect((await ProductModel.findById(productAId).lean())?.stock).toBe(8);

    // Multi-product failure: Product A has 8, Product B only has 5 (requesting 10)
    const multiFail = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(
        validCodPayload({
          items: [
            { productId: productAId, quantity: 5 },
            { productId: productBId, quantity: 10 },
          ],
        })
      );
    expect(multiFail.status).toBe(400);
    // Product A must be restored back to 8
    expect((await ProductModel.findById(productAId).lean())?.stock).toBe(8);

    // Order persistence failure rollback
    vi.spyOn(OrderModel, "create").mockRejectedValueOnce(
      new Error("Simulated MongoDB write failure")
    );
    const persistFail = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(validCodPayload({ items: [{ productId: productAId, quantity: 3 }] }));
    expect(persistFail.status).toBe(500);
    expect((await ProductModel.findById(productAId).lean())?.stock).toBe(8);
  });

  it("enforces customer ownership, pagination, and concurrent-safe PENDING cancellation with exact stock restoration", async () => {
    // Deduct across both Product A batches (4 from A-EARLY + 2 from A-LATE = 6)
    const created = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send(validCodPayload({ items: [{ productId: productAId, quantity: 6 }] }));
    expect(created.status).toBe(201);
    const orderId = created.body.data.order.id as string;
    expect((await ProductModel.findById(productAId).lean())?.stock).toBe(4);

    // Customer 2 cannot view or cancel Customer 1's order
    expect(
      (
        await request(app)
          .get(`/api/orders/${orderId}`)
          .set("Cookie", customer2Cookie)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/orders/${orderId}/cancel`)
          .set("Cookie", customer2Cookie)
          .send({})
      ).status
    ).toBe(403);

    // Customer 1 listing & pagination
    const listRes = await request(app)
      .get("/api/orders?page=1&limit=10&orderStatus=PENDING")
      .set("Cookie", customer1Cookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.total).toBe(1);

    // Concurrent cancellation race -> 1 succeeds, 1 conflicts (409), stock restored once
    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/orders/${orderId}/cancel`)
        .set("Cookie", customer1Cookie)
        .send({ note: "Changed my mind" }),
      request(app)
        .post(`/api/orders/${orderId}/cancel`)
        .set("Cookie", customer1Cookie)
        .send({ note: "Changed my mind" }),
    ]);

    const statuses = [c1.status, c2.status].sort();
    expect(statuses).toEqual([200, 409]);
    expect((await ProductModel.findById(productAId).lean())?.stock).toBe(10);

    // Repeated cancellation fails
    const repeat = await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Cookie", customer1Cookie)
      .send({});
    expect(repeat.status).toBe(409);
  });

  it("enforces admin order transitions, payment status rules, search/filtering, and non-pending cancel restriction", async () => {
    const pickup = await request(app)
      .post("/api/orders")
      .set("Cookie", customer1Cookie)
      .send({
        customerName: "Customer One",
        customerPhone: "9876543210",
        customerEmail: "cust1@example.com",
        paymentMethod: "STORE_PICKUP",
        items: [{ productId: productAId, quantity: 2 }],
      });
    const orderId = pickup.body.data.order.id as string;
    const orderNumber = pickup.body.data.order.orderNumber as string;

    // Admin search & detail (includes batchAllocations)
    const searchRes = await request(app)
      .get(`/api/admin/orders?search=${orderNumber}&paymentMethod=STORE_PICKUP`)
      .set("Cookie", adminCookie);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.total).toBe(1);

    const detailRes = await request(app)
      .get(`/api/admin/orders/${orderId}`)
      .set("Cookie", adminCookie);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.order.items[0].batchAllocations).toHaveLength(1);

    // Invalid jump PENDING -> DELIVERED
    const badJump = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set("Cookie", adminCookie)
      .send({ orderStatus: "DELIVERED" });
    expect(badJump.status).toBe(400);

    // Confirm order -> customer can no longer cancel
    expect(
      (
        await request(app)
          .patch(`/api/admin/orders/${orderId}/status`)
          .set("Cookie", adminCookie)
          .send({ orderStatus: "CONFIRMED", note: "Accepted" })
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/orders/${orderId}/cancel`)
          .set("Cookie", customer1Cookie)
          .send({})
      ).status
    ).toBe(400);

    // Process -> Ready -> Delivered (allowed directly for STORE_PICKUP) + PAID
    expect(
      (
        await request(app)
          .patch(`/api/admin/orders/${orderId}/status`)
          .set("Cookie", adminCookie)
          .send({ orderStatus: "PROCESSING" })
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/admin/orders/${orderId}/status`)
          .set("Cookie", adminCookie)
          .send({ orderStatus: "READY_FOR_DISPATCH" })
      ).status
    ).toBe(200);
    const delivered = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set("Cookie", adminCookie)
      .send({ orderStatus: "DELIVERED", paymentStatus: "PAID" });
    expect(delivered.status).toBe(200);
    expect(delivered.body.data.order.orderStatus).toBe("DELIVERED");
    expect(delivered.body.data.order.paymentStatus).toBe("PAID");

    // Cannot revert PAID -> PENDING or transition out of DELIVERED
    expect(
      (
        await request(app)
          .patch(`/api/admin/orders/${orderId}/status`)
          .set("Cookie", adminCookie)
          .send({ paymentStatus: "PENDING" })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(`/api/admin/orders/${orderId}/status`)
          .set("Cookie", adminCookie)
          .send({ orderStatus: "CANCELLED" })
      ).status
    ).toBe(400);
  });
});
