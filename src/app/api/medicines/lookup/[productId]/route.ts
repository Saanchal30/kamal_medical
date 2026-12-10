import { NextResponse } from "next/server";
import {
  getDrugSetuProductDetail,
  isDrugSetuConfigured,
} from "@/lib/drugsetu";

export async function GET(
  _req: Request,
  context: { params: Promise<{ productId: string }> }
) {
  if (!isDrugSetuConfigured()) {
    return NextResponse.json(
      { error: "Medicine database lookup is not configured." },
      { status: 503 }
    );
  }

  const { productId } = await context.params;
  try {
    const product = await getDrugSetuProductDetail(productId);
    return NextResponse.json({ product });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to load medicine details.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
