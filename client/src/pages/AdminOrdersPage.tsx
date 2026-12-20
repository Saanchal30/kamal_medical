import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ClipboardList, RefreshCw } from "lucide-react";
import { formatDateTimeIndia, formatINR } from "../lib/format";
import { extractApiErrorMessage } from "../services/api";
import { fetchAdminOrders } from "../services/orders";
import type {
  AdminOrder,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderStatus,
} from "../types/order";

const STATUS_BADGE: Record<OrderStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-[#EDF6FB] text-[#159ED1]",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  READY_FOR_DISPATCH: "bg-purple-100 text-purple-800",
  SHIPPED: "bg-sky-100 text-sky-800",
  DELIVERED: "bg-[#EBF7F0] text-[#237A50]",
  CANCELLED: "bg-red-100 text-red-700",
};

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState<"" | OrderStatus>("");
  const [paymentStatus, setPaymentStatus] = useState<"" | OrderPaymentStatus>("");
  const [paymentMethod, setPaymentMethod] = useState<"" | OrderPaymentMethod>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOrders({
        search: search.trim() || undefined,
        orderStatus: orderStatus || undefined,
        paymentStatus: paymentStatus || undefined,
        paymentMethod: paymentMethod || undefined,
        page,
        limit: 15,
      });
      setOrders(data.orders);
      setTotalPages(data.totalPages);
      setTotal(data.total);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [orderStatus, page, paymentMethod, paymentStatus, search]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#173B56]">
            <ClipboardList className="h-6 w-6 text-[#159ED1]" />
            <span>Order Management</span>
          </h1>
          <p className="mt-1 text-xs text-[#5E7688]">
            Manage customer orders, payment status, and fulfilment transitions ({total} matching orders).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] px-3.5 py-2 text-xs font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#DCE8F0] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search order #, customer, email, phone..."
          className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] lg:col-span-2"
        />

        <select
          value={orderStatus}
          onChange={(e) => {
            setOrderStatus(e.target.value as "" | OrderStatus);
            setPage(1);
          }}
          aria-label="Filter by order status"
          className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56]"
        >
          <option value="">All Order Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="READY_FOR_DISPATCH">READY_FOR_DISPATCH</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

        <select
          value={paymentStatus}
          onChange={(e) => {
            setPaymentStatus(e.target.value as "" | OrderPaymentStatus);
            setPage(1);
          }}
          aria-label="Filter by payment status"
          className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56]"
        >
          <option value="">All Payment Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="PAID">PAID</option>
        </select>

        <select
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value as "" | OrderPaymentMethod);
            setPage(1);
          }}
          aria-label="Filter by payment method"
          className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56]"
        >
          <option value="">All Methods</option>
          <option value="COD">COD</option>
          <option value="STORE_PICKUP">STORE_PICKUP</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
          Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
          No orders match your current filters.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[#DCE8F0] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5EEF4] bg-[#F4F8FA] text-[#5E7688]">
                  <tr>
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Placed</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EEF4]">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAFBFD]">
                      <td className="px-4 py-3 font-mono font-bold text-[#173B56]">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#173B56]">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-[#5E7688]">
                          {order.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#4F6779]">
                        {order.paymentMethod.replace(/_/g, " ")}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            order.paymentStatus === "PAID"
                              ? "bg-[#EBF7F0] text-[#237A50]"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {order.paymentStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            STATUS_BADGE[order.orderStatus]
                          }`}
                        >
                          {order.orderStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#173B56]">
                        {formatINR(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-[#5E7688] whitespace-nowrap">
                        {formatDateTimeIndia(order.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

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
