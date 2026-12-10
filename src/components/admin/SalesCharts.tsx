"use client";

import { useState } from "react";
import { formatINR } from "@/lib/format";
import type { DashboardAnalytics } from "@/lib/db/analytics";

type Granularity = "daily" | "weekly" | "monthly" | "yearly";
type Metric = "revenue" | "sales" | "orders";

export function SalesCharts({
  series,
}: {
  series: DashboardAnalytics["series"];
}) {
  const [granularity, setGranularity] = useState<Granularity>("daily");
  const [metric, setMetric] = useState<Metric>("revenue");

  const data = series[granularity] || [];
  const maxVal = Math.max(
    1,
    ...data.map((d) =>
      metric === "orders" ? d.orders : metric === "sales" ? d.sales : d.revenue
    )
  );

  const barColor =
    metric === "revenue"
      ? "#36B879"
      : metric === "sales"
        ? "#159ED1"
        : "#173B56";

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-[#173B56]">
            {metric === "revenue"
              ? "Realized Revenue Trends"
              : metric === "sales"
                ? "Booked Sales Over Time"
                : "Orders Over Time"}
          </h2>
          <p className="text-xs text-[#647B8C]">
            Live database series ({granularity} buckets)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#DCE8F0] bg-[#F8FAFC] p-0.5 text-xs">
            {(
              [
                ["revenue", "Revenue"],
                ["sales", "Sales"],
                ["orders", "Orders"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMetric(id)}
                className={`rounded px-2.5 py-1 font-semibold ${
                  metric === id
                    ? "bg-white text-[#173B56] shadow-xs"
                    : "text-[#647B8C]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-md border border-[#DCE8F0] bg-[#F8FAFC] p-0.5 text-xs">
            {(["daily", "weekly", "monthly", "yearly"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded px-2.5 py-1 capitalize font-semibold ${
                  granularity === g
                    ? "bg-[#159ED1] text-white"
                    : "text-[#647B8C]"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-[#DCE8F0] bg-[#F8FAFC] text-sm text-[#647B8C]">
          No order transactions recorded in the selected date range.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex h-56 items-end gap-2 overflow-x-auto rounded-lg border border-[#EDF2F7] bg-[#F8FAFC] px-4 pt-6 pb-3">
            {data.map((point) => {
              const val =
                metric === "orders"
                  ? point.orders
                  : metric === "sales"
                    ? point.sales
                    : point.revenue;
              const heightPct = Math.max(4, Math.round((val / maxVal) * 100));
              const formatted =
                metric === "orders" ? `${val} orders` : formatINR(val);
              return (
                <div
                  key={point.label}
                  className="group flex min-w-[44px] flex-1 flex-col items-center justify-end h-full"
                  title={`${point.label}: ${formatted}`}
                >
                  <span className="mb-1 text-[10px] font-semibold text-[#173B56] opacity-80 group-hover:opacity-100">
                    {metric === "orders" ? val : formatINR(val)}
                  </span>
                  <div
                    className="w-full max-w-[36px] rounded-t transition-all"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: barColor,
                    }}
                  />
                  <span className="mt-2 truncate text-[10px] font-medium text-[#647B8C]">
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
