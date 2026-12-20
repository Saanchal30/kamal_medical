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
const {
  OrderModel,
  toAdminOrderDto,
  toPublicOrderDto,
} = await import("../src/modules/orders/order.model.js");
const {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  updateOrderStatusSchema,
} = await import("../src/modules/orders/order.schema.js");
const { DEFAULT_STORE_SETTINGS, StoreSettingsModel } = await import(
  "../src/modules/settings/settings.model.js"
);
const { updateStoreSettingsSchema } = await import(
  "../src/modules/settings/settings.schema.js"
);
const { getStoreSettings } = await import(
  "../src/modules/settings/settings.service.js"
);

describe("M5.1: Order & StoreSettings Data Foundation", () => {
  const sampleUserId = new mongoose.Types.ObjectId();
  const sampleProductId = new mongoose.Types.ObjectId();
  const sampleBatchId = new mongoose.Types.ObjectId();

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
    await Promise.all([
      OrderModel.syncIndexes(),
      StoreSettingsModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      OrderModel.deleteMany({}),
      StoreSettingsModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  function buildValidOrderDoc(overrides: Record<string, unknown> = {}) {
    return {
      orderNumber: `KM-20261220-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: sampleUserId,
      customerName: "Aarav Sharma",
      customerPhone: "9876543210",
      customerEmail: "aarav@example.com",
      address: "12 MG Road",
      city: "Lucknow",
      state: "Uttar Pradesh",
      pincode: "226001",
      paymentMethod: "COD",
      items: [
        {
          productId: sampleProductId,
          productName: "Dolo 650",
          productSku: "DOLO-650",
          mrp: 35,
          unitPrice: 30,
          gstPercent: 12,
          taxAmount: 6.43,
          quantity: 2,
          lineTotal: 60,
          batchAllocations: [
            {
              batchId: sampleBatchId,
              batchNumber: "B-101",
              quantity: 2,
            },
          ],
        },
      ],
      subtotal: 60,
      discountTotal: 10,
      taxTotal: 6.43,
      deliveryFee: 40,
      totalAmount: 100,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: "PENDING",
          note: "Order placed",
          changedByUserId: sampleUserId,
          changedByName: "Aarav Sharma",
        },
      ],
      ...overrides,
    };
  }

  describe("OrderModel", () => {
    it("creates a valid order with embedded items, batchAllocations, statusHistory, and safe DTOs", async () => {
      const created = await OrderModel.create(buildValidOrderDoc());

      expect(created.orderStatus).toBe("PENDING");
      expect(created.paymentStatus).toBe("PENDING");
      expect(created.stockDeducted).toBe(false);
      expect(created.items).toHaveLength(1);
      expect(created.items[0]?.batchAllocations).toHaveLength(1);
      expect(created.items[0]?.batchAllocations[0]?.batchNumber).toBe("B-101");
      expect(created.statusHistory).toHaveLength(1);
      expect(created.statusHistory[0]?.fromStatus).toBeNull();
      expect(created.statusHistory[0]?.toStatus).toBe("PENDING");

      const publicDto = toPublicOrderDto(created);
      expect("batchAllocations" in (publicDto.items[0] ?? {})).toBe(false);
      expect("stockDeducted" in publicDto).toBe(false);

      const adminDto = toAdminOrderDto(created);
      expect(adminDto.items[0]?.batchAllocations).toHaveLength(1);
      expect(adminDto.stockDeducted).toBe(false);
    });

    it("enforces required fields, valid enums, integer quantities, and valid batchAllocations", async () => {
      await expect(
        OrderModel.create(buildValidOrderDoc({ orderNumber: undefined }))
      ).rejects.toThrow();

      await expect(
        OrderModel.create(buildValidOrderDoc({ items: [] }))
      ).rejects.toThrow();

      await expect(
        OrderModel.create(buildValidOrderDoc({ orderStatus: "UNKNOWN" }))
      ).rejects.toThrow();

      await expect(
        OrderModel.create(buildValidOrderDoc({ paymentMethod: "ONLINE_GATEWAY" }))
      ).rejects.toThrow();

      await expect(
        OrderModel.create(
          buildValidOrderDoc({
            items: [
              {
                productId: sampleProductId,
                productName: "Dolo 650",
                productSku: "DOLO-650",
                mrp: 35,
                unitPrice: 30,
                gstPercent: 12,
                taxAmount: 3.21,
                quantity: 1.5,
                lineTotal: 45,
                batchAllocations: [],
              },
            ],
          })
        )
      ).rejects.toThrow();

      await expect(
        OrderModel.create(
          buildValidOrderDoc({
            items: [
              {
                productId: sampleProductId,
                productName: "Dolo 650",
                productSku: "DOLO-650",
                mrp: 35,
                unitPrice: 30,
                gstPercent: 12,
                taxAmount: 3.21,
                quantity: 1,
                lineTotal: 30,
                batchAllocations: [
                  {
                    batchId: sampleBatchId,
                    batchNumber: "B-101",
                    quantity: 0,
                  },
                ],
              },
            ],
          })
        )
      ).rejects.toThrow();
    });
  });

  describe("Order Zod Schemas", () => {
    it("accepts valid COD and STORE_PICKUP create payloads", () => {
      const cod = createOrderSchema.safeParse({
        customerName: "Riya Verma",
        customerPhone: "9876543210",
        customerEmail: "riya@example.com",
        address: "42 Park Lane",
        city: "Lucknow",
        state: "UP",
        pincode: "226001",
        paymentMethod: "COD",
        items: [{ productId: sampleProductId.toString(), quantity: 3 }],
      });
      expect(cod.success).toBe(true);

      const pickup = createOrderSchema.safeParse({
        customerName: "Riya Verma",
        customerPhone: "9876543210",
        customerEmail: "riya@example.com",
        paymentMethod: "STORE_PICKUP",
        items: [{ productId: sampleProductId.toString(), quantity: 1 }],
      });
      expect(pickup.success).toBe(true);
    });

    it("rejects invalid ObjectIds, empty items, invalid quantities, unsupported payment methods, missing COD address, and client totals", () => {
      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "STORE_PICKUP",
          items: [{ productId: "not-an-object-id", quantity: 1 }],
        }).success
      ).toBe(false);

      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "STORE_PICKUP",
          items: [],
        }).success
      ).toBe(false);

      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "STORE_PICKUP",
          items: [{ productId: sampleProductId.toString(), quantity: 0 }],
        }).success
      ).toBe(false);

      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "ONLINE_GATEWAY",
          items: [{ productId: sampleProductId.toString(), quantity: 1 }],
        }).success
      ).toBe(false);

      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "COD",
          items: [{ productId: sampleProductId.toString(), quantity: 1 }],
        }).success
      ).toBe(false);

      // Strict rejection of client-supplied totals / unit prices
      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "STORE_PICKUP",
          totalAmount: 1,
          items: [{ productId: sampleProductId.toString(), quantity: 1 }],
        }).success
      ).toBe(false);

      expect(
        createOrderSchema.safeParse({
          customerName: "Riya Verma",
          customerPhone: "9876543210",
          customerEmail: "riya@example.com",
          paymentMethod: "STORE_PICKUP",
          items: [
            {
              productId: sampleProductId.toString(),
              quantity: 1,
              unitPrice: 1,
            },
          ],
        }).success
      ).toBe(false);
    });

    it("validates query, status update, and cancellation schemas", () => {
      const q = listOrdersQuerySchema.parse({});
      expect(q.page).toBe(1);
      expect(q.limit).toBe(20);

      expect(
        updateOrderStatusSchema.safeParse({ orderStatus: "CONFIRMED" }).success
      ).toBe(true);
      expect(updateOrderStatusSchema.safeParse({}).success).toBe(false);
      expect(
        cancelOrderSchema.safeParse({ note: "Ordered by mistake" }).success
      ).toBe(true);
    });
  });

  describe("StoreSettings", () => {
    it("returns default settings without inserting a document when missing", async () => {
      const settings = await getStoreSettings();
      expect(settings).toEqual(DEFAULT_STORE_SETTINGS);
      expect(await StoreSettingsModel.countDocuments({})).toBe(0);
    });

    it("validates non-negative fees/thresholds and singleton key", async () => {
      const saved = await StoreSettingsModel.create({
        key: "default",
        codEnabled: true,
        storePickupEnabled: false,
        deliveryFee: 25,
        freeDeliveryThreshold: 300,
        minOrderValue: 100,
      });

      const fetched = await getStoreSettings();
      expect(fetched.storePickupEnabled).toBe(false);
      expect(fetched.deliveryFee).toBe(25);
      expect(fetched.freeDeliveryThreshold).toBe(300);
      expect(fetched.minOrderValue).toBe(100);
      expect(fetched.updatedAt).toBe(saved.updatedAt.toISOString());

      await expect(
        StoreSettingsModel.create({ key: "custom" })
      ).rejects.toThrow();

      await expect(
        StoreSettingsModel.create({ key: "default" })
      ).rejects.toThrow();

      await expect(
        StoreSettingsModel.create({ deliveryFee: -10 })
      ).rejects.toThrow();

      expect(
        updateStoreSettingsSchema.safeParse({ deliveryFee: -1 }).success
      ).toBe(false);
      expect(
        updateStoreSettingsSchema.safeParse({ freeDeliveryThreshold: -5 })
          .success
      ).toBe(false);
      expect(
        updateStoreSettingsSchema.safeParse({ minOrderValue: -1 }).success
      ).toBe(false);
    });
  });
});
