import crypto from "node:crypto";
import mongoose from "mongoose";
import { AppError } from "../../utils/appError.js";
import { escapeRegex } from "../../utils/slug.js";
import type { PublicUser } from "../auth/auth.types.js";
import { getIndiaBusinessDateString } from "../inventory/inventory.date.js";
import {
  deductFefoStockForOrder,
  restoreOrderBatchStock,
} from "../inventory/inventory-order.service.js";
import type { OrderBatchDeductionItem } from "../inventory/inventory.types.js";
import { ProductModel } from "../products/product.model.js";
import { getStoreSettings } from "../settings/settings.service.js";
import {
  OrderModel,
  toAdminOrderDto,
  toPublicOrderDto,
  type OrderItemSubdoc,
} from "./order.model.js";
import {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  updateOrderStatusSchema,
} from "./order.schema.js";
import type {
  AdminOrderDto,
  OrderPaymentMethod,
  OrderStatus,
  PublicOrderDto,
} from "./order.types.js";

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function generateOrderNumber(now: Date = new Date()): string {
  const datePart = getIndiaBusinessDateString(now).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KM-${datePart}-${suffix}`;
}

function assertValidObjectId(id: string, label: string): mongoose.Types.ObjectId {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest(`Invalid ${label}.`);
  }
  return new mongoose.Types.ObjectId(id);
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export function getAllowedNextOrderStatuses(
  currentStatus: OrderStatus,
  paymentMethod: OrderPaymentMethod
): ReadonlyArray<OrderStatus> {
  switch (currentStatus) {
    case "PENDING":
      return ["CONFIRMED", "CANCELLED"];
    case "CONFIRMED":
      return ["PROCESSING", "CANCELLED"];
    case "PROCESSING":
      return ["READY_FOR_DISPATCH", "CANCELLED"];
    case "READY_FOR_DISPATCH":
      return paymentMethod === "STORE_PICKUP"
        ? ["SHIPPED", "DELIVERED", "CANCELLED"]
        : ["SHIPPED", "CANCELLED"];
    case "SHIPPED":
      return ["DELIVERED"];
    case "DELIVERED":
    case "CANCELLED":
      return [];
  }
}

async function compensateDeductedOrderItems(
  deductedItems: Array<{
    productId: string;
    allocations: OrderBatchDeductionItem[];
  }>,
  orderReference: string,
  actor: { adminUserId: string; adminUserName: string },
  reason: string
): Promise<string[]> {
  const compensationErrors: string[] = [];
  for (const item of [...deductedItems].reverse()) {
    if (item.allocations.length === 0) continue;
    try {
      await restoreOrderBatchStock(
        {
          productId: item.productId,
          orderReference,
          allocations: item.allocations,
          reason,
        },
        actor
      );
    } catch (err) {
      compensationErrors.push(
        `Product ${item.productId}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  return compensationErrors;
}

