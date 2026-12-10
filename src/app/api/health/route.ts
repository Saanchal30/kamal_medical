import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { ensureSeeded } from "@/lib/db/seed";

export async function GET() {
  await ensureSeeded();
  const db = await getDb();
  const row = await db.queryOne<{ count: number | string }>(
    "SELECT COUNT(*) as count FROM products"
  );
  return NextResponse.json({
    ok: true,
    dialect: db.dialect,
    productsCount: Number(row?.count ?? 0),
  });
}
