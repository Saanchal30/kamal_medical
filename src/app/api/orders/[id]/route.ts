import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  createNotification,
  getOrderById,
  logAudit,
  syncProductSellableStock,
} from "@/lib/db/repositories";
import type { BatchAllocation } from "@/lib/types";

const ORDER_STATUS_VALUES = [
  "PENDING",
  "CONFIRMED",
  "PRESCRIPTION_VERIFICATION",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;

const FULFILLMENT_STATUSES = new Set([
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
]);

const updateOrderSchema = z.object({
  orderStatus: z.enum(ORDER_STATUS_VALUES).optional(),
  paymentStatus: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED"]).optional(),
  prescriptionStatus: z
    .enum([
      "NOT_REQUIRED",
      "PENDING_VERIFICATION",
      "APPROVED",
      "REJECTED",
      "ADDITIONAL_INFO_REQUIRED",
    ])
    .optional(),
  prescriptionNotes: z.string().max(500).optional().nullable(),
  internalNotes: z.string().max(1000).optional().nullable(),
  statusNote: z.string().max(400).optional().nullable(),
  refundReason: z.string().max(400).optional().nullable(),
  refundAmount: z.number().positive().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const order = await getOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  return NextResponse.json({ order });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const existing = await getOrderById(id);
  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid order update fields" },
      { status: 400 }
    );
  }

  const nextOrderStatus = parsed.data.orderStatus ?? existing.orderStatus;
  const nextRxStatus =
    parsed.data.prescriptionStatus ?? existing.prescriptionStatus;
  let nextPaymentStatus = parsed.data.paymentStatus ?? existing.paymentStatus;

  // Enforce prescription verification gate before processing/shipping Rx orders
  if (
    existing.requiresPrescription &&
    FULFILLMENT_STATUSES.has(nextOrderStatus) &&
    nextRxStatus !== "APPROVED"
  ) {
    return NextResponse.json(
      {
        error:
          "Prescription-only orders cannot be processed or dispatched until the prescription is APPROVED.",
      },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const db = await getDb();

  await db.transaction(async (tx) => {
    let stockDeducted = existing.stockDeducted;

    // Restore stock when transitioning to CANCELLED (only once, never double restore)
    if (nextOrderStatus === "CANCELLED" && existing.stockDeducted) {
      for (const item of existing.items || []) {
        const allocations: BatchAllocation[] = item.batchAllocations || [];
        if (allocations.length > 0) {
          for (const alloc of allocations) {
            const batch = await tx.queryOne<{ quantity_available: number }>(
              "SELECT quantity_available FROM product_batches WHERE id = $1",
              [alloc.batchId]
            );
            if (batch) {
              const prevQty = Number(batch.quantity_available);
              const nextQty = prevQty + alloc.quantity;
              await tx.execute(
                "UPDATE product_batches SET quantity_available = $1 WHERE id = $2",
                [nextQty, alloc.batchId]
              );
              await tx.execute(
                `INSERT INTO inventory_transactions (
                  id, product_id, batch_id, transaction_type, previous_quantity, quantity_delta,
                  new_quantity, reason, reference_id, admin_user_id, admin_user_name, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                [
                  `invtx-${crypto.randomUUID().slice(0, 10)}`,
                  item.productId,
                  alloc.batchId,
                  "ORDER_RESTORE",
                  prevQty,
                  alloc.quantity,
                  nextQty,
                  `Order ${existing.orderNumber} cancelled`,
                  existing.id,
                  admin.id,
                  admin.name,
                  now,
                ]
              );
            }
          }
          await syncProductSellableStock(tx, item.productId);
        }
      }
      stockDeducted = false;

      await createNotification(tx, {
        type: "ORDER_CANCELLED",
        title: `Order #${existing.orderNumber} Cancelled`,
        message: `Stock restored to batches for cancelled order #${existing.orderNumber}.`,
        linkUrl: `/admin/orders/${existing.id}`,
      });
    }

    // Payment update tracking
    if (
      parsed.data.paymentStatus === "PAID" &&
      existing.paymentStatus !== "PAID"
    ) {
      const existingPay = await tx.queryOne<{ id: string }>(
        "SELECT id FROM payments WHERE order_id = $1 LIMIT 1",
        [existing.id]
      );
      if (existingPay) {
        await tx.execute(
          "UPDATE payments SET status = $1, paid_at = $2 WHERE id = $3",
          ["PAID", now, existingPay.id]
        );
      } else {
        await tx.execute(
          `INSERT INTO payments (id, order_id, amount, method, status, paid_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            `pay-${crypto.randomUUID().slice(0, 10)}`,
            existing.id,
            existing.totalAmount,
            existing.paymentMethod,
            "PAID",
            now,
            now,
          ]
        );
      }
      await createNotification(tx, {
        type: "PAYMENT_RECEIVED",
        title: `Payment Received (#${existing.orderNumber})`,
        message: `₹${existing.totalAmount.toFixed(2)} marked as PAID via ${existing.paymentMethod}.`,
        linkUrl: `/admin/orders/${existing.id}`,
      });
    }

    // Refund recording if order is refunded or cancelled while already paid
    if (
      (nextOrderStatus === "REFUNDED" || parsed.data.paymentStatus === "REFUNDED") &&
      existing.paymentStatus === "PAID"
    ) {
      nextPaymentStatus = "REFUNDED";
      const existingRefund = await tx.queryOne<{ id: string }>(
        "SELECT id FROM refunds WHERE order_id = $1 LIMIT 1",
        [existing.id]
      );
      if (!existingRefund) {
        const payRow = await tx.queryOne<{ id: string }>(
          "SELECT id FROM payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1",
          [existing.id]
        );
        await tx.execute(
          `INSERT INTO refunds (
            id, order_id, payment_id, amount, reason, status, processed_by_user_id, processed_by_name, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            `ref-${crypto.randomUUID().slice(0, 10)}`,
            existing.id,
            payRow?.id ?? null,
            parsed.data.refundAmount ?? existing.totalAmount,
            parsed.data.refundReason?.trim() || "Admin order refund",
            "PROCESSED",
            admin.id,
            admin.name,
            now,
          ]
        );
        if (payRow) {
          await tx.execute("UPDATE payments SET status = $1 WHERE id = $2", [
            "REFUNDED",
            payRow.id,
          ]);
        }
      }
    }

    await tx.execute(
      `UPDATE orders SET
        order_status = $1, payment_status = $2, prescription_status = $3,
        prescription_notes = $4, internal_notes = $5, stock_deducted = $6, updated_at = $7
       WHERE id = $8`,
      [
        nextOrderStatus,
        nextPaymentStatus,
        nextRxStatus,
        parsed.data.prescriptionNotes !== undefined
          ? parsed.data.prescriptionNotes
          : existing.prescriptionNotes,
        parsed.data.internalNotes !== undefined
          ? parsed.data.internalNotes
          : existing.internalNotes,
        stockDeducted,
        now,
        existing.id,
      ]
    );

    if (
      parsed.data.orderStatus &&
      parsed.data.orderStatus !== existing.orderStatus
    ) {
      await tx.execute(
        `INSERT INTO order_status_history (
          id, order_id, from_status, to_status, note, changed_by_user_id, changed_by_name, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          `osh-${crypto.randomUUID().slice(0, 10)}`,
          existing.id,
          existing.orderStatus,
          nextOrderStatus,
          parsed.data.statusNote?.trim() || null,
          admin.id,
          admin.name,
          now,
        ]
      );
    }

    await logAudit(
      tx,
      admin,
      "ORDER_UPDATED",
      "ORDER",
      existing.id,
      `Order #${existing.orderNumber}: status=${nextOrderStatus}, payment=${nextPaymentStatus}`
    );
  });

  const updated = await getOrderById(id);
  return NextResponse.json({ order: updated });
}
