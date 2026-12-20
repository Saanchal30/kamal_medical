import { Link } from "react-router-dom";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Info,
  RefreshCw,
} from "lucide-react";
import { formatDateIndia } from "../../../lib/format";
import type {
  InventoryAlertCounts,
  InventoryAlertItem,
  InventoryAlertSeverity,
  InventoryAlertType,
} from "../../../types/inventory";

const SEVERITY_STYLES: Record<
  InventoryAlertSeverity,
  { badge: string; border: string }
> = {
  CRITICAL: {
    badge: "bg-red-100 text-red-700",
    border: "border-l-4 border-l-red-500",
  },
  WARNING: {
    badge: "bg-amber-100 text-amber-800",
    border: "border-l-4 border-l-amber-500",
  },
  INFO: {
    badge: "bg-[#EDF6FB] text-[#159ED1]",
    border: "border-l-4 border-l-[#159ED1]",
  },
};

const TYPE_LABELS: Record<InventoryAlertType, string> = {
  OUT_OF_STOCK: "Out of Stock",
  LOW_STOCK: "Low Stock",
  EXPIRED: "Expired Batch",
  EXPIRING_SOON: "Expiring ≤ 30d",
  EXPIRING_MEDIUM: "Expiring 31–60d",
};

function SeverityIcon({ severity }: { severity: InventoryAlertSeverity }) {
  if (severity === "CRITICAL") {
    return <AlertOctagon className="h-4 w-4 text-red-600" />;
  }
  if (severity === "WARNING") {
    return <AlertTriangle className="h-4 w-4 text-amber-600" />;
  }
  return <Info className="h-4 w-4 text-[#159ED1]" />;
}

export function InventoryAlertsPanel({
  alerts,
  counts,
  selectedType,
  page,
  totalPages,
  filteredTotal,
  loading,
  onSelectType,
  onPageChange,
  onRefresh,
  onInspectProductBatches,
}: {
  alerts: InventoryAlertItem[];
  counts: InventoryAlertCounts | null;
  selectedType: "" | InventoryAlertType;
  page: number;
  totalPages: number;
  filteredTotal: number;
  loading: boolean;
  onSelectType: (nextType: "" | InventoryAlertType) => void;
  onPageChange: (nextPage: number) => void;
  onRefresh: () => void;
  onInspectProductBatches: (alert: InventoryAlertItem) => void;
}) {
  const filterButtons: Array<{
    key: "" | InventoryAlertType;
    label: string;
    count: number;
    tone: string;
  }> = [
    {
      key: "",
      label: "All Alerts",
      count: counts?.total ?? 0,
      tone: "text-[#173B56]",
    },
    {
      key: "OUT_OF_STOCK",
      label: "Out of Stock",
      count: counts?.OUT_OF_STOCK ?? 0,
      tone: "text-red-700",
    },
    {
      key: "LOW_STOCK",
      label: "Low Stock",
      count: counts?.LOW_STOCK ?? 0,
      tone: "text-amber-700",
    },
    {
      key: "EXPIRED",
      label: "Expired",
      count: counts?.EXPIRED ?? 0,
      tone: "text-red-700",
    },
    {
      key: "EXPIRING_SOON",
      label: "Expiring ≤30d",
      count: counts?.EXPIRING_SOON ?? 0,
      tone: "text-amber-700",
    },
    {
      key: "EXPIRING_MEDIUM",
      label: "Expiring 31–60d",
      count: counts?.EXPIRING_MEDIUM ?? 0,
      tone: "text-[#159ED1]",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Summary / Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filterButtons.map((btn) => {
            const active = selectedType === btn.key;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={() => onSelectType(btn.key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-[#173B56] bg-[#173B56] text-white"
                    : "border-[#DCE8F0] bg-white text-[#4F6779] hover:border-[#159ED1]"
                }`}
              >
                <span>{btn.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? "bg-white/20 text-white" : `bg-[#F4F8FA] ${btn.tone}`
                  }`}
                >
                  {btn.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] bg-white px-3 py-2 text-xs font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Alerts</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
          Calculating inventory alerts...
        </div>
      ) : alerts.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center text-sm text-[#237A50]">
          No active alerts for the selected category.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const style = SEVERITY_STYLES[alert.severity];
            return (
              <div
                key={alert.id}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8F0] bg-white p-4 shadow-sm ${style.border}`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityIcon severity={alert.severity} />
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}
                    >
                      {alert.severity}
                    </span>
                    <span className="rounded-full bg-[#F4F8FA] px-2 py-0.5 text-[10px] font-semibold text-[#173B56]">
                      {TYPE_LABELS[alert.type]}
                    </span>
                    <span className="text-xs font-bold text-[#173B56]">
                      {alert.productName}
                    </span>
                    <span className="font-mono text-[11px] text-[#5E7688]">
                      ({alert.productSku})
                    </span>
                  </div>

                  <p className="text-xs text-[#4F6779]">{alert.message}</p>

                  <div className="flex flex-wrap gap-4 text-[11px] text-[#5E7688]">
                    <span>
                      Qty: <strong className="text-[#173B56]">{alert.quantity}</strong>
                    </span>
                    {alert.minStockAlert !== null && (
                      <span>
                        Min Threshold:{" "}
                        <strong className="text-[#173B56]">
                          {alert.minStockAlert}
                        </strong>
                      </span>
                    )}
                    {alert.batchNumber && (
                      <span>
                        Batch:{" "}
                        <strong className="font-mono text-[#173B56]">
                          {alert.batchNumber}
                        </strong>
                      </span>
                    )}
                    {alert.expiryDate && (
                      <span>
                        Expiry:{" "}
                        <strong className="text-[#173B56]">
                          {formatDateIndia(alert.expiryDate)}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectProductBatches(alert)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 text-xs font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                  >
                    <span>View Batches</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <Link
                    to="/admin/products"
                    className="rounded-lg bg-[#F4F8FA] px-3 py-1.5 text-xs font-semibold text-[#4F6779] hover:text-[#173B56]"
                  >
                    Products
                  </Link>
                </div>
              </div>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-[#DCE8F0] bg-white px-4 py-3 text-xs text-[#5E7688]">
              <span>
                Page {page} of {totalPages} ({filteredTotal} alerts)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-2.5 py-1.5 font-semibold text-[#173B56] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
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
