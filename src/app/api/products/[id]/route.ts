import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { getProductById, logAudit } from "@/lib/db/repositories";

const updateProductSchema = z.object({
  sku: z.string().min(2).max(40).optional(),
  name: z.string().min(2).max(160).optional(),
  genericName: z.string().max(160).optional().nullable(),
  brand: z.string().min(1).max(100).optional(),
  manufacturer: z.string().max(140).optional().nullable(),
  categoryId: z.string().min(1).optional(),
  description: z.string().min(5).max(3000).optional(),
  composition: z.string().max(400).optional().nullable(),
  strength: z.string().max(80).optional().nullable(),
  dosageForm: z.string().max(80).optional().nullable(),
  packSize: z.string().max(80).optional().nullable(),
  usageInfo: z.string().max(1000).optional().nullable(),
  purchasePrice: z.number().min(0).optional().nullable(),
  mrp: z.number().positive().optional(),
  price: z.number().positive().optional(),
  gstPercent: z.number().min(0).max(28).optional(),
  minStockAlert: z.number().int().min(0).optional(),
  requiresPrescription: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isBestseller: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  showOnHomepage: z.boolean().optional(),
  isActive: z.boolean().optional(),
  imageUrl: z.string().min(1).optional(),
  galleryUrls: z.array(z.string()).optional(),
  isSampleData: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ product });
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
  const existing = await getProductById(id);
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateProductSchema.safeParse({
    ...body,
    ...(body.mrp !== undefined ? { mrp: Number(body.mrp) } : {}),
    ...(body.price !== undefined ? { price: Number(body.price) } : {}),
    ...(body.gstPercent !== undefined ? { gstPercent: Number(body.gstPercent) } : {}),
    ...(body.minStockAlert !== undefined
      ? { minStockAlert: Number(body.minStockAlert) }
      : {}),
    ...(body.purchasePrice !== undefined
      ? {
          purchasePrice:
            body.purchasePrice === "" || body.purchasePrice === null
              ? null
              : Number(body.purchasePrice),
        }
      : {}),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid product fields", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const merged = { ...existing, ...parsed.data };
  const discountPercent =
    merged.mrp > merged.price
      ? Math.round(((merged.mrp - merged.price) / merged.mrp) * 10000) / 100
      : 0;
  const gallery =
    parsed.data.galleryUrls ??
    (parsed.data.imageUrl
      ? [parsed.data.imageUrl]
      : existing.galleryUrls);

  const db = await getDb();
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.execute(
      `UPDATE products SET
        sku = $1, name = $2, generic_name = $3, brand = $4, manufacturer = $5, category_id = $6,
        description = $7, composition = $8, strength = $9, dosage_form = $10, pack_size = $11,
        usage_info = $12, purchase_price = $13, mrp = $14, price = $15, discount_percent = $16,
        gst_percent = $17, min_stock_alert = $18, requires_prescription = $19,
        is_popular = $20, is_bestseller = $21, is_featured = $22, show_on_homepage = $23,
        is_active = $24, image_url = $25, gallery_urls = $26, is_sample_data = $27, updated_at = $28
       WHERE id = $29`,
      [
        merged.sku,
        merged.name,
        merged.genericName,
        merged.brand,
        merged.manufacturer,
        merged.categoryId,
        merged.description,
        merged.composition,
        merged.strength,
        merged.dosageForm,
        merged.packSize,
        merged.usageInfo,
        merged.purchasePrice,
        merged.mrp,
        merged.price,
        discountPercent,
        merged.gstPercent,
        merged.minStockAlert,
        merged.requiresPrescription,
        merged.isPopular,
        merged.isBestseller,
        merged.isFeatured,
        merged.showOnHomepage,
        merged.isActive,
        merged.imageUrl,
        JSON.stringify(gallery),
        merged.isSampleData,
        now,
        id,
      ]
    );

    await logAudit(
      tx,
      admin,
      "PRODUCT_UPDATED",
      "PRODUCT",
      id,
      `Updated ${merged.name} (${merged.sku})`
    );
  });

  const updated = await getProductById(id);
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const db = await getDb();
  const usedInOrder = await db.queryOne<{ id: string }>(
    "SELECT id FROM order_items WHERE product_id = $1 LIMIT 1",
    [id]
  );
  if (usedInOrder) {
    await db.execute("UPDATE products SET is_active = $1 WHERE id = $2", [false, id]);
    await logAudit(db, admin, "PRODUCT_ARCHIVED", "PRODUCT", id, "Archived product with existing orders");
    return NextResponse.json({ ok: true, archived: true });
  }
  await db.execute("DELETE FROM products WHERE id = $1", [id]);
  await logAudit(db, admin, "PRODUCT_DELETED", "PRODUCT", id, "Deleted product");
  return NextResponse.json({ ok: true });
}
