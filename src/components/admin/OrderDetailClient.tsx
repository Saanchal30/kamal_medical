"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  FileText,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type {
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  StoreSettingsRecord,
} from "@/lib/types";

const ORDER_STATUSES: Array<{ value: OrderStatus; label: string }> = [
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PRESCRIPTION_VERIFICATION", label: "Prescription Verification" },
  { value: "PROCESSING", label: "Processing" },
  { value: "READY_FOR_DISPATCH", label: "Ready for Dispatch" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REFUNDED", label: "Refunded" },
];

export function OrderDetailClient({
  initialOrder,
  settings,
}: {
  initialOrder: OrderRecord;
  settings: StoreSettingsRecord;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [nextStatus, setNextStatus] = useState<OrderStatus>(
    initialOrder.orderStatus
  );
  const [nextPaymentStatus, setNextPaymentStatus] = useState<PaymentStatus>(
    initialOrder.paymentStatus
  );
  const [statusNote, setStatusNote] = useState("");
  const [internalNotes, setInternalNotes] = useState(
    initialOrder.internalNotes || ""
  );
  const [refundReason, setRefundReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderStatus: nextStatus,
          paymentStatus: nextPaymentStatus,
          statusNote: statusNote || undefined,
          internalNotes,
          refundReason:
            nextStatus === "REFUNDED" || nextPaymentStatus === "REFUNDED"
              ? refundReason || "Admin refund"
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update order.");
      } else {
        setOrder(data.order);
        setNextStatus(data.order.orderStatus);
        setNextPaymentStatus(data.order.paymentStatus);
        setStatusNote("");
        setMessage("Order updated and status history recorded.");
      }
    } catch {
      setError("Network error while updating order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159ED1] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Orders</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#173B56] bg-white px-4 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F8FAFC]"
        >
          <Printer className="h-4 w-4" />
          <span>Print / Save Invoice PDF</span>
        </button>
      </div>

      {/* Printable Invoice & Summary */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#173B56]">
              Invoice / Order #{order.orderNumber}
            </h2>
            <p className="text-xs text-[#647B8C]">
              {settings.storeName} • {settings.addressLine},{" "}
              {settings.cityStatePin}
              {settings.gstin ? ` • GSTIN: ${settings.gstin}` : ""}
            </p>
            <p className="mt-1 text-xs text-[#647B8C]">
              Ordered on {formatDateIndia(order.createdAt)} • Payment Method:{" "}
              {order.paymentMethod.replace(/_/g, " ")}
            </p>
          </div>
          <div className="text-right space-y-1">
            <span className="inline-block rounded-full bg-[#EDF6FB] px-3 py-1 text-xs font-bold text-[#173B56]">
              {order.orderStatus.replace(/_/g, " ")}
            </span>
            <p className="text-xs font-semibold text-[#4F6779]">
              Payment: {order.paymentStatus}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-lg bg-[#F8FAFC] p-4">
            <p className="text-xs font-bold uppercase text-[#647B8C]">
              Customer &amp; Delivery Address
            </p>
            <p className="mt-1 font-semibold text-[#173B56]">
              {order.customerName}
            </p>
            <p className="text-xs text-[#4F6779]">
              {order.customerPhone} • {order.customerEmail}
            </p>
            <p className="mt-1 text-xs text-[#263746]">
              {order.address}, {order.city}, {order.state} - {order.pincode}
            </p>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] p-4">
            <p className="text-xs font-bold uppercase text-[#647B8C]">
              Prescription &amp; Customer Notes
            </p>
            {order.requiresPrescription ? (
              <div className="mt-1 space-y-1 text-xs">
                <p className="font-semibold text-amber-800">
                  Rx Status: {order.prescriptionStatus.replace(/_/g, " ")}
                </p>
                {order.prescriptions?.map((rx) => (
                  <a
                    key={rx.id}
                    href={rx.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#159ED1] hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Open Prescription ({rx.fileName})</span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-[#647B8C]">
                No prescription required for this order.
              </p>
            )}
            {order.notes && (
              <p className="mt-2 text-xs text-[#263746]">
                Customer Note: {order.notes}
              </p>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
              <tr>
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2 pr-3">Batches</th>
                <th className="py-2 pr-3">Unit Price</th>
                <th className="py-2 pr-3">GST %</th>
                <th className="py-2 pr-3">Qty</th>
                <th className="py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {order.items?.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 pr-3 font-medium text-[#173B56]">
                    {it.productName}
                    {it.requiresPrescription ? " (Rx)" : ""}
                  </td>
                  <td className="py-2.5 pr-3 text-[#647B8C]">
                    {it.productSku}
                  </td>
                  <td className="py-2.5 pr-3 text-[#4F6779]">
                    {it.batchAllocations.length > 0
                      ? it.batchAllocations
                          .map((b) => `${b.batchNumber} (${b.quantity})`)
                          .join(", ")
                      : "—"}
                  </td>
                  <td className="py-2.5 pr-3">{formatINR(it.unitPrice)}</td>
                  <td className="py-2.5 pr-3">{it.gstPercent}%</td>
                  <td className="py-2.5 pr-3">{it.quantity}</td>
                  <td className="py-2.5 text-right font-bold text-[#173B56]">
                    {formatINR(it.unitPrice * it.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto max-w-xs space-y-1.5 text-xs">
          <div className="flex justify-between text-[#4F6779]">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          {order.taxTotal > 0 && (
            <div className="flex justify-between text-[#4F6779]">
              <span>Included GST</span>
              <span>{formatINR(order.taxTotal)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#4F6779]">
            <span>Delivery Fee</span>
            <span>
              {order.deliveryFee === 0 ? "Free" : formatINR(order.deliveryFee)}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#E2E8F0] pt-2 font-heading text-base font-bold text-[#173B56]">
            <span>Total</span>
            <span>{formatINR(order.totalAmount)}</span>
          </div>
        </div>
      </div>

      {/* Admin Controls & Status History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print:hidden">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
        >
          <h3 className="font-heading text-base font-bold text-[#173B56]">
            Update Order &amp; Payment Status
          </h3>

          {order.requiresPrescription &&
            order.prescriptionStatus !== "APPROVED" && (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Prescription must be approved in{" "}
                  <Link
                    href="/admin/prescriptions"
                    className="font-bold underline"
                  >
                    Prescriptions
                  </Link>{" "}
                  before moving this order to Processing, Dispatch, Shipped, or
                  Delivered.
                </span>
              </div>
            )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Order Status
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Payment Status
              </label>
              <select
                value={nextPaymentStatus}
                onChange={(e) =>
                  setNextPaymentStatus(e.target.value as PaymentStatus)
                }
                className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
              >
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="mb-1 block font-semibold text-[#173B56]">
              Status Change Note (Recorded in History)
            </label>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="e.g. Verified stock, packed for local courier"
              className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
            />
          </div>

          {(nextStatus === "REFUNDED" || nextPaymentStatus === "REFUNDED") && (
            <div className="text-xs">
              <label className="mb-1 block font-semibold text-red-700">
                Refund Reason
              </label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason for refund"
                className="w-full rounded-md border border-red-200 px-3 py-2"
              />
            </div>
          )}

          <div className="text-xs">
            <label className="mb-1 block font-semibold text-[#173B56]">
              Internal Admin Notes
            </label>
            <textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
            />
          </div>

          {error && (
            <p className="rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}
          {message && (
            <p className="rounded bg-[#EBF7F0] px-3 py-2 text-xs font-medium text-[#258958]">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-[#159ED1] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Order Changes"}
          </button>
        </form>

        {/* Order Status History */}
        <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="mb-4 flex items-center gap-2 font-heading text-base font-bold text-[#173B56]">
            <Clock className="h-4.5 w-4.5 text-[#159ED1]" />
            <span>Order Status History</span>
          </h3>
          {!order.statusHistory || order.statusHistory.length === 0 ? (
            <p className="text-xs text-[#647B8C]">No status updates logged.</p>
          ) : (
            <ol className="space-y-3">
              {order.statusHistory.map((h) => (
                <li
                  key={h.id}
                  className="rounded-lg border border-[#EDF2F7] bg-[#F8FAFC] p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#173B56]">
                      {h.fromStatus
                        ? `${h.fromStatus.replace(/_/g, " ")} → `
                        : ""}
                      {h.toStatus.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] text-[#647B8C]">
                      {new Date(h.createdAt).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="mt-1 text-[#4F6779]">
                    By: <strong>{h.changedByName}</strong>
                    {h.note ? ` — ${h.note}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
