import { NextResponse } from "next/server";
import {
  isDrugSetuConfigured,
  searchDrugSetuMedicines,
} from "@/lib/drugsetu";

export async function GET(req: Request) {
  if (!isDrugSetuConfigured()) {
    return NextResponse.json({ configured: false, results: [] });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  if (q.trim().length < 2) {
    return NextResponse.json({ configured: true, results: [] });
  }

  try {
    const results = await searchDrugSetuMedicines(q);
    return NextResponse.json({ configured: true, results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Medicine lookup unavailable.";
    return NextResponse.json(
      { configured: true, results: [], error: message },
      { status: 502 }
    );
  }
}
