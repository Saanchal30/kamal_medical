import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { listCategories, logAudit } from "@/lib/db/repositories";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(300).optional().nullable(),
  iconName: z.string().min(1).max(40).default("Pill"),
  imageUrl: z.string().max(300).optional().nullable(),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const includeInactive = searchParams.get("includeInactive") === "true";
  const allowInactive = includeInactive && Boolean(await requireAdmin());
  const categories = await listCategories(allowInactive);
  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = categorySchema.safeParse({
    ...body,
    displayOrder: Number(body.displayOrder ?? 0),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid category details" }, { status: 400 });
  }
  const db = await getDb();
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`;
  const slug = slugify(parsed.data.name) || id;
  await db.execute(
    `INSERT INTO categories (id, name, slug, description, icon_name, image_url, display_order, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      parsed.data.name.trim(),
      slug,
      parsed.data.description?.trim() || null,
      parsed.data.iconName.trim(),
      parsed.data.imageUrl?.trim() || null,
      parsed.data.displayOrder,
      parsed.data.isActive,
    ]
  );
  await logAudit(db, admin, "CATEGORY_CREATED", "CATEGORY", id, parsed.data.name.trim());
  const categories = await listCategories(true);
  return NextResponse.json({ categories }, { status: 201 });
}
