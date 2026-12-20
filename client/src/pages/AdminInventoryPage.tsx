import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Boxes,
  History,
  LayoutDashboard,
  Plus,
  RefreshCw,
} from "lucide-react";
import { AdjustBatchModal } from "../components/admin/inventory/AdjustBatchModal";
import { BatchTable } from "../components/admin/inventory/BatchTable";
import { InventoryAlertsPanel } from "../components/admin/inventory/InventoryAlertsPanel";
import { InventoryOverviewPanel } from "../components/admin/inventory/InventoryOverviewPanel";
import { StockInModal } from "../components/admin/inventory/StockInModal";
import { TransactionTable } from "../components/admin/inventory/TransactionTable";
import { extractApiErrorMessage } from "../services/api";
import {
  fetchInventoryAlerts,
  fetchInventoryBatches,
  fetchInventoryOverview,
  fetchInventoryTransactions,
} from "../services/inventory";
import { fetchAdminProducts } from "../services/products";
import type { AdminProduct } from "../types/catalog";
import type {
  BatchExpiryStatus,
  BatchSortOption,
  InventoryAlertCounts,
  InventoryAlertItem,
  InventoryAlertType,
  InventoryBatch,
  InventoryOverview,
  InventoryTransaction,
  InventoryTransactionType,
} from "../types/inventory";

type InventoryTab = "overview" | "alerts" | "batches" | "transactions";

