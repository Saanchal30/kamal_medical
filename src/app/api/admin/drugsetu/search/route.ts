import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  isDrugSetuConfigured,
  searchDrugSetuMedicines,
} from "@/lib/drugsetu";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  if (!isDrugSetuConfigured()) {
    return NextResponse.json(
      { error: "DrugSetu API key is not configured on the server." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  if (q.trim().length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await searchDrugSetuMedicines(q);
    return NextResponse.json({ results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to query DrugSetu API.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