export async function createCustomerOrder(
  user: PublicUser,
  rawInput: unknown,
  idempotencyKeyHeader?: string
): Promise<{ order: PublicOrderDto; deduplicated: boolean }> {
  const input = createOrderSchema.parse(rawInput);
  const userObjectId = assertValidObjectId(user.id, "user ID");
  const idempotencyKey =
    idempotencyKeyHeader?.trim() || input.idempotencyKey || null;

  if (idempotencyKey) {
    const existing = await OrderModel.findOne({
      userId: userObjectId,
      idempotencyKey,
    });
    if (existing) {
      return { order: toPublicOrderDto(existing), deduplicated: true };
    }
  }

  const settings = await getStoreSettings();
  if (input.paymentMethod === "COD" && !settings.codEnabled) {
    throw AppError.badRequest(
      "Cash on Delivery is currently disabled by the store."
    );
  }
  if (input.paymentMethod === "STORE_PICKUP" && !settings.storePickupEnabled) {
    throw AppError.badRequest("Store Pickup is currently disabled.");
  }

  // Consolidate duplicate productId entries in cart payload
  const mergedQtyByProduct = new Map<string, number>();
  for (const item of input.items) {
    const nextQty = (mergedQtyByProduct.get(item.productId) ?? 0) + item.quantity;
    if (nextQty > 100) {
      throw AppError.badRequest(
        "Total quantity for a single medicine cannot exceed 100."
      );
    }
    mergedQtyByProduct.set(item.productId, nextQty);
  }

  const productIds = [...mergedQtyByProduct.keys()];
  const productObjectIds = productIds.map((id) => new mongoose.Types.ObjectId(id));
  const products = await ProductModel.find({
    _id: { $in: productObjectIds },
  })
    .select("_id sku name mrp price gstPercent isActive")
    .lean();

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;

  const preparedItems: Array<Omit<OrderItemSubdoc, "batchAllocations">> = [];

  for (const [productId, quantity] of mergedQtyByProduct.entries()) {
    const prod = productMap.get(productId);
    if (!prod || !prod.isActive) {
      throw AppError.badRequest(
        "One or more selected medicines are unavailable or inactive."
      );
    }

    const mrp = round2(prod.mrp);
    const unitPrice = round2(prod.price);
    const gstPercent = round2(prod.gstPercent ?? 0);
    const lineTotal = round2(unitPrice * quantity);
    const taxAmount =
      gstPercent > 0
        ? round2((lineTotal * gstPercent) / (100 + gstPercent))
        : 0;

    subtotal = round2(subtotal + lineTotal);
    discountTotal = round2(
      discountTotal + Math.max(0, round2((mrp - unitPrice) * quantity))
    );
    taxTotal = round2(taxTotal + taxAmount);

    preparedItems.push({
      productId: new mongoose.Types.ObjectId(productId),
      productName: prod.name,
      productSku: prod.sku,
      mrp,
      unitPrice,
      gstPercent,
      taxAmount,
      quantity,
      lineTotal,
    });
  }

  if (settings.minOrderValue > 0 && subtotal < settings.minOrderValue) {
    throw AppError.badRequest(
      `Minimum order value is ₹${settings.minOrderValue.toFixed(2)}.`
    );
  }

  const deliveryFee =
    input.paymentMethod === "STORE_PICKUP"
      ? 0
      : settings.freeDeliveryThreshold > 0 &&
          subtotal >= settings.freeDeliveryThreshold
        ? 0
        : round2(settings.deliveryFee);

  const totalAmount = round2(subtotal + deliveryFee);

  const now = new Date();
  const orderObjectId = new mongoose.Types.ObjectId();
  const orderReference = orderObjectId.toString();
  const orderNumber = generateOrderNumber(now);
  const actor = {
    adminUserId: user.id,
    adminUserName: input.customerName.trim(),
  };

  const deductedItems: Array<{
    productId: string;
    allocations: OrderBatchDeductionItem[];
  }> = [];

  try {
    const finalItems: OrderItemSubdoc[] = [];

    for (const item of preparedItems) {
      const productIdStr = item.productId.toString();
      const deduction = await deductFefoStockForOrder(
        {
          productId: productIdStr,
          quantity: item.quantity,
          orderReference,
          orderNumber,
        },
        actor,
        now
      );

      deductedItems.push({
        productId: productIdStr,
        allocations: deduction.allocations,
      });

      finalItems.push({
        ...item,
        batchAllocations: deduction.allocations.map((alloc) => ({
          batchId: new mongoose.Types.ObjectId(alloc.batchId),
          batchNumber: alloc.batchNumber,
          quantity: alloc.quantity,
        })),
      });
    }

    const created = await OrderModel.create({
      _id: orderObjectId,
      orderNumber,
      userId: userObjectId,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      customerEmail: input.customerEmail.trim().toLowerCase(),
      address: input.address ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      pincode: input.pincode ?? null,
      paymentMethod: input.paymentMethod,
      paymentStatus: "PENDING",
      orderStatus: "PENDING",
      items: finalItems,
      subtotal,
      discountTotal,
      taxTotal,
      deliveryFee,
      totalAmount,
      stockDeducted: true,
      idempotencyKey,
      notes: input.notes ?? null,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: "PENDING",
          note: "Order placed by customer",
          changedByUserId: userObjectId,
          changedByName: input.customerName.trim(),
          createdAt: now,
        },
      ],
    });

    return { order: toPublicOrderDto(created), deduplicated: false };
  } catch (originalErr) {
    if (idempotencyKey && isMongoDuplicateKeyError(originalErr)) {
      const existing = await OrderModel.findOne({
        userId: userObjectId,
        idempotencyKey,
      });
      if (existing) {
        const compErrors = await compensateDeductedOrderItems(
          deductedItems,
          orderReference,
          actor,
          `Duplicate idempotencyKey ${idempotencyKey} rollback`
        );
        if (compErrors.length > 0) {
          throw new AppError(
            "Duplicate order detected and stock compensation failed.",
            500,
            "COMPENSATION_FAILED",
            { orderReference, compErrors }
          );
        }
        return { order: toPublicOrderDto(existing), deduplicated: true };
      }
    }

    if (deductedItems.length > 0) {
      const compErrors = await compensateDeductedOrderItems(
        deductedItems,
        orderReference,
        actor,
        `Order ${orderNumber} creation failed rollback`
      );
      if (compErrors.length > 0) {
        throw new AppError(
          "Order creation failed and stock compensation was incomplete.",
          500,
          "COMPENSATION_FAILED",
          {
            orderReference,
            orderNumber,
            deductedItems,
            originalError:
              originalErr instanceof Error
                ? originalErr.message
                : String(originalErr),
            compensationErrors: compErrors,
          }
        );
      }
    }

    throw originalErr;
  }
}

