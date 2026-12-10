import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { ensureSeeded } from "@/lib/db/seed";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await getDb();
  const rx = await db.queryOne<{
    id: string;
    user_id: string | null;
    file_name: string;
    storage_path: string | null;
    file_url: string;
    mime_type: string;
  }>(
    "SELECT id, user_id, file_name, storage_path, file_url, mime_type FROM prescriptions WHERE id = $1",
    [id]
  );

  if (!rx) {
    return NextResponse.json({ error: "Prescription not found" }, { status: 404 });
  }

  if (user.role !== "ADMIN" && rx.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fileKey = path.basename(rx.storage_path || rx.file_url || "");
  const privatePath = path.join(process.cwd(), "storage", "prescriptions", fileKey);
  const legacyPath = path.join(process.cwd(), "public", "uploads", "prescriptions", fileKey);

  const resolvedPath = fs.existsSync(privatePath)
    ? privatePath
    : fs.existsSync(legacyPath)
      ? legacyPath
      : null;

  if (!resolvedPath) {
    return NextResponse.json({ error: "Prescription file missing" }, { status: 404 });
  }

  const bytes = fs.readFileSync(resolvedPath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": rx.mime_type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${rx.file_name.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
