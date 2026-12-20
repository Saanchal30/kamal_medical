import { AlertTriangle, Boxes, Clock, Package } from "lucide-react";
import { formatDateIndia, formatDateTimeIndia } from "../../../lib/format";
import type { InventoryOverview } from "../../../types/inventory";

export function InventoryOverviewPanel({
  overview,
}: {
  overview: InventoryOverview;
}) {
  const s = overview.summary;

  const kpiCards = [
    { label: "Total Products", value: s.totalProducts, tone: "text-[#173B56]" },
    { label: "Active Products", value: s.activeProducts, tone: "text-[#159ED1]" },
    {
      label: "Total Sellable Stock",
      value: s.totalSellableStock,
      tone: "text-[#36B879]",
    },
    { label: "Low-Stock Products", value: s.lowStockCount, tone: "text-amber-700" },
    { label: "Out-of-Stock", value: s.outOfStockCount, tone: "text-red-600" },
    { label: "Active Batches", value: s.activeBatchesCount, tone: "text-[#173B56]" },
    { label: "Expired Batches", value: s.expiredBatchesCount, tone: "text-red-600" },
    {
      label: "Expiring Soon (≤30d)",
      value: s.expiringSoonCount,
      tone: "text-amber-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* 8 Exact Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#DCE8F0] bg-white p-4 shadow-sm"
          >
            <p className="text-[11px] font-medium text-[#5E7688]">
              {card.label}
            </p>
            <p className={`mt-1 text-2xl font-extrabold ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Stock & Expiry Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-5 shadow-sm space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#173B56]">
            <Package className="h-4.5 w-4.5 text-red-600" />
            <span>Low-Stock &amp; Out-of-Stock Products</span>
          </h2>

          {overview.outOfStockProducts.length === 0 &&
          overview.lowStockProducts.length === 0 ? (
            <p className="rounded-lg bg-[#EBF7F0] px-3.5 py-2.5 text-xs font-medium text-[#237A50]">
              All active products are above minimum stock thresholds.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {overview.outOfStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800"
                >
                  <div>
                    <span className="font-semibold">{p.name}</span>{" "}
                    <span className="font-mono text-[11px] opacity-80">
                      ({p.sku})
                    </span>
                  </div>
                  <span className="font-bold">OUT OF STOCK</span>
                </div>
              ))}
              {overview.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
                >
                  <div>
                    <span className="font-semibold">{p.name}</span>{" "}
                    <span className="font-mono text-[11px] opacity-80">
                      ({p.sku})
                    </span>
                  </div>
                  <span className="font-bold">
                    {p.stock} left (min {p.minStockAlert})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-5 shadow-sm space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#173B56]">
            <AlertTriangle className="h-4.5 w-4.5 text-amber-700" />
            <span>Expired &amp; Expiring-Soon Batches</span>
          </h2>

          {overview.expiredBatches.length === 0 &&
          overview.expiringSoonBatches.length === 0 ? (
            <p className="rounded-lg bg-[#EBF7F0] px-3.5 py-2.5 text-xs font-medium text-[#237A50]">
              No active batches are expired or expiring within 30 days.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {overview.expiredBatches.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800"
                >
                  <div>
                    <span className="font-semibold">
                      {b.productName || b.productId}
                    </span>{" "}
                    <span className="font-mono text-[11px]">
                      ({b.batchNumber})
                    </span>
                  </div>
                  <span className="font-bold">
                    EXPIRED {formatDateIndia(b.expiryDate)} ({b.quantityAvailable})
                  </span>
                </div>
              ))}
              {overview.expiringSoonBatches.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
                >
                  <div>
                    <span className="font-semibold">
                      {b.productName || b.productId}
                    </span>{" "}
                    <span className="font-mono text-[11px]">
                      ({b.batchNumber})
                    </span>
                  </div>
                  <span className="font-bold">
                    Exp {formatDateIndia(b.expiryDate)} ({b.quantityAvailable})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#173B56]">
          <Clock className="h-4.5 w-4.5 text-[#159ED1]" />
          <span>Recent Inventory Transactions</span>
        </h2>

        {overview.recentTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-[#5E7688]">
            <Boxes className="mb-2 h-8 w-8 text-[#A8C2D4]" />
            No inventory transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5EEF4] text-[#5E7688]">
                <tr>
                  <th className="py-2 pr-3">Date &amp; Time</th>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Change</th>
                  <th className="py-2 pr-3">Reason</th>
                  <th className="py-2">Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF4F8]">
                {overview.recentTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 pr-3 text-[#5E7688] whitespace-nowrap">
                      {formatDateTimeIndia(tx.createdAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#173B56]">
                      {tx.productName || tx.productId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {tx.batchNumber || "—"}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {tx.transactionType}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`font-bold ${
                          tx.quantityDelta >= 0
                            ? "text-[#237A50]"
                            : "text-red-600"
                        }`}
                      >
                        {tx.quantityDelta >= 0 ? `+${tx.quantityDelta}` : tx.quantityDelta}
                      </span>{" "}
                      <span className="text-[#5E7688]">
                        ({tx.previousQuantity} → {tx.newQuantity})
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#4F6779]">{tx.reason}</td>
                    <td className="py-2.5 text-[#5E7688]">
                      {tx.adminUserName || "System"}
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
