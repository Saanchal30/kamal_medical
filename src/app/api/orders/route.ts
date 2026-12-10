import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  createNotification,
  createOrderNumber,
  getOrderByNumber,
  getStoreSettings,
  listAllOrders,
  listOrdersForUser,
  syncProductSellableStock,
  todayISODate,
} from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";
import type { BatchAllocation } from "@/lib/types";

const createOrderSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().min(8).max(20),
  customerEmail: z.string().email(),
  address: z.string().min(5).max(300),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  pincode: z.string().min(4).max(12),
  paymentMethod: z.enum(["COD", "STORE_PICKUP", "ONLINE_GATEWAY"]),
  prescriptionId: z.string().optional().nullable(),
  prescriptionAcknowledged: z.boolean().optional(),
  notes: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1),
});

export async function GET() {
  const admin = await requireAdmin();
  if (admin) {
    const orders = await listAllOrders();
    return NextResponse.json({ orders });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }
  const orders = await listOrdersForUser(user.id);
  return NextResponse.json({ orders });
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    const settings = await getStoreSettings();
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check all required delivery and contact details." },
        { status: 400 }
      );
    }

    if (parsed.data.paymentMethod === "COD" && !settings.codEnabled) {
      return NextResponse.json(
        { error: "Cash on Delivery is currently disabled by the store." },
        { status: 400 }
      );
    }
    if (
      parsed.data.paymentMethod === "STORE_PICKUP" &&
      !settings.storePickupEnabled
    ) {
      return NextResponse.json(
        { error: "Store Pickup is currently disabled." },
        { status: 400 }
      );
    }
    if (
      parsed.data.paymentMethod === "ONLINE_GATEWAY" &&
      !settings.onlinePaymentEnabled
    ) {
      return NextResponse.json(
        { error: "Online payment gateway is not enabled yet." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const orderNumber = createOrderNumber();
    const orderId = `ord-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const todayStr = todayISODate();

    const txResult = await db.transaction(async (tx) => {
      let subtotal = 0;
      let discountTotal = 0;
      let taxTotal = 0;
      let requiresPrescription = false;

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
        minStockAlert: number;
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
          min_stock_alert: number;
          requires_prescription: boolean | number;
          is_active: boolean | number;
        }>(
          "SELECT id, sku, name, mrp, price, gst_percent, purchase_price, min_stock_alert, requires_prescription, is_active FROM products WHERE id = $1",
          [reqItem.productId]
        );

        if (!prod || !prod.is_active || prod.is_active === 0) {
          throw new Error(
            "UNAVAILABLE:One or more items in your cart are no longer available."
          );
        }

        // Select active, NON-EXPIRED batches ordered FEFO (earliest expiry first)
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
            `STOCK:Insufficient non-expired stock for ${prod.name}. Available: ${totalNonExpired}.`
          );
        }

        let remaining = reqItem.quantity;
        const allocations: BatchAllocation[] = [];
        let weightedCostSum = 0;
        let hasBatchCost = false;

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
              `Order ${orderNumber} allocation`,
              orderId,
              user?.id ?? null,
              parsed.data.customerName.trim(),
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
            hasBatchCost = true;
            weightedCostSum += bCost * take;
          }
          remaining -= take;
        }

        const newSellableStock = await syncProductSellableStock(tx, prod.id);

        if (newSellableStock === 0) {
          await createNotification(tx, {
            type: "OUT_OF_STOCK",
            title: "Product Out of Stock",
            message: `${prod.name} (${prod.sku}) reached 0 sellable stock after order ${orderNumber}.`,
            linkUrl: "/admin/inventory",
          });
        } else if (newSellableStock <= Number(prod.min_stock_alert ?? 10)) {
          await createNotification(tx, {
            type: "LOW_STOCK",
            title: "Low Stock Alert",
            message: `${prod.name} (${prod.sku}) has only ${newSellableStock} unit(s) remaining.`,
            linkUrl: "/admin/inventory",
          });
        }

        const isRx =
          prod.requires_prescription === true ||
          prod.requires_prescription === 1;
        if (isRx) requiresPrescription = true;

        const mrp = Number(prod.mrp);
        const unitPrice = Number(prod.price);
        const gstPercent = Number(prod.gst_percent ?? 0);
        const lineTotal = unitPrice * reqItem.quantity;
        // Inclusive GST extraction for Indian MRP/selling price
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
          costPrice: hasBatchCost
            ? Number((weightedCostSum / reqItem.quantity).toFixed(2))
            : null,
          quantity: reqItem.quantity,
          requiresPrescription: isRx,
          minStockAlert: Number(prod.min_stock_alert ?? 10),
          allocations,
        });
      }

      if (settings.minOrderValue > 0 && subtotal < settings.minOrderValue) {
        throw new Error(
          `MIN_ORDER:Minimum order value is ₹${settings.minOrderValue}.`
        );
      }

      if (requiresPrescription) {
        if (!parsed.data.prescriptionId) {
          throw new Error(
            "RX_REQUIRED:Your cart includes prescription-only medicines. Please upload a valid doctor's prescription before placing the order."
          );
        }
        if (!parsed.data.prescriptionAcknowledged) {
          throw new Error(
            "RX_ACK:Please confirm that your prescription will be verified by the pharmacist before fulfillment."
          );
        }
        const rx = await tx.queryOne<{ id: string }>(
          "SELECT id FROM prescriptions WHERE id = $1",
          [parsed.data.prescriptionId]
        );
        if (!rx) {
          throw new Error(
            "RX_MISSING:Uploaded prescription record was not found. Please re-upload."
          );
        }
      }

      const deliveryFee =
        parsed.data.paymentMethod === "STORE_PICKUP"
          ? 0
          : settings.freeDeliveryThreshold > 0 &&
              subtotal >= settings.freeDeliveryThreshold
            ? 0
            : settings.deliveryFee;

      const totalAmount = Number((subtotal + deliveryFee).toFixed(2));
      const initialOrderStatus = requiresPrescription
        ? "PRESCRIPTION_VERIFICATION"
        : "PENDING";
      const initialRxStatus = requiresPrescription
        ? "PENDING_VERIFICATION"
        : "NOT_REQUIRED";

      await tx.execute(
        `INSERT INTO orders (
          id, order_number, user_id, customer_name, customer_phone, customer_email,
          address, city, state, pincode, payment_method, payment_status, order_status,
          requires_prescription, prescription_status, subtotal, discount_total, tax_total,
          delivery_fee, total_amount, notes, stock_deducted, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18,
          $19, $20, $21, $22, $23, $24
        )`,
        [
          orderId,
          orderNumber,
          user?.id ?? null,
          parsed.data.customerName.trim(),
          parsed.data.customerPhone.trim(),
          parsed.data.customerEmail.trim(),
          parsed.data.address.trim(),
          parsed.data.city.trim(),
          parsed.data.state.trim(),
          parsed.data.pincode.trim(),
          parsed.data.paymentMethod,
          "PENDING",
          initialOrderStatus,
          requiresPrescription,
          initialRxStatus,
          Number(subtotal.toFixed(2)),
          Number(discountTotal.toFixed(2)),
          Number(taxTotal.toFixed(2)),
          deliveryFee,
          totalAmount,
          parsed.data.notes?.trim() || null,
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
          initialOrderStatus,
          requiresPrescription
            ? "Order placed with prescription pending pharmacist verification"
            : "Order placed by customer",
          user?.id ?? null,
          parsed.data.customerName.trim(),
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
          `Initial ${parsed.data.paymentMethod} payment record`,
          now,
        ]
      );

      if (requiresPrescription && parsed.data.prescriptionId) {
        await tx.execute(
          "UPDATE prescriptions SET order_id = $1 WHERE id = $2",
          [orderId, parsed.data.prescriptionId]
        );
      }

      await createNotification(tx, {
        type: "NEW_ORDER",
        title: `New Order #${orderNumber}`,
        message: `${parsed.data.customerName.trim()} placed an order for ₹${totalAmount.toFixed(2)}.`,
        linkUrl: `/admin/orders/${orderId}`,
      });

      return orderNumber;
    });

    const createdOrder = await getOrderByNumber(txResult);
    return NextResponse.json({ order: createdOrder }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (
      msg.startsWith("UNAVAILABLE:") ||
      msg.startsWith("STOCK:") ||
      msg.startsWith("MIN_ORDER:") ||
      msg.startsWith("RX_")
    ) {
      return NextResponse.json(
        { error: msg.slice(msg.indexOf(":") + 1) },
        { status: 400 }
      );
    }
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: "Unable to place order. Please try again." },
      { status: 500 }
    );
  }
}
