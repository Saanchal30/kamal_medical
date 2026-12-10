import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getDrugSetuProductDetail,
  isDrugSetuConfigured,
} from "@/lib/drugsetu";

export async function GET(
  _req: Request,
  context: { params: Promise<{ productId: string }> }
) {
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

  const { productId } = await context.params;
  try {
    const product = await getDrugSetuProductDetail(productId);
    return NextResponse.json({ product });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch DrugSetu product.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
