import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listCustomerSummaries } from "@/lib/db/repositories";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const customers = await listCustomerSummaries();
  return NextResponse.json({ customers });
}
