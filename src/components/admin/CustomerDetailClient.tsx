"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type { CustomerSummaryRecord, OrderRecord } from "@/lib/types";

export function CustomerDetailClient({
  initialCustomer,
  orders,
}: {
  initialCustomer: CustomerSummaryRecord;
  orders: OrderRecord[];
}) {
  const [customer, setCustomer] = useState(initialCustomer);
  const [saving, setSaving] = useState(false);

  const toggleStatus = async () => {
    const nextStatus = customer.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setCustomer({ ...customer, status: nextStatus });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/admin/customers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159ED1] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Customers</span>
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4 text-xs">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#173B56]">
                {customer.name}
              </h2>
              <p className="text-[#647B8C]">{customer.email}</p>
              <p className="text-[#647B8C]">{customer.phone || "No phone"}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                customer.status === "ACTIVE"
                  ? "bg-[#EBF7F0] text-[#258958]"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {customer.status}
            </span>
          </div>

          <div className="border-t border-[#EDF2F7] pt-3 space-y-1">
            <p className="font-semibold text-[#173B56]">Saved Address</p>
            <p className="text-[#4F6779]">
              {customer.address
                ? `${customer.address}, ${customer.city || ""}, ${customer.state || ""} ${customer.pincode || ""}`
                : "No saved address on profile"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-[#EDF2F7] pt-3">
            <div>
              <p className="text-[#647B8C]">Total Orders</p>
              <p className="font-heading text-lg font-bold text-[#173B56]">
                {customer.totalOrders}
              </p>
            </div>
            <div>
              <p className="text-[#647B8C]">Paid Spending</p>
              <p className="font-heading text-lg font-bold text-[#36B879]">
                {formatINR(customer.totalSpending)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={toggleStatus}
            className={`w-full rounded-md py-2 text-xs font-semibold ${
              customer.status === "ACTIVE"
                ? "border border-red-200 text-red-700 hover:bg-red-50"
                : "bg-[#36B879] text-white"
            }`}
          >
            {customer.status === "ACTIVE"
              ? "Suspend Customer Account"
              : "Reactivate Account"}
          </button>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="mb-4 font-heading text-base font-bold text-[#173B56]">
            Customer Order History ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <p className="text-xs text-[#647B8C]">No orders found.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EDF2F7] p-3.5 text-xs"
                >
                  <div>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-bold text-[#159ED1] hover:underline"
                    >
                      #{o.orderNumber}
                    </Link>
                    <p className="text-[#647B8C]">
                      {formatDateIndia(o.createdAt)} •{" "}
                      {o.orderStatus.replace(/_/g, " ")} • Payment:{" "}
                      {o.paymentStatus}
                    </p>
                  </div>
                  <span className="font-bold text-[#173B56]">
                    {formatINR(o.totalAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
