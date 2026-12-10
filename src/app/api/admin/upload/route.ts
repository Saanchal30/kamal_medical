import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
};

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "media").replace(
      /[^a-z0-9-_]/gi,
      ""
    );
    const folder = folderRaw || "media";

    if (!(file instanceof File) || file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Upload a valid image file under 5 MB." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_IMAGE_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Allowed formats: JPG, PNG, WEBP, SVG." },
        { status: 400 }
      );
    }

    const dir = path.join(process.cwd(), "public", "uploads", folder);
    fs.mkdirSync(dir, { recursive: true });
    const fileName = `${folder}-${crypto.randomUUID().slice(0, 10)}${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    fs.writeFileSync(path.join(dir, fileName), bytes);

    return NextResponse.json({ url: `/uploads/${folder}/${fileName}` }, { status: 201 });
  } catch (err) {
    console.error("Media upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
