import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  listCustomerSummaries,
  listOrdersForUser,
  logAudit,
} from "@/lib/db/repositories";

const patchCustomerSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const summaries = await listCustomerSummaries();
  const customer = summaries.find((c) => c.id === id);
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }
  const orders = await listOrdersForUser(id);
  return NextResponse.json({ customer, orders });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid account status" }, { status: 400 });
  }
  const db = await getDb();
  await db.execute("UPDATE users SET status = $1 WHERE id = $2 AND role = 'CUSTOMER'", [
    parsed.data.status,
    id,
  ]);
  await logAudit(
    db,
    admin,
    "CUSTOMER_STATUS_UPDATED",
    "USER",
    id,
    `Customer status set to ${parsed.data.status}`
  );
  return NextResponse.json({ ok: true });
}
