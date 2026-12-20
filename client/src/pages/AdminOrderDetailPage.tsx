import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import { formatDateTimeIndia, formatINR } from "../lib/format";
import { extractApiErrorMessage } from "../services/api";
import {
  fetchAdminOrderById,
  updateAdminOrderStatus,
} from "../services/orders";
import type {
  AdminOrder,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderStatus,
} from "../types/order";

function getAllowedNextStatuses(
  current: OrderStatus,
  method: OrderPaymentMethod
): OrderStatus[] {
  switch (current) {
    case "PENDING":
      return ["CONFIRMED", "CANCELLED"];
    case "CONFIRMED":
      return ["PROCESSING", "CANCELLED"];
    case "PROCESSING":
      return ["READY_FOR_DISPATCH", "CANCELLED"];
    case "READY_FOR_DISPATCH":
      return method === "STORE_PICKUP"
        ? ["SHIPPED", "DELIVERED", "CANCELLED"]
        : ["SHIPPED", "CANCELLED"];
    case "SHIPPED":
      return ["DELIVERED"];
    case "DELIVERED":
    case "CANCELLED":
      return [];
  }
}

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<OrderStatus>("PENDING");
  const [nextPaymentStatus, setNextPaymentStatus] =
    useState<OrderPaymentStatus>("PENDING");
  const [statusNote, setStatusNote] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOrderById(id);
      setOrder(data);
      setNextStatus(data.orderStatus);
      setNextPaymentStatus(data.paymentStatus);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
        Loading order details...
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-red-600">{error}</p>
        <Link
          to="/admin/orders"
          className="inline-block rounded-lg bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Orders
        </Link>
      </div>
    );
  }

  if (!order) return null;

  const allowedNext = getAllowedNextStatuses(
    order.orderStatus,
    order.paymentMethod
  );
  const hasChanges =
    nextStatus !== order.orderStatus ||
    nextPaymentStatus !== order.paymentStatus;

  const handleApplyUpdate = async () => {
    if (!id || saving || !hasChanges) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateAdminOrderStatus(id, {
        ...(nextStatus !== order.orderStatus ? { orderStatus: nextStatus } : {}),
        ...(nextPaymentStatus !== order.paymentStatus
          ? { paymentStatus: nextPaymentStatus }
          : {}),
        note: statusNote.trim() || null,
      });
      setOrder(updated);
      setNextStatus(updated.orderStatus);
      setNextPaymentStatus(updated.paymentStatus);
      setStatusNote("");
      setConfirmOpen(false);
      setFeedback("Order updated successfully.");
    } catch (err) {
      setError(extractApiErrorMessage(err));
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/admin/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159ED1] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Admin Orders</span>
      </Link>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5EEF4] pb-4">
          <div>
            <h1 className="text-xl font-bold text-[#173B56]">
              Order #{order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-[#5E7688]">
              Placed {formatDateTimeIndia(order.createdAt)} • Stock Deducted:{" "}
              <strong>{order.stockDeducted ? "Yes" : "No (Restored)"}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full bg-[#EDF6FB] px-3 py-1 text-[#173B56]">
              {order.orderStatus}
            </span>
            <span className="rounded-full bg-[#F4F8FA] px-3 py-1 text-[#4F6779]">
              {order.paymentMethod.replace(/_/g, " ")} • {order.paymentStatus}
            </span>
          </div>
        </div>

        {/* Customer & Address */}
        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4 space-y-1">
            <p className="font-bold text-[#173B56]">Customer</p>
            <p>{order.customerName}</p>
            <p className="text-[#4F6779]">{order.customerPhone}</p>
            <p className="text-[#4F6779]">{order.customerEmail}</p>
          </div>
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4 space-y-1">
            <p className="font-bold text-[#173B56]">Fulfilment</p>
            {order.paymentMethod === "STORE_PICKUP" ? (
              <p className="text-[#4F6779]">Store Pickup</p>
            ) : (
              <p className="text-[#4F6779]">
                {order.address}, {order.city}, {order.state} - {order.pincode}
              </p>
            )}
            {order.notes && <p className="text-[#5E7688]">Customer note: {order.notes}</p>}
          </div>
        </div>

        {/* Items + Batch Allocations */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5EEF4] bg-[#F4F8FA] text-[#5E7688]">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5">Price</th>
                <th className="px-4 py-2.5">Qty</th>
                <th className="px-4 py-2.5">Batch Allocations (FEFO)</th>
                <th className="px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EEF4]">
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[#173B56]">{item.productName}</p>
                    <p className="font-mono text-[11px] text-[#5E7688]">{item.productSku}</p>
                  </td>
                  <td className="px-4 py-2.5">{formatINR(item.unitPrice)}</td>
                  <td className="px-4 py-2.5 font-semibold">{item.quantity}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {item.batchAllocations.map((alloc) => (
                        <span
                          key={alloc.batchId}
                          className="rounded bg-[#F4F8FA] px-2 py-0.5 font-mono text-[11px] text-[#173B56]"
                        >
                          {alloc.batchNumber} × {alloc.quantity}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-[#173B56]">
                    {formatINR(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="ml-auto max-w-xs space-y-1 text-xs text-[#4F6779]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery Fee</span>
            <span>{order.deliveryFee === 0 ? "FREE" : formatINR(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E5EEF4] pt-2 text-sm font-extrabold text-[#173B56]">
            <span>Total</span>
            <span>{formatINR(order.totalAmount)}</span>
          </div>
        </div>

        {/* Admin Status & Payment Controls */}
        {(allowedNext.length > 0 ||
          (order.paymentStatus === "PENDING" &&
            order.orderStatus !== "CANCELLED")) && (
          <div className="rounded-xl border border-[#DCE8F0] bg-[#F4F8FA] p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-[#173B56]">
              Update Order &amp; Payment Status
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-[#173B56]">
                  Order Status
                </label>
                <select
                  value={nextStatus}
                  disabled={allowedNext.length === 0}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                  className="w-full rounded-lg border border-[#DCE8F0] bg-white px-3 py-2 text-xs text-[#173B56]"
                >
                  <option value={order.orderStatus}>
                    {order.orderStatus} (Current)
                  </option>
                  {allowedNext.map((s) => (
                    <option key={s} value={s}>
                      {s}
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
                  disabled={
                    order.paymentStatus === "PAID" ||
                    order.orderStatus === "CANCELLED" ||
                    nextStatus === "CANCELLED"
                  }
                  onChange={(e) =>
                    setNextPaymentStatus(e.target.value as OrderPaymentStatus)
                  }
                  className="w-full rounded-lg border border-[#DCE8F0] bg-white px-3 py-2 text-xs text-[#173B56] disabled:opacity-50"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#173B56]">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional note for history..."
                  className="w-full rounded-lg border border-[#DCE8F0] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            {!confirmOpen ? (
              <button
                type="button"
                disabled={!hasChanges}
                onClick={() => setConfirmOpen(true)}
                className="rounded-lg bg-[#159ED1] px-4 py-2 font-semibold text-white hover:bg-[#1189B6] disabled:opacity-40"
              >
                Review &amp; Update Order
              </button>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
                <p className="font-semibold text-amber-900">
                  Confirm update:{" "}
                  {nextStatus !== order.orderStatus
                    ? `Status ${order.orderStatus} → ${nextStatus}`
                    : ""}
                  {nextStatus !== order.orderStatus &&
                  nextPaymentStatus !== order.paymentStatus
                    ? " and "
                    : ""}
                  {nextPaymentStatus !== order.paymentStatus
                    ? `Payment ${order.paymentStatus} → ${nextPaymentStatus}`
                    : ""}
                  {nextStatus === "CANCELLED"
                    ? " (Stock will be restored to original batches)."
                    : ""}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleApplyUpdate()}
                    className="rounded-lg bg-[#173B56] px-4 py-2 font-semibold text-white hover:bg-[#159ED1] disabled:opacity-50"
                  >
                    {saving ? "Updating..." : "Confirm Update"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    className="rounded-lg border border-[#DCE8F0] bg-white px-4 py-2 font-semibold text-[#173B56]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Status History */}
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#173B56]">
          <Clock className="h-4 w-4 text-[#159ED1]" />
          <span>Status History</span>
        </h2>
        <div className="space-y-2 text-xs">
          {order.statusHistory.map((h, idx) => (
            <div
              key={`${h.toStatus}-${h.createdAt}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] px-3.5 py-2.5"
            >
              <div>
                <p className="font-bold text-[#173B56]">
                  {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                </p>
                {h.note && <p className="text-[#4F6779]">{h.note}</p>}
              </div>
              <div className="text-right text-[11px] text-[#5E7688]">
                <p>{h.changedByName}</p>
                <p>{formatDateTimeIndia(h.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
