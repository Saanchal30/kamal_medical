import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDateTimeIndia } from "../../../lib/format";
import type { InventoryTransaction } from "../../../types/inventory";

export function TransactionTable({
  transactions,
  page,
  totalPages,
  onPageChange,
}: {
  transactions: InventoryTransaction[];
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (transactions.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center text-sm text-[#5E7688]">
        No inventory transactions found for the selected filters.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#DCE8F0] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5EEF4] bg-[#F4F8FA] text-[#5E7688]">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Previous</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">New</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF4F8]">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-[#F9FCFE]">
                  <td className="px-4 py-3 text-[#5E7688] whitespace-nowrap">
                    {formatDateTimeIndia(tx.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#173B56]">
                      {tx.productName || tx.productId}
                    </p>
                    {tx.productSku && (
                      <p className="font-mono text-[11px] text-[#5E7688]">
                        {tx.productSku}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-medium">
                    {tx.batchNumber || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        tx.transactionType === "STOCK_IN" ||
                        tx.transactionType === "ORDER_RESTORE"
                          ? "bg-[#EBF7F0] text-[#237A50]"
                          : tx.transactionType === "ADJUSTMENT"
                            ? "bg-[#EDF6FB] text-[#159ED1]"
                            : "bg-red-50 text-red-700"
                      }`}
                    >
                      {tx.transactionType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#4F6779]">
                    {tx.previousQuantity}
                  </td>
                  <td className="px-4 py-3 font-bold">
                    <span
                      className={
                        tx.quantityDelta >= 0 ? "text-[#237A50]" : "text-red-600"
                      }
                    >
                      {tx.quantityDelta >= 0
                        ? `+${tx.quantityDelta}`
                        : tx.quantityDelta}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#173B56]">
                    {tx.newQuantity}
                  </td>
                  <td className="px-4 py-3 text-[#4F6779]">{tx.reason}</td>
                  <td className="px-4 py-3 text-[#5E7688]">
                    {tx.adminUserName || "System"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-[#DCE8F0] bg-white px-4 py-3 text-xs">
          <span className="text-[#5E7688]">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
