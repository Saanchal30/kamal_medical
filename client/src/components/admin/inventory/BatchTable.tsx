import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { formatDateIndia, formatINR } from "../../../lib/format";
import type { InventoryBatch } from "../../../types/inventory";

function getIstTodayString(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date()
  );
}

function getBatchExpiryBadge(expiryIso: string): {
  label: string;
  className: string;
} {
  const todayIst = getIstTodayString();
  const cutoffMs = new Date(`${todayIst}T23:59:59.999+05:30`).getTime();
  const expMs = new Date(expiryIso).getTime();
  const in30Ms = cutoffMs + 30 * 86400 * 1000;
  const in60Ms = cutoffMs + 60 * 86400 * 1000;

  if (expMs <= cutoffMs) {
    return { label: "EXPIRED", className: "bg-red-100 text-red-700" };
  }
  if (expMs <= in30Ms) {
    return { label: "EXPIRING ≤30d", className: "bg-amber-100 text-amber-800" };
  }
  if (expMs <= in60Ms) {
    return { label: "EXPIRING ≤60d", className: "bg-[#EDF6FB] text-[#159ED1]" };
  }
  return { label: "HEALTHY", className: "bg-[#EBF7F0] text-[#237A50]" };
}

export function BatchTable({
  batches,
  page,
  totalPages,
  onPageChange,
  onAdjustClick,
}: {
  batches: InventoryBatch[];
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onAdjustClick: (batch: InventoryBatch) => void;
}) {
  if (batches.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center text-sm text-[#5E7688]">
        No batches match the current filters.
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
                <th className="px-4 py-3">Product / SKU</th>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Purchase Price</th>
                <th className="px-4 py-3">Received Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF4F8]">
              {batches.map((b) => {
                const expBadge = getBatchExpiryBadge(b.expiryDate);
                return (
                  <tr key={b.id} className="hover:bg-[#F9FCFE]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#173B56]">
                        {b.productName || b.productId}
                      </p>
                      <p className="font-mono text-[11px] text-[#5E7688]">
                        {b.productSku || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#173B56]">
                      {b.batchNumber}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-medium text-[#173B56]">
                          {formatDateIndia(b.expiryDate)}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${expBadge.className}`}
                        >
                          {expBadge.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#4F6779]">
                      {b.quantityReceived}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#173B56]">
                      {b.quantityAvailable}
                    </td>
                    <td className="px-4 py-3 text-[#4F6779]">
                      {b.purchasePrice !== null ? formatINR(b.purchasePrice) : "—"}
                    </td>
                    <td className="px-4 py-3 text-[#5E7688] whitespace-nowrap">
                      {formatDateIndia(b.receivedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          b.isActive
                            ? "bg-[#EBF7F0] text-[#237A50]"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {b.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={!b.isActive}
                        onClick={() => onAdjustClick(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-2.5 py-1.5 font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Adjust</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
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
