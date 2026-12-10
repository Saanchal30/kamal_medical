import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDashboardAnalytics } from "@/lib/db/analytics";
import {
  listAllOrders,
  listBanners,
  listCategories,
  listContactMessages,
  listCustomerSummaries,
  listPrescriptions,
  listProducts,
} from "@/lib/db/repositories";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const [
    analytics,
    productResult,
    categories,
    orders,
    prescriptions,
    customers,
    banners,
    messages,
  ] = await Promise.all([
    getDashboardAnalytics({ range: "30d" }),
    listProducts({ includeInactive: true, limit: 500 }),
    listCategories(true),
    listAllOrders(),
    listPrescriptions(),
    listCustomerSummaries(),
    listBanners(true),
    listContactMessages(),
  ]);

  return NextResponse.json({
    analytics,
    products: productResult.products,
    categories,
    orders,
    prescriptions,
    customers,
    banners,
    messages,
  });
}
