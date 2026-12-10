import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  createNotification,
  listInventoryTransactions,
  listProductBatches,
  listProducts,
  listSuppliers,
  logAudit,
  syncProductSellableStock,
} from "@/lib/db/repositories";

const addBatchSchema = z.object({
  action: z.literal("add_batch"),
  productId: z.string().min(1),
  supplierId: z.string().optional().nullable(),
  batchNumber: z.string().min(1).max(60),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  purchasePrice: z.number().min(0).optional().nullable(),
  quantityReceived: z.number().int().min(1),
  notes: z.string().max(400).optional().nullable(),
});

const adjustBatchSchema = z.object({
  action: z.literal("adjust_batch"),
  batchId: z.string().min(1),
  newQuantity: z.number().int().min(0),
  reason: z.string().min(3).max(400),
});

const addSupplierSchema = z.object({
  action: z.literal("add_supplier"),
  name: z.string().min(2).max(140),
  contactPerson: z.string().max(120).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().max(300).optional().nullable(),
  gstin: z.string().max(30).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const [productRes, batches, suppliers, transactions] = await Promise.all([
    listProducts({ includeInactive: true, limit: 1000 }),
    listProductBatches(),
    listSuppliers(),
    listInventoryTransactions(150),
  ]);

  return NextResponse.json({
    products: productRes.products,
    batches,
    suppliers,
    transactions,
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json();
  const db = await getDb();
  const now = new Date().toISOString();

  if (body.action === "add_supplier") {
    const parsed = addSupplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid supplier fields" }, { status: 400 });
    }
    const id = `sup-${crypto.randomUUID().slice(0, 8)}`;
    await db.execute(
      `INSERT INTO suppliers (id, name, contact_person, phone, email, address, gstin, notes, is_active, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        parsed.data.name.trim(),
        parsed.data.contactPerson?.trim() || null,
        parsed.data.phone?.trim() || null,
        parsed.data.email?.trim() || null,
        parsed.data.address?.trim() || null,
        parsed.data.gstin?.trim() || null,
        parsed.data.notes?.trim() || null,
        true,
        now,
      ]
    );
    await logAudit(db, admin, "SUPPLIER_CREATED", "SUPPLIER", id, parsed.data.name.trim());
    const suppliers = await listSuppliers();
    return NextResponse.json({ suppliers }, { status: 201 });
  }

  if (body.action === "add_batch") {
    const parsed = addBatchSchema.safeParse({
      ...body,
      quantityReceived: Number(body.quantityReceived),
      purchasePrice:
        body.purchasePrice !== undefined &&
        body.purchasePrice !== "" &&
        body.purchasePrice !== null
          ? Number(body.purchasePrice)
          : null,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid batch fields" }, { status: 400 });
    }

    const batchId = `batch-${crypto.randomUUID().slice(0, 8)}`;
    await db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO product_batches (
          id, product_id, supplier_id, batch_number, expiry_date, purchase_price,
          quantity_received, quantity_available, received_at, notes, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          batchId,
          parsed.data.productId,
          parsed.data.supplierId || null,
          parsed.data.batchNumber.trim(),
          parsed.data.expiryDate,
          parsed.data.purchasePrice ?? null,
          parsed.data.quantityReceived,
          parsed.data.quantityReceived,
          now,
          parsed.data.notes?.trim() || null,
          true,
        ]
      );

      await tx.execute(
        `INSERT INTO inventory_transactions (
          id, product_id, batch_id, transaction_type, previous_quantity, quantity_delta,
          new_quantity, reason, reference_id, admin_user_id, admin_user_name, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          `invtx-${crypto.randomUUID().slice(0, 10)}`,
          parsed.data.productId,
          batchId,
          "STOCK_IN",
          0,
          parsed.data.quantityReceived,
          parsed.data.quantityReceived,
          parsed.data.notes?.trim() || `Stock-in batch ${parsed.data.batchNumber}`,
          batchId,
          admin.id,
          admin.name,
          now,
        ]
      );

      await syncProductSellableStock(tx, parsed.data.productId);
      await logAudit(
        tx,
        admin,
        "BATCH_ADDED",
        "PRODUCT_BATCH",
        batchId,
        `Batch ${parsed.data.batchNumber} (+${parsed.data.quantityReceived}) exp ${parsed.data.expiryDate}`
      );
    });

    return NextResponse.json({ ok: true, batchId }, { status: 201 });
  }

  if (body.action === "adjust_batch") {
    const parsed = adjustBatchSchema.safeParse({
      ...body,
      newQuantity: Number(body.newQuantity),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide batch, non-negative quantity, and adjustment reason." },
        { status: 400 }
      );
    }

    await db.transaction(async (tx) => {
      const batch = await tx.queryOne<{
        id: string;
        product_id: string;
        batch_number: string;
        quantity_available: number;
      }>(
        "SELECT id, product_id, batch_number, quantity_available FROM product_batches WHERE id = $1",
        [parsed.data.batchId]
      );
      if (!batch) {
        throw new Error("NOT_FOUND");
      }
      const prev = Number(batch.quantity_available);
      const next = parsed.data.newQuantity;
      const delta = next - prev;
      const txType = delta >= 0 ? "ADJUSTMENT" : "STOCK_OUT";

      await tx.execute(
        "UPDATE product_batches SET quantity_available = $1 WHERE id = $2",
        [next, batch.id]
      );

      await tx.execute(
        `INSERT INTO inventory_transactions (
          id, product_id, batch_id, transaction_type, previous_quantity, quantity_delta,
          new_quantity, reason, reference_id, admin_user_id, admin_user_name, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          `invtx-${crypto.randomUUID().slice(0, 10)}`,
          batch.product_id,
          batch.id,
          txType,
          prev,
          delta,
          next,
          parsed.data.reason.trim(),
          batch.id,
          admin.id,
          admin.name,
          now,
        ]
      );

      const newSellable = await syncProductSellableStock(tx, batch.product_id);
      const prod = await tx.queryOne<{ name: string; min_stock_alert: number }>(
        "SELECT name, min_stock_alert FROM products WHERE id = $1",
        [batch.product_id]
      );
      if (prod && newSellable <= Number(prod.min_stock_alert)) {
        await createNotification(tx, {
          type: newSellable === 0 ? "OUT_OF_STOCK" : "LOW_STOCK",
          title: newSellable === 0 ? "Out of Stock Alert" : "Low Stock Alert",
          message: `${prod.name} sellable stock is now ${newSellable}.`,
          linkUrl: "/admin/inventory",
        });
      }

      await logAudit(
        tx,
        admin,
        "STOCK_ADJUSTED",
        "PRODUCT_BATCH",
        batch.id,
        `Batch ${batch.batch_number}: ${prev} -> ${next} (${parsed.data.reason.trim()})`
      );
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported inventory action" }, { status: 400 });
}
