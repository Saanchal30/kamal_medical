import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Package } from "lucide-react";
import { formatDateTimeIndia, formatINR } from "../lib/format";
import { extractApiErrorMessage } from "../services/api";
import { fetchMyOrders } from "../services/orders";
import type { OrderStatus, PublicOrder } from "../types/order";

const STATUS_BADGE: Record<OrderStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-[#EDF6FB] text-[#159ED1]",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  READY_FOR_DISPATCH: "bg-purple-100 text-purple-800",
  SHIPPED: "bg-sky-100 text-sky-800",
  DELIVERED: "bg-[#EBF7F0] text-[#237A50]",
  CANCELLED: "bg-red-100 text-red-700",
};

export function OrdersPage() {
  const [orders, setOrders] = useState<PublicOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyOrders({
        orderStatus: statusFilter || undefined,
        page,
        limit: 10,
      });
      setOrders(data.orders);
      setTotalPages(data.totalPages);
      setTotal(data.total);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-[#173B56]">My Orders</h1>
          <p className="mt-1 text-xs text-[#5E7688]">
            Track your medicine orders ({total} total).
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as "" | OrderStatus);
            setPage(1);
          }}
          aria-label="Filter orders by status"
          className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56]"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="READY_FOR_DISPATCH">READY_FOR_DISPATCH</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
          Loading your orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center space-y-3">
          <Package className="mx-auto h-10 w-10 text-[#159ED1]" />
          <p className="text-sm font-medium text-[#4F6779]">
            No orders found for the selected filter.
          </p>
          <Link
            to="/shop"
            className="inline-block rounded-lg bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white"
          >
            Browse Medicines
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="block rounded-2xl border border-[#DCE8F0] bg-white p-5 shadow-sm transition hover:border-[#159ED1]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#173B56]">
                    Order #{order.orderNumber}
                  </p>
                  <p className="text-xs text-[#5E7688]">
                    Placed {formatDateTimeIndia(order.createdAt)} •{" "}
                    {order.items.length} item(s) •{" "}
                    {order.paymentMethod.replace(/_/g, " ")}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      STATUS_BADGE[order.orderStatus]
                    }`}
                  >
                    {order.orderStatus}
                  </span>
                  <span className="text-sm font-extrabold text-[#173B56]">
                    {formatINR(order.totalAmount)}
                  </span>
                </div>
              </div>
            </Link>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-[#DCE8F0] bg-white px-4 py-3 text-xs text-[#5E7688]">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-2.5 py-1.5 font-semibold text-[#173B56] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-2.5 py-1.5 font-semibold text-[#173B56] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
