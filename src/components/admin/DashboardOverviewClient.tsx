"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck,
  IndianRupee,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type { AnalyticsRange, DashboardAnalytics } from "@/lib/db/analytics";
import type {
  OrderRecord,
  PrescriptionRecord,
  ProductBatchRecord,
  ProductRecord,
  UserRecord,
} from "@/lib/types";
import { SalesCharts } from "@/components/admin/SalesCharts";

interface DashboardOverviewClientProps {
  initialAnalytics: DashboardAnalytics;
  recentOrders: OrderRecord[];
  lowStockProducts: ProductRecord[];
  expiringBatches: ProductBatchRecord[];
  pendingPrescriptions: PrescriptionRecord[];
  recentCustomers: UserRecord[];
}

export function DashboardOverviewClient({
  initialAnalytics,
  recentOrders,
  lowStockProducts,
  expiringBatches,
  pendingPrescriptions,
  recentCustomers,
}: DashboardOverviewClientProps) {
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loadingRange, setLoadingRange] = useState(false);

  const loadRange = async (
    nextRange: AnalyticsRange,
    customStart?: string,
    customEnd?: string
  ) => {
    setRange(nextRange);
    setLoadingRange(true);
    try {
      const params = new URLSearchParams({ range: nextRange });
      if (nextRange === "custom" && customStart) {
        params.set("startDate", customStart);
        if (customEnd) params.set("endDate", customEnd);
      }
      const res = await fetch(`/api/admin/analytics?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data.analytics);
      }
    } finally {
      setLoadingRange(false);
    }
  };

  const k = analytics.kpis;
  const kpiCards = [
    {
      label: "Total Sales",
      value: formatINR(k.totalSales),
      change: k.salesChangePct,
      icon: TrendingUp,
      tone: "text-[#159ED1] bg-[#EDF6FB]",
    },
    {
      label: "Total Orders",
      value: String(k.totalOrders),
      change: k.ordersChangePct,
      icon: ShoppingBag,
      tone: "text-[#173B56] bg-[#EDF2F7]",
    },
    {
      label: "Total Revenue (Paid)",
      value: formatINR(k.totalRevenue),
      change: k.revenueChangePct,
      icon: IndianRupee,
      tone: "text-[#36B879] bg-[#EBF7F0]",
    },
    {
      label: "Pending Orders",
      value: String(k.pendingOrders),
      change: null,
      icon: Clock,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Completed Orders",
      value: String(k.completedOrders),
      change: null,
      icon: CheckCircle2,
      tone: "text-[#36B879] bg-[#EBF7F0]",
    },
    {
      label: "Total Products",
      value: String(k.totalProducts),
      change: null,
      icon: Package,
      tone: "text-[#159ED1] bg-[#EDF6FB]",
    },
    {
      label: "Low / Out of Stock",
      value: `${k.lowStockProducts} / ${k.outOfStockProducts}`,
      change: null,
      icon: AlertTriangle,
      tone: "text-red-600 bg-red-50",
    },
    {
      label: "Total Customers",
      value: String(k.totalCustomers),
      change: null,
      icon: Users,
      tone: "text-[#173B56] bg-[#EDF2F7]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Range Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["today", "Today"],
              ["7d", "Last 7 days"],
              ["30d", "Last 30 days"],
              ["3m", "Last 3 months"],
              ["year", "This year"],
              ["custom", "Custom"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id !== "custom") loadRange(id);
                else setRange("custom");
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                range === id
                  ? "bg-[#159ED1] text-white"
                  : "bg-[#F8FAFC] text-[#173B56] hover:bg-[#EDF2F7]"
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
              className="rounded border border-[#DCE8F0] px-2.5 py-1.5"
            />
            <span>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded border border-[#DCE8F0] px-2.5 py-1.5"
            />
            <button
              type="button"
              onClick={() => loadRange("custom", startDate, endDate)}
              className="rounded bg-[#173B56] px-3 py-1.5 font-semibold text-white"
            >
              Apply
            </button>
          </div>
        )}

        {loadingRange && (
          <span className="text-xs font-medium text-[#159ED1]">
            Refreshing metrics...
          </span>
        )}
      </div>

      {/* 8 Top Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-[#E2E8F0] bg-white p-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-[#647B8C]">
                    {card.label}
                  </p>
                  <p className="mt-1 font-heading text-2xl font-extrabold text-[#173B56]">
                    {card.value}
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              {card.change !== null && (
                <p
                  className={`mt-2 text-[11px] font-semibold ${
                    card.change >= 0 ? "text-[#36B879]" : "text-red-600"
                  }`}
                >
                  {card.change >= 0 ? `+${card.change}%` : `${card.change}%`} vs
                  previous period
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Sales Analytics Chart */}
      <SalesCharts series={analytics.series} />

      {/* Recent Orders Table */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-base font-bold text-[#173B56]">
            Recent Orders
          </h2>
          <Link
            href="/admin/orders"
            className="text-xs font-semibold text-[#159ED1] hover:underline"
          >
            View All Orders
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="text-sm text-[#647B8C]">No orders recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                <tr>
                  <th className="py-2.5 pr-3">Order ID</th>
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Products</th>
                  <th className="py-2.5 pr-3">Total Amount</th>
                  <th className="py-2.5 pr-3">Payment Status</th>
                  <th className="py-2.5 pr-3">Order Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {recentOrders.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-3 font-semibold text-[#159ED1]">
                      #{o.orderNumber}
                    </td>
                    <td className="py-3 pr-3 font-medium text-[#173B56]">
                      {o.customerName}
                    </td>
                    <td className="py-3 pr-3 text-[#647B8C]">
                      {formatDateIndia(o.createdAt)}
                    </td>
                    <td className="py-3 pr-3 text-[#4F6779]">
                      {o.items?.length ?? 0} item(s)
                    </td>
                    <td className="py-3 pr-3 font-bold text-[#173B56]">
                      {formatINR(o.totalAmount)}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          o.paymentStatus === "PAID"
                            ? "bg-[#EBF7F0] text-[#258958]"
                            : o.paymentStatus === "REFUNDED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          o.orderStatus === "CANCELLED"
                            ? "bg-red-50 text-red-700"
                            : o.orderStatus === "DELIVERED"
                              ? "bg-[#EBF7F0] text-[#258958]"
                              : "bg-[#EDF6FB] text-[#173B56]"
                        }`}
                      >
                        {o.orderStatus.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-semibold text-[#159ED1] hover:underline"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Business Insights */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Best-selling Products & Popular Categories */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
          <div>
            <h3 className="mb-3 font-heading text-sm font-bold text-[#173B56]">
              Best-Selling Products
            </h3>
            {analytics.bestSellingProducts.length === 0 ? (
              <p className="text-xs text-[#647B8C]">
                Sales insights will populate once orders are placed.
              </p>
            ) : (
              <ul className="divide-y divide-[#EDF2F7] text-xs">
                {analytics.bestSellingProducts.map((p) => (
                  <li
                    key={p.productId}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="font-medium text-[#173B56]">
                      {p.productName}
                    </span>
                    <span className="font-semibold text-[#36B879]">
                      {p.unitsSold} sold • {formatINR(p.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-[#EDF2F7] pt-4">
            <h3 className="mb-3 font-heading text-sm font-bold text-[#173B56]">
              Most Popular Categories
            </h3>
            {analytics.popularCategories.length === 0 ? (
              <p className="text-xs text-[#647B8C]">
                Category demand data will appear as orders arrive.
              </p>
            ) : (
              <ul className="divide-y divide-[#EDF2F7] text-xs">
                {analytics.popularCategories.map((c) => (
                  <li
                    key={c.categoryName}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="font-medium text-[#173B56]">
                      {c.categoryName}
                    </span>
                    <span className="text-[#4F6779]">
                      {c.unitsSold} units • {formatINR(c.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Low Stock, Expiry Alerts & Pending Prescriptions */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[#173B56]">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <span>Low-Stock &amp; Expiry Alerts</span>
              </h3>
              <Link
                href="/admin/inventory"
                className="text-xs font-semibold text-[#159ED1] hover:underline"
              >
                Manage Inventory
              </Link>
            </div>

            {lowStockProducts.length === 0 && expiringBatches.length === 0 ? (
              <p className="text-xs text-[#36B879]">
                All active products and batches are healthy.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {lowStockProducts.slice(0, 4).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800"
                  >
                    <span className="font-medium">{p.name}</span>
                    <span className="font-bold">{p.stock} left</span>
                  </div>
                ))}
                {expiringBatches.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
                  >
                    <span className="font-medium">
                      {b.productName} (Batch {b.batchNumber})
                    </span>
                    <span className="font-bold">Exp: {b.expiryDate}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#EDF2F7] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[#173B56]">
                <FileCheck className="h-4 w-4 text-[#159ED1]" />
                <span>
                  Pending Prescription Approvals ({pendingPrescriptions.length})
                </span>
              </h3>
              <Link
                href="/admin/prescriptions"
                className="text-xs font-semibold text-[#159ED1] hover:underline"
              >
                Review All
              </Link>
            </div>
            {pendingPrescriptions.length === 0 ? (
              <p className="text-xs text-[#647B8C]">
                No prescriptions waiting for verification.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {pendingPrescriptions.slice(0, 4).map((rx) => (
                  <li
                    key={rx.id}
                    className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2"
                  >
                    <span className="font-medium text-[#173B56]">
                      {rx.patientName} ({rx.phone})
                    </span>
                    <Link
                      href="/admin/prescriptions"
                      className="font-semibold text-[#159ED1] hover:underline"
                    >
                      Verify
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-[#EDF2F7] pt-4">
            <h3 className="mb-2 font-heading text-sm font-bold text-[#173B56]">
              Recent Customers
            </h3>
            {recentCustomers.length === 0 ? (
              <p className="text-xs text-[#647B8C]">No registered customers yet.</p>
            ) : (
              <ul className="divide-y divide-[#EDF2F7] text-xs">
                {recentCustomers.slice(0, 4).map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between py-1.5"
                  >
                    <span className="font-medium text-[#173B56]">{c.name}</span>
                    <span className="text-[#647B8C]">{c.email}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
