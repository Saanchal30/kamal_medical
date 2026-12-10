import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";

const updateBannerSchema = z.object({
  slot: z.string().min(1).max(30).optional(),
  badge: z.string().max(60).optional().nullable(),
  title: z.string().min(2).max(160).optional(),
  subtitle: z.string().max(240).optional().nullable(),
  ctaLabel: z.string().min(1).max(50).optional(),
  ctaHref: z.string().min(1).max(200).optional(),
  imageUrl: z.string().min(1).max(300).optional(),
  bgTone: z.string().optional(),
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
    "SELECT * FROM banners WHERE id = $1",
    [id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Banner not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateBannerSchema.safeParse({
    ...body,
    ...(body.displayOrder !== undefined
      ? { displayOrder: Number(body.displayOrder) }
      : {}),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid banner fields" }, { status: 400 });
  }

  await db.execute(
    `UPDATE banners SET
      slot = $1, badge = $2, title = $3, subtitle = $4, cta_label = $5, cta_href = $6,
      image_url = $7, bg_tone = $8, display_order = $9, is_active = $10
     WHERE id = $11`,
    [
      parsed.data.slot ?? String(existing.slot),
      parsed.data.badge !== undefined
        ? parsed.data.badge
        : (existing.badge as string | null),
      parsed.data.title ?? String(existing.title),
      parsed.data.subtitle !== undefined
        ? parsed.data.subtitle
        : (existing.subtitle as string | null),
      parsed.data.ctaLabel ?? String(existing.cta_label),
      parsed.data.ctaHref ?? String(existing.cta_href),
      parsed.data.imageUrl ?? String(existing.image_url),
      parsed.data.bgTone ?? String(existing.bg_tone),
      parsed.data.displayOrder ?? Number(existing.display_order),
      parsed.data.isActive ?? Boolean(existing.is_active),
      id,
    ]
  );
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
  await db.execute("DELETE FROM banners WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
