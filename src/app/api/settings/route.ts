import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  getStoreSettings,
  logAudit,
  updateStoreSettings,
} from "@/lib/db/repositories";

const settingsSchema = z.object({
  storeName: z.string().min(2).max(120).optional(),
  tagline: z.string().min(2).max(200).optional(),
  logoUrl: z.string().min(1).max(300).optional(),
  announcementText: z.string().min(2).max(240).optional(),
  heroBadge: z.string().max(100).optional(),
  heroHeading: z.string().max(180).optional(),
  heroDescription: z.string().max(1000).optional(),
  ownerName: z.string().min(2).max(120).optional(),
  ownerRole: z.string().min(2).max(120).optional(),
  ownerBio: z.string().min(10).max(1500).optional(),
  ownerImageUrl: z.string().min(1).max(300).optional(),
  storeImageUrl: z.string().min(1).max(300).optional(),
  addressLine: z.string().min(2).max(240).optional(),
  cityStatePin: z.string().min(2).max(180).optional(),
  phone: z.string().min(5).max(40).optional(),
  whatsappNumber: z.string().min(5).max(40).optional(),
  email: z.string().email().optional(),
  businessHours: z.string().min(2).max(200).optional(),
  mapEmbedUrl: z.string().max(600).optional(),
  gstin: z.string().max(30).optional(),
  minOrderValue: z.number().min(0).optional(),
  codEnabled: z.boolean().optional(),
  storePickupEnabled: z.boolean().optional(),
  onlinePaymentEnabled: z.boolean().optional(),
  onlinePaymentLabel: z.string().max(160).optional(),
  deliveryFee: z.number().min(0).optional(),
  freeDeliveryThreshold: z.number().min(0).optional(),
  socialLinks: z
    .object({
      facebook: z.string().max(300).optional(),
      instagram: z.string().max(300).optional(),
      twitter: z.string().max(300).optional(),
      youtube: z.string().max(300).optional(),
    })
    .optional(),
  homepageSections: z
    .object({
      hero: z.boolean(),
      categories: z.boolean(),
      banners: z.boolean(),
      showcase: z.boolean(),
      bestSellers: z.boolean(),
      medicines: z.boolean(),
      recent: z.boolean(),
      aboutStore: z.boolean(),
      trustStrip: z.boolean(),
      ownerIntro: z.boolean(),
    })
    .optional(),
});

export async function GET() {
  const settings = await getStoreSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = settingsSchema.safeParse({
    ...body,
    ...(body.deliveryFee !== undefined
      ? { deliveryFee: Number(body.deliveryFee) }
      : {}),
    ...(body.freeDeliveryThreshold !== undefined
      ? { freeDeliveryThreshold: Number(body.freeDeliveryThreshold) }
      : {}),
    ...(body.minOrderValue !== undefined
      ? { minOrderValue: Number(body.minOrderValue) }
      : {}),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid store settings fields" },
      { status: 400 }
    );
  }
  const updated = await updateStoreSettings(parsed.data);
  const db = await getDb();
  await logAudit(
    db,
    admin,
    "SETTINGS_UPDATED",
    "STORE_SETTINGS",
    "default",
    "Updated store settings / homepage configuration"
  );
  return NextResponse.json({ settings: updated });
}
