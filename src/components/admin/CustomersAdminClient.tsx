"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type { ContactMessageRecord, CustomerSummaryRecord } from "@/lib/types";

export function CustomersAdminClient({
  initialCustomers,
  messages,
}: {
  initialCustomers: CustomerSummaryRecord[];
  messages: ContactMessageRecord[];
}) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"customers" | "enquiries">("customers");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return initialCustomers;
    return initialCustomers.filter((c) =>
      `${c.name} ${c.email} ${c.phone || ""}`.toLowerCase().includes(q)
    );
  }, [initialCustomers, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("customers")}
            className={`rounded-md px-4 py-2 text-xs font-semibold ${
              tab === "customers"
                ? "bg-[#159ED1] text-white"
                : "border border-[#DCE8F0] bg-white text-[#173B56]"
            }`}
          >
            Registered Customers ({initialCustomers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("enquiries")}
            className={`rounded-md px-4 py-2 text-xs font-semibold ${
              tab === "enquiries"
                ? "bg-[#159ED1] text-white"
                : "border border-[#DCE8F0] bg-white text-[#173B56]"
            }`}
          >
            Contact Enquiries ({messages.length})
          </button>
        </div>

        {tab === "customers" && (
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738A9B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email..."
              className="w-full rounded-md border border-[#DCE8F0] bg-white py-2 pl-9 pr-3 text-xs"
            />
          </div>
        )}
      </div>

      {tab === "customers" ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#647B8C]">
              No matching customers found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                  <tr>
                    <th className="py-2.5 pr-3">Customer Name</th>
                    <th className="py-2.5 pr-3">Phone</th>
                    <th className="py-2.5 pr-3">Email</th>
                    <th className="py-2.5 pr-3">Registered</th>
                    <th className="py-2.5 pr-3">Orders</th>
                    <th className="py-2.5 pr-3">Total Spending (Paid)</th>
                    <th className="py-2.5 pr-3">Last Order</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {filtered.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-3 font-semibold text-[#173B56]">
                        {c.name}
                      </td>
                      <td className="py-3 pr-3">{c.phone || "—"}</td>
                      <td className="py-3 pr-3 text-[#4F6779]">{c.email}</td>
                      <td className="py-3 pr-3 text-[#647B8C]">
                        {formatDateIndia(c.createdAt)}
                      </td>
                      <td className="py-3 pr-3 font-semibold">
                        {c.totalOrders}
                      </td>
                      <td className="py-3 pr-3 font-bold text-[#36B879]">
                        {formatINR(c.totalSpending)}
                      </td>
                      <td className="py-3 pr-3 text-[#647B8C]">
                        {c.lastOrderDate ? formatDateIndia(c.lastOrderDate) : "—"}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            c.status === "ACTIVE"
                              ? "bg-[#EBF7F0] text-[#258958]"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/admin/customers/${c.id}`}
                          className="font-semibold text-[#159ED1] hover:underline"
                        >
                          View Profile
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#647B8C]">
              No customer contact enquiries yet.
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-[#EDF2F7] p-4 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#173B56]">
                    {m.subject} — {m.name} ({m.phone})
                  </p>
                  <span className="text-[#647B8C]">
                    {formatDateIndia(m.createdAt)}
                  </span>
                </div>
                {m.email && <p className="text-[#647B8C]">{m.email}</p>}
                <p className="text-[#263746] pt-1">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
