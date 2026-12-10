import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  getProductById,
  listProducts,
  logAudit,
  syncProductSellableStock,
} from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const createProductSchema = z.object({
  sku: z.string().min(2).max(40),
  name: z.string().min(2).max(160),
  genericName: z.string().max(160).optional().nullable(),
  brand: z.string().min(1).max(100),
  manufacturer: z.string().max(140).optional().nullable(),
  categoryId: z.string().min(1),
  description: z.string().min(5).max(3000),
  composition: z.string().max(400).optional().nullable(),
  strength: z.string().max(80).optional().nullable(),
  dosageForm: z.string().max(80).optional().nullable(),
  packSize: z.string().max(80).optional().nullable(),
  usageInfo: z.string().max(1000).optional().nullable(),
  purchasePrice: z.number().min(0).optional().nullable(),
  mrp: z.number().positive(),
  price: z.number().positive(),
  gstPercent: z.number().min(0).max(28).default(0),
  stock: z.number().int().min(0).default(0),
  minStockAlert: z.number().int().min(0).default(10),
  batchNumber: z.string().max(60).optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  requiresPrescription: z.boolean().default(false),
  isPopular: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  showOnHomepage: z.boolean().default(true),
  isActive: z.boolean().default(true),
  imageUrl: z.string().min(1),
  galleryUrls: z.array(z.string()).optional(),
  isSampleData: z.boolean().default(false),
});

export async function GET(req: Request) {
  await ensureSeeded();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || undefined;
  const category = searchParams.get("category") || undefined;
  const brand = searchParams.get("brand") || undefined;
  const minPriceRaw = searchParams.get("minPrice");
  const maxPriceRaw = searchParams.get("maxPrice");
  const sort = (searchParams.get("sort") || "popular") as
    | "popular"
    | "price-asc"
    | "price-desc"
    | "newest";
  const page = Number(searchParams.get("page") || "1");
  const limit = Number(searchParams.get("limit") || "50");
  const includeInactive = searchParams.get("includeInactive") === "true";

  let allowInactive = false;
  if (includeInactive) {
    const admin = await requireAdmin();
    allowInactive = Boolean(admin);
  }

  const result = await listProducts({
    search,
    category,
    brand,
    minPrice: minPriceRaw ? Number(minPriceRaw) : undefined,
    maxPrice: maxPriceRaw ? Number(maxPriceRaw) : undefined,
    sort,
    includeInactive: allowInactive,
    page: Number.isNaN(page) ? 1 : page,
    limit: Number.isNaN(limit) ? 50 : limit,
  });

  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createProductSchema.safeParse({
      ...body,
      mrp: Number(body.mrp),
      price: Number(body.price),
      gstPercent: Number(body.gstPercent ?? 0),
      stock: Number(body.stock ?? 0),
      minStockAlert: Number(body.minStockAlert ?? 10),
      purchasePrice:
        body.purchasePrice !== undefined &&
        body.purchasePrice !== "" &&
        body.purchasePrice !== null
          ? Number(body.purchasePrice)
          : null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product details", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const baseSlug = slugify(parsed.data.name) || id;
    const existingSlug = await db.queryOne<{ id: string }>(
      "SELECT id FROM products WHERE slug = $1",
      [baseSlug]
    );
    const slug = existingSlug ? `${baseSlug}-${id.slice(-4)}` : baseSlug;
    const now = new Date().toISOString();
    const discountPercent =
      parsed.data.mrp > parsed.data.price
        ? Math.round(
            ((parsed.data.mrp - parsed.data.price) / parsed.data.mrp) * 10000
          ) / 100
        : 0;
    const gallery =
      parsed.data.galleryUrls && parsed.data.galleryUrls.length > 0
        ? parsed.data.galleryUrls
        : [parsed.data.imageUrl.trim()];

    await db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO products (
          id, sku, name, generic_name, slug, brand, manufacturer, category_id,
          description, composition, strength, dosage_form, pack_size, usage_info,
          purchase_price, mrp, price, discount_percent, gst_percent, stock, min_stock_alert,
          requires_prescription, is_popular, is_bestseller, is_featured, show_on_homepage, is_active,
          image_url, gallery_urls, is_sample_data, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18, $19, $20, $21,
          $22, $23, $24, $25, $26, $27,
          $28, $29, $30, $31, $32
        )`,
        [
          id,
          parsed.data.sku.trim(),
          parsed.data.name.trim(),
          parsed.data.genericName?.trim() || null,
          slug,
          parsed.data.brand.trim(),
          parsed.data.manufacturer?.trim() || null,
          parsed.data.categoryId,
          parsed.data.description.trim(),
          parsed.data.composition?.trim() || null,
          parsed.data.strength?.trim() || null,
          parsed.data.dosageForm?.trim() || null,
          parsed.data.packSize?.trim() || null,
          parsed.data.usageInfo?.trim() || null,
          parsed.data.purchasePrice ?? null,
          parsed.data.mrp,
          parsed.data.price,
          discountPercent,
          parsed.data.gstPercent,
          0,
          parsed.data.minStockAlert,
          parsed.data.requiresPrescription,
          parsed.data.isPopular,
          parsed.data.isBestseller,
          parsed.data.isFeatured,
          parsed.data.showOnHomepage,
          parsed.data.isActive,
          parsed.data.imageUrl.trim(),
          JSON.stringify(gallery),
          parsed.data.isSampleData,
          now,
          now,
        ]
      );

      if (parsed.data.stock > 0) {
        const batchId = `batch-${crypto.randomUUID().slice(0, 8)}`;
        const defaultExpiry = new Date(Date.now() + 365 * 86400 * 1000)
          .toISOString()
          .slice(0, 10);
        const expiryDate = parsed.data.expiryDate?.trim() || defaultExpiry;
        const batchNumber =
          parsed.data.batchNumber?.trim() ||
          `B-${parsed.data.sku.trim().slice(0, 8)}-${new Date().getFullYear().toString().slice(-2)}`;

        await tx.execute(
          `INSERT INTO product_batches (
            id, product_id, supplier_id, batch_number, expiry_date, purchase_price,
            quantity_received, quantity_available, received_at, notes, is_active
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            batchId,
            id,
            parsed.data.supplierId || null,
            batchNumber,
            expiryDate,
            parsed.data.purchasePrice ?? null,
            parsed.data.stock,
            parsed.data.stock,
            now,
            "Initial stock on product creation",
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
            id,
            batchId,
            "STOCK_IN",
            0,
            parsed.data.stock,
            parsed.data.stock,
            "Initial batch received",
            id,
            admin.id,
            admin.name,
            now,
          ]
        );

        await syncProductSellableStock(tx, id);
      }

      await logAudit(
        tx,
        admin,
        "PRODUCT_CREATED",
        "PRODUCT",
        id,
        `Created ${parsed.data.name.trim()} (${parsed.data.sku.trim()})`
      );
    });

    const created = await getProductById(id);
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    console.error("Create product error:", err);
    return NextResponse.json(
      { error: "Unable to create product (ensure SKU is unique)." },
      { status: 500 }
    );
  }
}
