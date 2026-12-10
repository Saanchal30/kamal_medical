import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { logAudit } from "@/lib/db/repositories";

const updateCatSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().max(300).optional().nullable(),
  iconName: z.string().min(1).max(40).optional(),
  imageUrl: z.string().max(300).optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const db = await getDb();
  const existing = await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM categories WHERE id = $1",
    [id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateCatSchema.safeParse({
    ...body,
    ...(body.displayOrder !== undefined
      ? { displayOrder: Number(body.displayOrder) }
      : {}),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid fields" }, { status: 400 });
  }

  await db.execute(
    `UPDATE categories SET name = $1, description = $2, icon_name = $3, image_url = $4, display_order = $5, is_active = $6
     WHERE id = $7`,
    [
      parsed.data.name?.trim() ?? String(existing.name),
      parsed.data.description !== undefined
        ? parsed.data.description
        : (existing.description as string | null),
      parsed.data.iconName ?? String(existing.icon_name),
      parsed.data.imageUrl !== undefined
        ? parsed.data.imageUrl
        : (existing.image_url as string | null),
      parsed.data.displayOrder ?? Number(existing.display_order),
      parsed.data.isActive ?? Boolean(existing.is_active),
      id,
    ]
  );
  await logAudit(db, admin, "CATEGORY_UPDATED", "CATEGORY", id, parsed.data.name || String(existing.name));
  return NextResponse.json({ ok: true });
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
  const used = await db.queryOne<{ id: string }>(
    "SELECT id FROM products WHERE category_id = $1 LIMIT 1",
    [id]
  );
  if (used) {
    return NextResponse.json(
      { error: "Cannot delete a category that still has products assigned." },
      { status: 400 }
    );
  }
  await db.execute("DELETE FROM categories WHERE id = $1", [id]);
  await logAudit(db, admin, "CATEGORY_DELETED", "CATEGORY", id, "Deleted category");
  return NextResponse.json({ ok: true });
}
