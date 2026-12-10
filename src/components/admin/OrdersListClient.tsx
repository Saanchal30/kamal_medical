"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type { OrderRecord } from "@/lib/types";

export function OrdersListClient({
  initialOrders,
}: {
  initialOrders: OrderRecord[];
}) {
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "amount-desc" | "amount-asc">("newest");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = initialOrders.filter((o) => {
      if (orderStatus !== "all" && o.orderStatus !== orderStatus) return false;
      if (paymentStatus !== "all" && o.paymentStatus !== paymentStatus)
        return false;
      const d = o.createdAt.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerEmail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === "oldest")
      sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    else if (sort === "amount-desc")
      sorted.sort((a, b) => b.totalAmount - a.totalAmount);
    else if (sort === "amount-asc")
      sorted.sort((a, b) => a.totalAmount - b.totalAmount);
    else sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sorted;
  }, [initialOrders, search, orderStatus, paymentStatus, dateFrom, dateTo, sort]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738A9B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order # or customer name..."
              className="w-full rounded-md border border-[#DCE8F0] py-2 pl-9 pr-3 text-xs focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter order status"
            value={orderStatus}
            onChange={(e) => setOrderStatus(e.target.value)}
            className="rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
          >
            <option value="all">All Order Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PRESCRIPTION_VERIFICATION">
              Prescription Verification
            </option>
            <option value="PROCESSING">Processing</option>
            <option value="READY_FOR_DISPATCH">Ready for Dispatch</option>
            <option value="SHIPPED">Shipped</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            aria-label="Filter payment status"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
          >
            <option value="all">All Payment Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            aria-label="Sort orders"
            value={sort}
            onChange={(e) =>
              setSort(
                e.target.value as
                  | "newest"
                  | "oldest"
                  | "amount-desc"
                  | "amount-asc"
              )
            }
            className="rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount-desc">Amount: High to Low</option>
            <option value="amount-asc">Amount: Low to High</option>
          </select>

          <a
            href="/api/admin/analytics?report=orders&format=csv"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#173B56] px-3 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F8FAFC]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#647B8C]">
          <span>Order Date Range:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded border border-[#DCE8F0] px-2.5 py-1"
          />
          <span>to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded border border-[#DCE8F0] px-2.5 py-1"
          />
          <span className="ml-auto font-medium text-[#173B56]">
            Showing {filtered.length} of {initialOrders.length} orders
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#647B8C]">
            No orders match the current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                <tr>
                  <th className="py-2.5 pr-3">Order ID</th>
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Items</th>
                  <th className="py-2.5 pr-3">Total</th>
                  <th className="py-2.5 pr-3">Payment</th>
                  <th className="py-2.5 pr-3">Rx</th>
                  <th className="py-2.5 pr-3">Order Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-3 font-semibold text-[#159ED1]">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="hover:underline"
                      >
                        #{o.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#173B56]">
                        {o.customerName}
                      </p>
                      <p className="text-[11px] text-[#647B8C]">
                        {o.customerPhone}
                      </p>
                    </td>
                    <td className="py-3 pr-3 text-[#647B8C]">
                      {formatDateIndia(o.createdAt)}
                    </td>
                    <td className="py-3 pr-3">{o.items?.length ?? 0}</td>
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
                      {o.requiresPrescription ? (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                          {o.prescriptionStatus.replace(/_/g, " ")}
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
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
                        className="rounded border border-[#DCE8F0] px-2.5 py-1 font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