export function AdminInventoryPage() {
  const [activeTab, setActiveTab] = useState<InventoryTab>("overview");
  const [products, setProducts] = useState<AdminProduct[]>([]);

  const [overview, setOverview] = useState<InventoryOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [batchPage, setBatchPage] = useState(1);
  const [batchTotalPages, setBatchTotalPages] = useState(1);
  const [batchTotal, setBatchTotal] = useState(0);
  const [loadingBatches, setLoadingBatches] = useState(false);

  const [batchSearch, setBatchSearch] = useState("");
  const [batchProductId, setBatchProductId] = useState("");
  const [batchActive, setBatchActive] = useState<"" | "true" | "false">("");
  const [batchExpiryStatus, setBatchExpiryStatus] =
    useState<BatchExpiryStatus>("all");
  const [batchSort, setBatchSort] = useState<BatchSortOption>("expiry-asc");

  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [txPage, setTxPage] = useState(1);
  const [txTotalPages, setTxTotalPages] = useState(1);
  const [txTotal, setTxTotal] = useState(0);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  const [txProductId, setTxProductId] = useState("");
  const [txType, setTxType] = useState<"" | InventoryTransactionType>("");
  const [txStartDate, setTxStartDate] = useState("");
  const [txEndDate, setTxEndDate] = useState("");

  const [alerts, setAlerts] = useState<InventoryAlertItem[]>([]);
  const [alertCounts, setAlertCounts] = useState<InventoryAlertCounts | null>(null);
  const [alertType, setAlertType] = useState<"" | InventoryAlertType>("");
  const [alertPage, setAlertPage] = useState(1);
  const [alertTotalPages, setAlertTotalPages] = useState(1);
  const [alertFilteredTotal, setAlertFilteredTotal] = useState(0);
  const [loadingAlerts, setLoadingAlerts] = useState(false);

  const [showStockIn, setShowStockIn] = useState(false);
  const [adjustBatch, setAdjustBatch] = useState<InventoryBatch | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    try {
      const data = await fetchAdminProducts({ limit: 100 });
      setProducts(data.products);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const data = await fetchInventoryOverview();
      setOverview(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadBatches = useCallback(async () => {
    setLoadingBatches(true);
    try {
      const data = await fetchInventoryBatches({
        search: batchSearch.trim() || undefined,
        productId: batchProductId || undefined,
        isActive: batchActive || undefined,
        expiryStatus: batchExpiryStatus === "all" ? undefined : batchExpiryStatus,
        sort: batchSort,
        page: batchPage,
        limit: 15,
      });
      setBatches(data.batches);
      setBatchTotalPages(data.totalPages);
      setBatchTotal(data.total);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoadingBatches(false);
    }
  }, [
    batchActive,
    batchExpiryStatus,
    batchPage,
    batchProductId,
    batchSearch,
    batchSort,
  ]);

  const loadTransactions = useCallback(async () => {
    setLoadingTransactions(true);
    try {
      const data = await fetchInventoryTransactions({
        productId: txProductId || undefined,
        transactionType: txType || undefined,
        startDate: txStartDate || undefined,
        endDate: txEndDate || undefined,
        page: txPage,
        limit: 20,
      });
      setTransactions(data.transactions);
      setTxTotalPages(data.totalPages);
      setTxTotal(data.total);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoadingTransactions(false);
    }
  }, [txEndDate, txPage, txProductId, txStartDate, txType]);

  const loadAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      const data = await fetchInventoryAlerts({
        type: alertType || undefined,
        page: alertPage,
        limit: 15,
      });
      setAlerts(data.alerts);
      setAlertCounts(data.counts);
      setAlertTotalPages(data.totalPages);
      setAlertFilteredTotal(data.filteredTotal);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoadingAlerts(false);
    }
  }, [alertPage, alertType]);

  useEffect(() => {
    void loadProducts();
    void loadOverview();
    void loadAlerts();
  }, [loadAlerts, loadOverview, loadProducts]);

  useEffect(() => {
    if (activeTab === "batches") {
      void loadBatches();
    }
  }, [activeTab, loadBatches]);

  useEffect(() => {
    if (activeTab === "transactions") {
      void loadTransactions();
    }
  }, [activeTab, loadTransactions]);

  const refreshAll = async () => {
    setError(null);
    await Promise.all([
      loadOverview(),
      loadAlerts(),
      loadProducts(),
      activeTab === "batches" ? loadBatches() : Promise.resolve(),
      activeTab === "transactions" ? loadTransactions() : Promise.resolve(),
    ]);
  };

  const handleMutationSuccess = async (message: string) => {
    setFeedback(message);
    setError(null);
    setShowStockIn(false);
    setAdjustBatch(null);
    await Promise.all([
      loadOverview(),
      loadAlerts(),
      loadProducts(),
      loadBatches(),
      loadTransactions(),
    ]);
  };

  const handleInspectProductBatches = (alert: InventoryAlertItem) => {
    setBatchSearch("");
    setBatchProductId(alert.productId);
    setBatchActive("true");
    if (alert.type === "EXPIRED") {
      setBatchExpiryStatus("expired");
    } else if (alert.type === "EXPIRING_SOON") {
      setBatchExpiryStatus("expiring30");
    } else if (alert.type === "EXPIRING_MEDIUM") {
      setBatchExpiryStatus("expiring60");
    } else {
      setBatchExpiryStatus("all");
    }
    setBatchPage(1);
    setActiveTab("batches");
  };

  const hasBatchFilters = Boolean(
    batchSearch ||
      batchProductId ||
      batchActive ||
      batchExpiryStatus !== "all" ||
      batchSort !== "expiry-asc"
  );

  const hasTxFilters = Boolean(
    txProductId || txType || txStartDate || txEndDate
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-[#173B56]">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-[#4F6779]">
            Track medicine batches, expiry dates, stock-ins, and immutable audit transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] px-3.5 py-2 text-xs font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setError(null);
              setShowStockIn(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1189B6]"
          >
            <Plus className="h-4 w-4" />
            <span>Record Stock-In</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-semibold text-red-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-[#DCE8F0] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "overview"
              ? "bg-[#173B56] text-white"
              : "bg-white text-[#4F6779] hover:bg-[#EDF6FB] hover:text-[#173B56]"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("alerts")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "alerts"
              ? "bg-[#173B56] text-white"
              : "bg-white text-[#4F6779] hover:bg-[#EDF6FB] hover:text-[#173B56]"
          }`}
        >
          <Bell className="h-4 w-4" />
          <span>Alerts</span>
          {alertCounts && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                activeTab === "alerts"
                  ? "bg-white/20 text-white"
                  : alertCounts.total > 0
                    ? "bg-red-100 text-red-700"
                    : "bg-[#EBF7F0] text-[#237A50]"
              }`}
            >
              {alertCounts.total}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("batches")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "batches"
              ? "bg-[#173B56] text-white"
              : "bg-white text-[#4F6779] hover:bg-[#EDF6FB] hover:text-[#173B56]"
          }`}
        >
          <Boxes className="h-4 w-4" />
          <span>Batches</span>
          {overview && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === "batches"
                  ? "bg-white/20 text-white"
                  : "bg-[#EDF6FB] text-[#159ED1]"
              }`}
            >
              {overview.summary.activeBatchesCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transactions")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "transactions"
              ? "bg-[#173B56] text-white"
              : "bg-white text-[#4F6779] hover:bg-[#EDF6FB] hover:text-[#173B56]"
          }`}
        >
          <History className="h-4 w-4" />
          <span>Transactions</span>
        </button>
      </div>

      {activeTab === "overview" && (
        loadingOverview && !overview ? (
          <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
            Loading inventory overview...
          </div>
        ) : overview ? (
          <InventoryOverviewPanel overview={overview} />
        ) : (
          <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
            Unable to load inventory overview.
          </div>
        )
      )}

      {activeTab === "alerts" && (
        <InventoryAlertsPanel
          alerts={alerts}
          counts={alertCounts}
          selectedType={alertType}
          page={alertPage}
          totalPages={alertTotalPages}
          filteredTotal={alertFilteredTotal}
          loading={loadingAlerts}
          onSelectType={(nextType) => {
            setAlertType(nextType);
            setAlertPage(1);
          }}
          onPageChange={setAlertPage}
          onRefresh={() => void loadAlerts()}
          onInspectProductBatches={handleInspectProductBatches}
        />
      )}

      {activeTab === "batches" && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-[#DCE8F0] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="text"
              value={batchSearch}
              onChange={(e) => {
                setBatchSearch(e.target.value);
                setBatchPage(1);
              }}
              placeholder="Search medicine, SKU, or batch #..."
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none lg:col-span-2"
            />

            <select
              value={batchProductId}
              onChange={(e) => {
                setBatchProductId(e.target.value);
                setBatchPage(1);
              }}
              aria-label="Filter batches by product"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="">All Products</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </select>

            <select
              value={batchActive}
              onChange={(e) => {
                setBatchActive(e.target.value as "" | "true" | "false");
                setBatchPage(1);
              }}
              aria-label="Filter batches by status"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="true">Active Only</option>
              <option value="false">Inactive Only</option>
            </select>

            <select
              value={batchExpiryStatus}
              onChange={(e) => {
                setBatchExpiryStatus(e.target.value as BatchExpiryStatus);
                setBatchPage(1);
              }}
              aria-label="Filter batches by expiry"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="all">All Expiry States</option>
              <option value="healthy">Healthy (&gt; 60d)</option>
              <option value="expiring60">Expiring ≤ 60d</option>
              <option value="expiring30">Expiring ≤ 30d</option>
              <option value="expired">Expired</option>
            </select>

            <select
              value={batchSort}
              onChange={(e) => {
                setBatchSort(e.target.value as BatchSortOption);
                setBatchPage(1);
              }}
              aria-label="Sort batches"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="expiry-asc">Expiry: Earliest First (FEFO)</option>
              <option value="expiry-desc">Expiry: Latest First</option>
              <option value="received-desc">Received: Newest First</option>
              <option value="received-asc">Received: Oldest First</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-[#5E7688]">
            <span>
              Showing {batches.length} of {batchTotal} batches
            </span>
            {hasBatchFilters && (
              <button
                type="button"
                onClick={() => {
                  setBatchSearch("");
                  setBatchProductId("");
                  setBatchActive("");
                  setBatchExpiryStatus("all");
                  setBatchSort("expiry-asc");
                  setBatchPage(1);
                }}
                className="font-semibold text-[#159ED1] hover:underline"
              >
                Reset batch filters
              </button>
            )}
          </div>

          {loadingBatches ? (
            <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
              Loading batches...
            </div>
          ) : (
            <BatchTable
              batches={batches}
              page={batchPage}
              totalPages={batchTotalPages}
              onPageChange={setBatchPage}
              onAdjustClick={setAdjustBatch}
            />
          )}
        </div>
      )}

      {activeTab === "transactions" && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-[#DCE8F0] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={txProductId}
              onChange={(e) => {
                setTxProductId(e.target.value);
                setTxPage(1);
              }}
              aria-label="Filter transactions by product"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="">All Products</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </select>

            <select
              value={txType}
              onChange={(e) => {
                setTxType(e.target.value as "" | InventoryTransactionType);
                setTxPage(1);
              }}
              aria-label="Filter transactions by type"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="">All Transaction Types</option>
              <option value="STOCK_IN">STOCK_IN</option>
              <option value="STOCK_OUT">STOCK_OUT</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
              <option value="ORDER_DEDUCTION">ORDER_DEDUCTION</option>
              <option value="ORDER_RESTORE">ORDER_RESTORE</option>
            </select>

            <input
              type="date"
              value={txStartDate}
              onChange={(e) => {
                setTxStartDate(e.target.value);
                setTxPage(1);
              }}
              aria-label="Start date"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            />

            <input
              type="date"
              value={txEndDate}
              onChange={(e) => {
                setTxEndDate(e.target.value);
                setTxPage(1);
              }}
              aria-label="End date"
              className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#5E7688]">
            <span>
              Showing {transactions.length} of {txTotal} transactions
            </span>
            {hasTxFilters && (
              <button
                type="button"
                onClick={() => {
                  setTxProductId("");
                  setTxType("");
                  setTxStartDate("");
                  setTxEndDate("");
                  setTxPage(1);
                }}
                className="font-semibold text-[#159ED1] hover:underline"
              >
                Reset transaction filters
              </button>
            )}
          </div>

          {loadingTransactions ? (
            <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
              Loading transaction history...
            </div>
          ) : (
            <TransactionTable
              transactions={transactions}
              page={txPage}
              totalPages={txTotalPages}
              onPageChange={setTxPage}
            />
          )}
        </div>
      )}

      {showStockIn && (
        <StockInModal
          products={products}
          onClose={() => setShowStockIn(false)}
          onSuccess={(msg) => void handleMutationSuccess(msg)}
        />
      )}

      {adjustBatch && (
        <AdjustBatchModal
          batch={adjustBatch}
          onClose={() => setAdjustBatch(null)}
          onSuccess={(msg) => void handleMutationSuccess(msg)}
        />
      )}
    </div>
  );
}