export async function listCustomerOrders(
  userId: string,
  rawQuery: unknown
): Promise<{
  orders: PublicOrderDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const query = listOrdersQuerySchema.parse(rawQuery);
  const filter: Record<string, unknown> = {
    userId: assertValidObjectId(userId, "user ID"),
  };
  if (query.orderStatus) filter.orderStatus = query.orderStatus;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.search) {
    filter.orderNumber = { $regex: escapeRegex(query.search), $options: "i" };
  }

  const skip = (query.page - 1) * query.limit;
  const [total, docs] = await Promise.all([
    OrderModel.countDocuments(filter),
    OrderModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
  ]);

  return {
    orders: docs.map(toPublicOrderDto),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
  };
}

export async function getCustomerOrderById(
  userId: string,
  orderId: string
): Promise<PublicOrderDto> {
  const orderObjectId = assertValidObjectId(orderId, "order ID");
  const order = await OrderModel.findById(orderObjectId);
  if (!order) {
    throw AppError.notFound("Order not found.");
  }
  if (order.userId.toString() !== userId) {
    throw AppError.forbidden("You do not have permission to access this order.");
  }
  return toPublicOrderDto(order);
}

export async function cancelCustomerOrder(
  user: PublicUser,
  orderId: string,
  rawInput: unknown
): Promise<PublicOrderDto> {
  const input = cancelOrderSchema.parse(rawInput ?? {});
  const orderObjectId = assertValidObjectId(orderId, "order ID");
  const userObjectId = assertValidObjectId(user.id, "user ID");

  const existing = await OrderModel.findById(orderObjectId);
  if (!existing) {
    throw AppError.notFound("Order not found.");
  }
  if (existing.userId.toString() !== user.id) {
    throw AppError.forbidden("You do not have permission to cancel this order.");
  }
  if (existing.orderStatus === "CANCELLED") {
    throw AppError.conflict("Order is already cancelled.");
  }
  if (existing.orderStatus !== "PENDING") {
    throw AppError.badRequest(
      "Only PENDING orders can be cancelled by customers."
    );
  }

  const now = new Date();
  const claimed = await OrderModel.findOneAndUpdate(
    {
      _id: orderObjectId,
      userId: userObjectId,
      orderStatus: "PENDING",
    },
    {
      $set: { orderStatus: "CANCELLED" },
      $push: {
        statusHistory: {
          fromStatus: "PENDING",
          toStatus: "CANCELLED",
          note: input.note ?? "Cancelled by customer",
          changedByUserId: userObjectId,
          changedByName: user.name,
          createdAt: now,
        },
      },
    },
    { new: true }
  );

  if (!claimed) {
    throw AppError.conflict(
      "Order status changed concurrently and can no longer be cancelled."
    );
  }

  if (claimed.stockDeducted) {
    for (const item of claimed.items) {
      if (item.batchAllocations.length === 0) continue;
      await restoreOrderBatchStock(
        {
          productId: item.productId.toString(),
          orderReference: claimed._id.toString(),
          allocations: item.batchAllocations.map((a) => ({
            batchId: a.batchId.toString(),
            batchNumber: a.batchNumber,
            quantity: a.quantity,
          })),
          reason: `Order ${claimed.orderNumber} cancelled by customer`,
        },
        { adminUserId: user.id, adminUserName: user.name },
        now
      );
    }

    const finalized = await OrderModel.findOneAndUpdate(
      { _id: orderObjectId },
      { $set: { stockDeducted: false } },
      { new: true }
    );
    return toPublicOrderDto(finalized ?? claimed);
  }

  return toPublicOrderDto(claimed);
}

