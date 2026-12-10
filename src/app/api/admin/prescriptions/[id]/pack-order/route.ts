import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  createOrderNumber,
  getOrderById,
  getStoreSettings,
  logAudit,
  syncProductSellableStock,
  todayISODate,
} from "@/lib/db/repositories";
import type { BatchAllocation } from "@/lib/types";

const packOrderSchema = z.object({
  paymentMethod: z.enum(["COD", "STORE_PICKUP"]),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(100),
      })
    )
    .min(1),
  note: z.string().max(400).optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { id: rxId } = await context.params;
  const body = await req.json();
  const parsed = packOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select at least one medicine and quantity to pack." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const rx = await db.queryOne<{
    id: string;
    order_id: string | null;
    user_id: string | null;
    patient_name: string;
    phone: string;
    email: string | null;
    fulfillment_type: string | null;
    delivery_address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    customer_notes: string | null;
    status: string;
  }>("SELECT * FROM prescriptions WHERE id = $1", [rxId]);

  if (!rx) {
    return NextResponse.json({ error: "Prescription not found" }, { status: 404 });
  }
  if (rx.order_id) {
    return NextResponse.json(
      { error: "This prescription is already linked to an order." },
      { status: 400 }
    );
  }

  const settings = await getStoreSettings();
  const now = new Date().toISOString();
  const todayStr = todayISODate();
  const orderId = `ord-${crypto.randomUUID().slice(0, 10)}`;
  const orderNumber = createOrderNumber();

  try {
    await db.transaction(async (tx) => {
      let subtotal = 0;
      let discountTotal = 0;
      let taxTotal = 0;

      const resolvedItems: Array<{
        productId: string;
        productName: string;
        productSku: string;
        mrp: number;
        unitPrice: number;
        gstPercent: number;
        taxAmount: number;
        costPrice: number | null;
        quantity: number;
        requiresPrescription: boolean;
        allocations: BatchAllocation[];
      }> = [];

      for (const reqItem of parsed.data.items) {
        const prod = await tx.queryOne<{
          id: string;
          sku: string;
          name: string;
          mrp: number;
          price: number;
          gst_percent: number;
          purchase_price: number | null;
          requires_prescription: boolean | number;
          is_active: boolean | number;
        }>(
          "SELECT id, sku, name, mrp, price, gst_percent, purchase_price, requires_prescription, is_active FROM products WHERE id = $1",
          [reqItem.productId]
        );
        if (!prod || !prod.is_active || prod.is_active === 0) {
          throw new Error(`Product ${reqItem.productId} is unavailable.`);
        }

        const batches = await tx.query<{
          id: string;
          batch_number: string;
          quantity_available: number;
          purchase_price: number | null;
        }>(
          `SELECT id, batch_number, quantity_available, purchase_price
           FROM product_batches
           WHERE product_id = $1 AND is_active = $2 AND expiry_date > $3 AND quantity_available > 0
           ORDER BY expiry_date ASC`,
          [prod.id, true, todayStr]
        );

        const totalNonExpired = batches.reduce(
          (sum, b) => sum + Number(b.quantity_available),
          0
        );
        if (totalNonExpired < reqItem.quantity) {
          throw new Error(
            `Insufficient non-expired stock for ${prod.name} (available: ${totalNonExpired}).`
          );
        }

        let remaining = reqItem.quantity;
        const allocations: BatchAllocation[] = [];
        let weightedCost = 0;
        let hasCost = false;

        for (const batch of batches) {
          if (remaining <= 0) break;
          const avail = Number(batch.quantity_available);
          const take = Math.min(avail, remaining);
          const nextAvail = avail - take;

          await tx.execute(
            "UPDATE product_batches SET quantity_available = $1 WHERE id = $2 AND quantity_available >= $3",
            [nextAvail, batch.id, take]
          );
          await tx.execute(
            `INSERT INTO inventory_transactions (
              id, product_id, batch_id, transaction_type, previous_quantity, quantity_delta,
              new_quantity, reason, reference_id, admin_user_id, admin_user_name, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
            [
              `invtx-${crypto.randomUUID().slice(0, 10)}`,
              prod.id,
              batch.id,
              "ORDER_DEDUCTION",
              avail,
              -take,
              nextAvail,
              `Packed from prescription ${rxId} (${orderNumber})`,
              orderId,
              admin.id,
              admin.name,
              now,
            ]
          );

          allocations.push({
            batchId: batch.id,
            batchNumber: batch.batch_number,
            quantity: take,
          });
          const bCost =
            batch.purchase_price !== null && batch.purchase_price !== undefined
              ? Number(batch.purchase_price)
              : prod.purchase_price !== null && prod.purchase_price !== undefined
                ? Number(prod.purchase_price)
                : null;
          if (bCost !== null) {
            hasCost = true;
            weightedCost += bCost * take;
          }
          remaining -= take;
        }

        await syncProductSellableStock(tx, prod.id);

        const mrp = Number(prod.mrp);
        const unitPrice = Number(prod.price);
        const gstPercent = Number(prod.gst_percent ?? 0);
        const lineTotal = unitPrice * reqItem.quantity;
        const taxAmount =
          gstPercent > 0
            ? Number(((lineTotal * gstPercent) / (100 + gstPercent)).toFixed(2))
            : 0;

        subtotal += lineTotal;
        discountTotal += Math.max(0, (mrp - unitPrice) * reqItem.quantity);
        taxTotal += taxAmount;

        resolvedItems.push({
          productId: prod.id,
          productName: prod.name,
          productSku: prod.sku,
          mrp,
          unitPrice,
          gstPercent,
          taxAmount,
          costPrice: hasCost
            ? Number((weightedCost / reqItem.quantity).toFixed(2))
            : null,
          quantity: reqItem.quantity,
          requiresPrescription:
            prod.requires_prescription === true ||
            prod.requires_prescription === 1,
          allocations,
        });
      }

      const deliveryFee =
        parsed.data.paymentMethod === "STORE_PICKUP"
          ? 0
          : settings.freeDeliveryThreshold > 0 &&
              subtotal >= settings.freeDeliveryThreshold
            ? 0
            : settings.deliveryFee;
      const totalAmount = Number((subtotal + deliveryFee).toFixed(2));

      await tx.execute(
        `INSERT INTO orders (
          id, order_number, user_id, customer_name, customer_phone, customer_email,
          address, city, state, pincode, payment_method, payment_status, order_status,
          requires_prescription, prescription_status, prescription_notes,
          subtotal, discount_total, tax_total, delivery_fee, total_amount,
          notes, internal_notes, stock_deducted, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12, $13,
          $14, $15, $16,
          $17, $18, $19, $20, $21,
          $22, $23, $24, $25, $26
        )`,
        [
          orderId,
          orderNumber,
          rx.user_id,
          rx.patient_name,
          rx.phone,
          rx.email || settings.email,
          rx.delivery_address ||
            (parsed.data.paymentMethod === "STORE_PICKUP"
              ? "Store Counter Pickup"
              : "Address pending confirmation"),
          rx.city || "Local",
          rx.state || "India",
          rx.pincode || "000000",
          parsed.data.paymentMethod,
          "PENDING",
          "PROCESSING",
          true,
          "APPROVED",
          parsed.data.note?.trim() || "Verified & packed from doctor's receipt",
          Number(subtotal.toFixed(2)),
          Number(discountTotal.toFixed(2)),
          Number(taxTotal.toFixed(2)),
          deliveryFee,
          totalAmount,
          rx.customer_notes,
          `Packed from uploaded prescription ${rxId}`,
          true,
          now,
          now,
        ]
      );

      for (const item of resolvedItems) {
        await tx.execute(
          `INSERT INTO order_items (
            id, order_id, product_id, product_name, product_sku, mrp, unit_price,
            gst_percent, tax_amount, cost_price, quantity, requires_prescription, batch_allocations
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            `oi-${crypto.randomUUID().slice(0, 10)}`,
            orderId,
            item.productId,
            item.productName,
            item.productSku,
            item.mrp,
            item.unitPrice,
            item.gstPercent,
            item.taxAmount,
            item.costPrice,
            item.quantity,
            item.requiresPrescription,
            JSON.stringify(item.allocations),
          ]
        );
      }

      await tx.execute(
        `INSERT INTO order_status_history (
          id, order_id, from_status, to_status, note, changed_by_user_id, changed_by_name, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          `osh-${crypto.randomUUID().slice(0, 10)}`,
          orderId,
          null,
          "PROCESSING",
          parsed.data.note?.trim() ||
            `Created & packed from uploaded prescription ${rxId}`,
          admin.id,
          admin.name,
          now,
        ]
      );

      await tx.execute(
        `INSERT INTO payments (id, order_id, amount, method, status, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          `pay-${crypto.randomUUID().slice(0, 10)}`,
          orderId,
          totalAmount,
          parsed.data.paymentMethod,
          "PENDING",
          `Packed prescription order (${parsed.data.paymentMethod})`,
          now,
        ]
      );

      await tx.execute(
        `UPDATE prescriptions SET
          order_id = $1, status = $2, reviewer_notes = $3,
          reviewed_by_user_id = $4, reviewed_by_name = $5, reviewed_at = $6
         WHERE id = $7`,
        [
          orderId,
          "APPROVED",
          parsed.data.note?.trim() || "Verified and packed into order",
          admin.id,
          admin.name,
          now,
          rxId,
        ]
      );

      await tx.execute(
        `INSERT INTO prescription_history (
          id, prescription_id, from_status, to_status, note, reviewed_by_user_id, reviewed_by_name, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          `rxh-${crypto.randomUUID().slice(0, 10)}`,
          rxId,
          rx.status,
          "APPROVED",
          `Packed into Order #${orderNumber}`,
          admin.id,
          admin.name,
          now,
        ]
      );

      await logAudit(
        tx,
        admin,
        "PRESCRIPTION_PACKED_ORDER",
        "ORDER",
        orderId,
        `Packed ${resolvedItems.length} item(s) from Rx ${rxId} into Order #${orderNumber}`
      );
    });

    const order = await getOrderById(orderId);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to pack prescription order.",
      },
      { status: 400 }
    );
  }
}
