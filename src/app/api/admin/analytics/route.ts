import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getDashboardAnalytics,
  type AnalyticsRange,
} from "@/lib/db/analytics";
import { listAllOrders, listProducts } from "@/lib/db/repositories";

function csvCell(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ].join("\n");
}

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const range = (searchParams.get("range") || "30d") as AnalyticsRange;
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  const format = searchParams.get("format");
  const report = searchParams.get("report");

  const analytics = await getDashboardAnalytics({ range, startDate, endDate });

  if (format === "csv" || format === "xls") {
    const ext = format === "xls" ? "xls" : "csv";
    const mime =
      format === "xls"
        ? "application/vnd.ms-excel; charset=utf-8"
        : "text/csv; charset=utf-8";

    let content = "";
    let filename = `kamal-${report || "sales"}-report.${ext}`;

    if (report === "orders") {
      const orders = await listAllOrders();
      content = buildCsv(
        [
          "Order Number",
          "Date",
          "Customer",
          "Phone",
          "Email",
          "City",
          "Payment Method",
          "Payment Status",
          "Order Status",
          "Rx Status",
          "Subtotal",
          "Tax",
          "Delivery Fee",
          "Total Amount",
        ],
        orders.map((o) => [
          o.orderNumber,
          o.createdAt,
          o.customerName,
          o.customerPhone,
          o.customerEmail,
          o.city,
          o.paymentMethod,
          o.paymentStatus,
          o.orderStatus,
          o.prescriptionStatus,
          o.subtotal,
          o.taxTotal,
          o.deliveryFee,
          o.totalAmount,
        ])
      );
    } else if (report === "products") {
      content = buildCsv(
        ["SKU", "Product Name", "Units Sold (Paid)", "Realized Revenue", "Gross Profit"],
        analytics.revenueByProduct.map((p) => [
          p.sku,
          p.productName,
          p.unitsSold,
          p.revenue,
          p.profit ?? "N/A (no purchase cost)",
        ])
      );
    } else if (report === "inventory") {
      const { products } = await listProducts({ includeInactive: true, limit: 1000 });
      content = buildCsv(
        [
          "SKU",
          "Product Name",
          "Brand",
          "Category",
          "Purchase Price",
          "MRP",
          "Selling Price",
          "GST %",
          "Sellable Stock",
          "Min Stock Alert",
          "Rx Required",
          "Active",
        ],
        products.map((p) => [
          p.sku,
          p.name,
          p.brand,
          p.categoryName,
          p.purchasePrice ?? "",
          p.mrp,
          p.price,
          p.gstPercent,
          p.stock,
          p.minStockAlert,
          p.requiresPrescription ? "Yes" : "No",
          p.isActive ? "Yes" : "No",
        ])
      );
    } else {
      filename = `kamal-sales-report.${ext}`;
      content = buildCsv(
        ["Date", "Total Orders", "Booked Sales (INR)", "Realized Paid Revenue (INR)"],
        analytics.series.daily.map((d) => [d.label, d.orders, d.sales, d.revenue])
      );
    }

    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  return NextResponse.json({ analytics });
}
