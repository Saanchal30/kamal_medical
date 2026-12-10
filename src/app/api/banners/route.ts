import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { listBanners } from "@/lib/db/repositories";

const bannerSchema = z.object({
  slot: z.string().min(1).max(30),
  badge: z.string().max(60).optional().nullable(),
  title: z.string().min(2).max(160),
  subtitle: z.string().max(240).optional().nullable(),
  ctaLabel: z.string().min(1).max(50),
  ctaHref: z.string().min(1).max(200),
  imageUrl: z.string().min(1).max(300),
  bgTone: z.string().default("blue"),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const includeInactive = searchParams.get("includeInactive") === "true";
  const allowInactive = includeInactive && Boolean(await requireAdmin());
  const banners = await listBanners(allowInactive);
  return NextResponse.json({ banners });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = bannerSchema.safeParse({
    ...body,
    displayOrder: Number(body.displayOrder ?? 0),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid banner fields" }, { status: 400 });
  }
  const db = await getDb();
  const id = `ban-${crypto.randomUUID().slice(0, 8)}`;
  await db.execute(
    `INSERT INTO banners (id, slot, badge, title, subtitle, cta_label, cta_href, image_url, bg_tone, display_order, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      id,
      parsed.data.slot,
      parsed.data.badge?.trim() || null,
      parsed.data.title.trim(),
      parsed.data.subtitle?.trim() || null,
      parsed.data.ctaLabel.trim(),
      parsed.data.ctaHref.trim(),
      parsed.data.imageUrl.trim(),
      parsed.data.bgTone,
      parsed.data.displayOrder,
      parsed.data.isActive,
    ]
  );
  const banners = await listBanners(true);
  return NextResponse.json({ banners }, { status: 201 });
}