export async function listAdminOrders(rawQuery: unknown): Promise<{
  orders: AdminOrderDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const query = listOrdersQuerySchema.parse(rawQuery);
  const filter: Record<string, unknown> = {};
  if (query.orderStatus) filter.orderStatus = query.orderStatus;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.search) {
    const pattern = escapeRegex(query.search);
    filter.$or = [
      { orderNumber: { $regex: pattern, $options: "i" } },
      { customerName: { $regex: pattern, $options: "i" } },
      { customerEmail: { $regex: pattern, $options: "i" } },
      { customerPhone: { $regex: pattern, $options: "i" } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [total, docs] = await Promise.all([
    OrderModel.countDocuments(filter),
    OrderModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
  ]);

  return {
    orders: docs.map(toAdminOrderDto),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
  };
}

export async function getAdminOrderById(orderId: string): Promise<AdminOrderDto> {
  const orderObjectId = assertValidObjectId(orderId, "order ID");
  const order = await OrderModel.findById(orderObjectId);
  if (!order) {
    throw AppError.notFound("Order not found.");
  }
  return toAdminOrderDto(order);
}

export async function updateAdminOrderStatus(
  adminUser: PublicUser,
  orderId: string,
  rawInput: unknown
): Promise<AdminOrderDto> {
  const input = updateOrderStatusSchema.parse(rawInput);
  const orderObjectId = assertValidObjectId(orderId, "order ID");
  const adminObjectId = assertValidObjectId(adminUser.id, "admin user ID");

  const existing = await OrderModel.findById(orderObjectId);
  if (!existing) {
    throw AppError.notFound("Order not found.");
  }

  const nextOrderStatus = input.orderStatus ?? existing.orderStatus;
  const nextPaymentStatus = input.paymentStatus ?? existing.paymentStatus;

  if (nextOrderStatus !== existing.orderStatus) {
    const allowed = getAllowedNextOrderStatuses(
      existing.orderStatus,
      existing.paymentMethod
    );
    if (!allowed.includes(nextOrderStatus)) {
      throw new AppError(
        `Invalid order status transition from ${existing.orderStatus} to ${nextOrderStatus}.`,
        400,
        "INVALID_STATUS_TRANSITION"
      );
    }
  }

  if (nextPaymentStatus !== existing.paymentStatus) {
    if (existing.paymentStatus === "PAID" && nextPaymentStatus === "PENDING") {
      throw AppError.badRequest(
        "A PAID order cannot be reverted to PENDING payment status."
      );
    }
    if (nextOrderStatus === "CANCELLED" && nextPaymentStatus === "PAID") {
      throw AppError.badRequest(
        "Cannot mark a CANCELLED order as PAID."
      );
    }
  }

  const now = new Date();
  const updateOps: Record<string, unknown> = {
    $set: {
      orderStatus: nextOrderStatus,
      paymentStatus: nextPaymentStatus,
    },
  };

  if (nextOrderStatus !== existing.orderStatus) {
    updateOps.$push = {
      statusHistory: {
        fromStatus: existing.orderStatus,
        toStatus: nextOrderStatus,
        note: input.note ?? null,
        changedByUserId: adminObjectId,
        changedByName: adminUser.name,
        createdAt: now,
      },
    };
  }

  const updated = await OrderModel.findOneAndUpdate(
    {
      _id: orderObjectId,
      orderStatus: existing.orderStatus,
      paymentStatus: existing.paymentStatus,
    },
    updateOps,
    { new: true }
  );

  if (!updated) {
    throw AppError.conflict(
      "Order was modified concurrently. Refresh and try again."
    );
  }

  if (nextOrderStatus === "CANCELLED" && updated.stockDeducted) {
    for (const item of updated.items) {
      if (item.batchAllocations.length === 0) continue;
      await restoreOrderBatchStock(
        {
          productId: item.productId.toString(),
          orderReference: updated._id.toString(),
          allocations: item.batchAllocations.map((a) => ({
            batchId: a.batchId.toString(),
            batchNumber: a.batchNumber,
            quantity: a.quantity,
          })),
          reason: `Order ${updated.orderNumber} cancelled by admin`,
        },
        { adminUserId: adminUser.id, adminUserName: adminUser.name },
        now
      );
    }

    const finalized = await OrderModel.findOneAndUpdate(
      { _id: orderObjectId },
      { $set: { stockDeducted: false } },
      { new: true }
    );
    return toAdminOrderDto(finalized ?? updated);
  }

  return toAdminOrderDto(updated);
}
