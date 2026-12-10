import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  listCategories,
  logAudit,
  syncProductSellableStock,
} from "@/lib/db/repositories";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const csvText = String(body.csv || "").trim();
    if (!csvText) {
      return NextResponse.json({ error: "CSV content is empty." }, { status: 400 });
    }

    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return NextResponse.json(
        { error: "CSV must include a header row and at least one product row." },
        { status: 400 }
      );
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (name: string) => headers.indexOf(name);

    const categories = await listCategories(true);
    const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
    const catBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c.id]));
    const fallbackCatId = categories[0]?.id || "cat-medicines";

    const db = await getDb();
    let importedCount = 0;
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      for (let r = 1; r < lines.length; r++) {
        const cols = parseCsvLine(lines[r]);
        const get = (field: string) => {
          const i = idx(field);
          return i >= 0 ? cols[i] || "" : "";
        };

        const sku = get("sku");
        const name = get("name");
        const brand = get("brand") || "Generic";
        const mrp = Number(get("mrp") || get("price"));
        const price = Number(get("price") || mrp);
        if (!sku || !name || Number.isNaN(mrp) || mrp <= 0 || Number.isNaN(price) || price <= 0) {
          continue;
        }

        const catInput = get("category").toLowerCase();
        const categoryId =
          catByName.get(catInput) || catBySlug.get(catInput) || fallbackCatId;

        const existing = await tx.queryOne<{ id: string }>(
          "SELECT id FROM products WHERE sku = $1",
          [sku]
        );
        if (existing) continue;

        const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
        const slug = `${slugify(name) || id}-${id.slice(-4)}`;
        const stock = Math.max(0, Math.floor(Number(get("stock") || "0")));
        const requiresRx = ["true", "yes", "1"].includes(
          get("requires_prescription").toLowerCase()
        );
        const gstPercent = Number(get("gst_percent") || "0") || 0;
        const purchasePriceRaw = get("purchase_price");
        const purchasePrice = purchasePriceRaw ? Number(purchasePriceRaw) : null;
        const discountPercent =
          mrp > price ? Math.round(((mrp - price) / mrp) * 10000) / 100 : 0;

        await tx.execute(
          `INSERT INTO products (
            id, sku, name, generic_name, slug, brand, manufacturer, category_id,
            description, composition, strength, dosage_form, pack_size,
            purchase_price, mrp, price, discount_percent, gst_percent, stock, min_stock_alert,
            requires_prescription, show_on_homepage, is_active, image_url, gallery_urls,
            is_sample_data, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25,
            $26, $27, $28
          )`,
          [
            id,
            sku,
            name,
            get("generic_name") || null,
            slug,
            brand,
            get("manufacturer") || null,
            categoryId,
            get("description") || `${name} by ${brand}`,
            get("composition") || null,
            get("strength") || null,
            get("dosage_form") || null,
            get("pack_size") || null,
            purchasePrice,
            mrp,
            price,
            discountPercent,
            gstPercent,
            0,
            Math.max(0, Math.floor(Number(get("min_stock_alert") || "10"))),
            requiresRx,
            true,
            true,
            get("image_url") || "/images/products/medicine-strip.svg",
            JSON.stringify([get("image_url") || "/images/products/medicine-strip.svg"]),
            false,
            now,
            now,
          ]
        );

        if (stock > 0) {
          const batchId = `batch-${crypto.randomUUID().slice(0, 8)}`;
          const expiry =
            get("expiry_date") ||
            new Date(Date.now() + 365 * 86400 * 1000).toISOString().slice(0, 10);
          const batchNum = get("batch_number") || `IMP-${sku.slice(0, 8)}`;
          await tx.execute(
            `INSERT INTO product_batches (
              id, product_id, batch_number, expiry_date, purchase_price,
              quantity_received, quantity_available, received_at, notes, is_active
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              batchId,
              id,
              batchNum,
              expiry,
              purchasePrice,
              stock,
              stock,
              now,
              "CSV Bulk Import",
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
              stock,
              stock,
              "CSV bulk import",
              id,
              admin.id,
              admin.name,
              now,
            ]
          );
          await syncProductSellableStock(tx, id);
        }

        importedCount++;
      }

      await logAudit(
        tx,
        admin,
        "PRODUCTS_CSV_IMPORTED",
        "PRODUCT",
        null,
        `Imported ${importedCount} products via CSV`
      );
    });

    return NextResponse.json({ ok: true, importedCount });
  } catch (err) {
    console.error("CSV import error:", err);
    return NextResponse.json(
      { error: "Failed to import CSV rows." },
      { status: 500 }
    );
  }
}
