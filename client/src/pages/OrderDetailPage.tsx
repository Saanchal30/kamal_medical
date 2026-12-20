import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, XCircle } from "lucide-react";
import { formatDateTimeIndia, formatINR } from "../lib/format";
import { extractApiErrorMessage } from "../services/api";
import { cancelMyOrder, fetchMyOrderById } from "../services/orders";
import type { PublicOrder } from "../types/order";

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const justPlaced = searchParams.get("placed") === "1";

  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyOrderById(id);
      setOrder(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const handleCancelOrder = async () => {
    if (!id || cancelling) return;
    setCancelling(true);
    setError(null);
    try {
      const updated = await cancelMyOrder(id, cancelNote.trim() || null);
      setOrder(updated);
      setConfirmCancel(false);
      setFeedback("Order cancelled and stock restored to inventory.");
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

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
          to="/orders"
          className="inline-block rounded-lg bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white"
        >
          Back to My Orders
        </Link>
      </div>
    );
  }

  if (!order) return null;

  return (
    <div className="space-y-6">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159ED1] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to My Orders</span>
      </Link>

      {justPlaced && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>
            Order #{order.orderNumber} placed successfully! Thank you for choosing Kamal Medical.
          </span>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {feedback}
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
              Placed on {formatDateTimeIndia(order.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-full bg-[#EDF6FB] px-3 py-1 text-[#173B56]">
              Status: {order.orderStatus}
            </span>
            <span className="rounded-full bg-[#F4F8FA] px-3 py-1 text-[#4F6779]">
              Payment: {order.paymentMethod.replace(/_/g, " ")} ({order.paymentStatus})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4 space-y-1">
            <p className="font-bold text-[#173B56]">Customer</p>
            <p>{order.customerName}</p>
            <p className="text-[#4F6779]">{order.customerPhone}</p>
            <p className="text-[#4F6779]">{order.customerEmail}</p>
          </div>
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4 space-y-1">
            <p className="font-bold text-[#173B56]">
              {order.paymentMethod === "STORE_PICKUP"
                ? "Pickup Method"
                : "Delivery Address"}
            </p>
            {order.paymentMethod === "STORE_PICKUP" ? (
              <p className="text-[#4F6779]">Store Counter Pickup (Kamal Medical)</p>
            ) : (
              <p className="text-[#4F6779]">
                {order.address}, {order.city}, {order.state} - {order.pincode}
              </p>
            )}
            {order.notes && (
              <p className="pt-1 text-[#5E7688]">Note: {order.notes}</p>
            )}
          </div>
        </div>

        {/* Items */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5EEF4] bg-[#F4F8FA] text-[#5E7688]">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5">MRP</th>
                <th className="px-4 py-2.5">Unit Price</th>
                <th className="px-4 py-2.5">GST</th>
                <th className="px-4 py-2.5">Qty</th>
                <th className="px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EEF4]">
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[#173B56]">
                      {item.productName}
                    </p>
                    <p className="font-mono text-[11px] text-[#5E7688]">
                      {item.productSku}
                    </p>
                  </td>
                  <td className="px-4 py-2.5 text-[#5E7688]">
                    {formatINR(item.mrp)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#173B56]">
                    {formatINR(item.unitPrice)}
                  </td>
                  <td className="px-4 py-2.5 text-[#5E7688]">
                    {item.gstPercent}% ({formatINR(item.taxAmount)})
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#173B56]">
                    {item.quantity}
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
        <div className="ml-auto max-w-xs space-y-1.5 text-xs text-[#4F6779]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#36B879]">
            <span>MRP Savings</span>
            <span>-{formatINR(order.discountTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Included GST</span>
            <span>{formatINR(order.taxTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery Fee</span>
            <span>{order.deliveryFee === 0 ? "FREE" : formatINR(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E5EEF4] pt-2 text-sm font-extrabold text-[#173B56]">
            <span>Total Amount</span>
            <span>{formatINR(order.totalAmount)}</span>
          </div>
        </div>

        {/* Cancel Option for PENDING */}
        {order.orderStatus === "PENDING" && (
          <div className="border-t border-[#E5EEF4] pt-4">
            {!confirmCancel ? (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <XCircle className="h-4 w-4" />
                <span>Cancel Order</span>
              </button>
            ) : (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3 text-xs">
                <p className="font-semibold text-red-800">
                  Are you sure you want to cancel this order? Reserved batch stock will be released.
                </p>
                <input
                  type="text"
                  value={cancelNote}
                  onChange={(e) => setCancelNote(e.target.value)}
                  placeholder="Optional cancellation reason..."
                  className="w-full rounded-lg border border-red-200 bg-white px-3 py-2"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={() => void handleCancelOrder()}
                    className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {cancelling ? "Cancelling..." : "Confirm Cancellation"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="rounded-lg border border-[#DCE8F0] bg-white px-4 py-2 font-semibold text-[#173B56]"
                  >
                    Keep Order
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Status History */}
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#173B56]">
          <Clock className="h-4 w-4 text-[#159ED1]" />
          <span>Status History</span>
        </h2>
        <div className="space-y-3 text-xs">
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
