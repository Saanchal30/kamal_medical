"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { AnalyticsRange, DashboardAnalytics } from "@/lib/db/analytics";
import { SalesCharts } from "@/components/admin/SalesCharts";

export function AnalyticsReportsClient({
  initialAnalytics,
}: {
  initialAnalytics: DashboardAnalytics;
}) {
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const applyFilter = async (
    nextRange: AnalyticsRange,
    s?: string,
    e?: string
  ) => {
    setRange(nextRange);
    const params = new URLSearchParams({ range: nextRange });
    if (nextRange === "custom" && s) {
      params.set("startDate", s);
      if (e) params.set("endDate", e);
    }
    const res = await fetch(`/api/admin/analytics?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setAnalytics(data.analytics);
    }
  };

  const f = analytics.financials;
  const exportQuery = new URLSearchParams({
    range,
    ...(range === "custom" && startDate ? { startDate } : {}),
    ...(range === "custom" && endDate ? { endDate } : {}),
  }).toString();

  return (
    <div className="space-y-6">
      {/* Period Filters & Downloads */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["today", "Daily (Today)"],
                ["7d", "Weekly (7d)"],
                ["30d", "Monthly (30d)"],
                ["3m", "Quarterly (3m)"],
                ["year", "Yearly"],
                ["custom", "Custom Dates"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id !== "custom") applyFilter(id);
                  else setRange("custom");
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  range === id
                    ? "bg-[#159ED1] text-white"
                    : "bg-[#F8FAFC] text-[#173B56]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {range === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded border border-[#DCE8F0] px-2.5 py-1"
              />
              <span>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded border border-[#DCE8F0] px-2.5 py-1"
              />
              <button
                type="button"
                onClick={() => applyFilter("custom", startDate, endDate)}
                className="rounded bg-[#173B56] px-3 py-1.5 font-semibold text-white"
              >
                Apply
              </button>
            </div>
          )}
        </div>

        {/* Export Center */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EDF2F7] pt-3 text-xs">
          <span className="font-bold text-[#173B56] mr-1">
            Download Reports:
          </span>
          {(
            [
              ["sales", "Sales Report"],
              ["orders", "Order Report"],
              ["products", "Product Report"],
              ["inventory", "Inventory Report"],
            ] as const
          ).map(([report, label]) => (
            <div key={report} className="inline-flex rounded-md border border-[#DCE8F0] overflow-hidden">
              <a
                href={`/api/admin/analytics?report=${report}&format=csv&${exportQuery}`}
                className="inline-flex items-center gap-1 bg-white px-2.5 py-1.5 font-semibold text-[#173B56] hover:bg-[#F8FAFC]"
              >
                <Download className="h-3.5 w-3.5 text-[#159ED1]" />
                <span>{label} (CSV)</span>
              </a>
              <a
                href={`/api/admin/analytics?report=${report}&format=xls&${exportQuery}`}
                className="border-l border-[#DCE8F0] bg-[#F8FAFC] px-2 py-1.5 font-semibold text-[#36B879] hover:bg-[#EBF7F0]"
              >
                Excel
              </a>
            </div>
          ))}
        </div>
      </div>

      {/* Financial Metrics (Strictly from PAID non-cancelled transactions) */}
      <div className="rounded-xl border border-[#D4E6F1] bg-[#EDF6FB] px-4 py-2.5 text-xs text-[#173B56]">
        <strong>Accounting Basis:</strong> Realized collections, net sales, tax,
        and profit are calculated strictly from <strong>PAID</strong>,
        non-cancelled transactions minus processed refunds. Cancelled orders and
        pending payments are excluded from realized income.
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "Gross Collections (Paid)", value: formatINR(f.grossSales), tone: "text-[#173B56]" },
          { label: "Net Revenue (After Refunds)", value: formatINR(f.netSales), tone: "text-[#36B879]" },
          { label: "Total Discounts (Paid)", value: formatINR(f.totalDiscounts), tone: "text-[#159ED1]" },
          { label: "Total Refunds", value: formatINR(f.totalRefunds), tone: "text-red-600" },
          { label: "Tax / GST Collected", value: formatINR(f.taxCollected), tone: "text-[#173B56]" },
          { label: "Total Orders (Period)", value: String(f.totalOrders), tone: "text-[#173B56]" },
          { label: "Paid Orders", value: String(f.paidOrders), tone: "text-[#36B879]" },
          { label: "Average Order Value", value: formatINR(f.averageOrderValue), tone: "text-[#173B56]" },
          {
            label: "Gross Profit (Cost-Tracked)",
            value:
              f.grossProfit !== null
                ? formatINR(f.grossProfit)
                : "No purchase cost data",
            tone: f.grossProfit !== null && f.grossProfit >= 0 ? "text-[#36B879]" : "text-[#647B8C]",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <p className="text-[11px] font-medium text-[#647B8C]">
              {card.label}
            </p>
            <p className={`mt-1 font-heading text-xl font-extrabold ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <SalesCharts series={analytics.series} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="mb-3 font-heading text-base font-bold text-[#173B56]">
            Revenue by Product (Paid Orders)
          </h3>
          {analytics.revenueByProduct.length === 0 ? (
            <p className="text-xs text-[#647B8C]">
              No paid product sales in this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                  <tr>
                    <th className="py-2 pr-2">Product</th>
                    <th className="py-2 pr-2">Units</th>
                    <th className="py-2 pr-2">Revenue</th>
                    <th className="py-2 text-right">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {analytics.revenueByProduct.map((p) => (
                    <tr key={p.productId}>
                      <td className="py-2 pr-2 font-medium text-[#173B56]">
                        {p.productName}
                      </td>
                      <td className="py-2 pr-2">{p.unitsSold}</td>
                      <td className="py-2 pr-2 font-bold">
                        {formatINR(p.revenue)}
                      </td>
                      <td className="py-2 text-right font-semibold text-[#36B879]">
                        {p.profit !== null ? formatINR(p.profit) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="mb-3 font-heading text-base font-bold text-[#173B56]">
            Revenue by Category (Paid Orders)
          </h3>
          {analytics.revenueByCategory.length === 0 ? (
            <p className="text-xs text-[#647B8C]">
              No paid category sales in this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                  <tr>
                    <th className="py-2 pr-2">Category</th>
                    <th className="py-2 pr-2">Units Sold</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {analytics.revenueByCategory.map((c) => (
                    <tr key={c.categoryId}>
                      <td className="py-2 pr-2 font-medium text-[#173B56]">
                        {c.categoryName}
                      </td>
                      <td className="py-2 pr-2">{c.unitsSold}</td>
                      <td className="py-2 text-right font-bold text-[#36B879]">
                        {formatINR(c.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
