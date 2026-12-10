"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Boxes, Plus, Truck } from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type {
  InventoryTransactionRecord,
  ProductBatchRecord,
  ProductRecord,
  SupplierRecord,
} from "@/lib/types";

export function InventoryAdminClient({
  initialProducts,
  initialBatches,
  initialSuppliers,
  initialTransactions,
}: {
  initialProducts: ProductRecord[];
  initialBatches: ProductBatchRecord[];
  initialSuppliers: SupplierRecord[];
  initialTransactions: InventoryTransactionRecord[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [batches, setBatches] = useState(initialBatches);
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [tab, setTab] = useState<
    "batches" | "alerts" | "stock-in" | "suppliers" | "history"
  >("batches");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add Batch Form
  const [batchForm, setBatchForm] = useState({
    productId: initialProducts[0]?.id || "",
    supplierId: initialSuppliers[0]?.id || "",
    batchNumber: "",
    expiryDate: "",
    purchasePrice: "",
    quantityReceived: "25",
    notes: "",
  });

  // Adjust Stock State
  const [adjustBatchId, setAdjustBatchId] = useState<string | null>(null);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  // Supplier Form
  const [supForm, setSupForm] = useState({
    name: "",
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
    gstin: "",
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);
  const in60 = new Date(Date.now() + 60 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);

  const metrics = useMemo(() => {
    const totalSellable = products.reduce((s, p) => s + p.stock, 0);
    const lowStock = products.filter(
      (p) => p.isActive && p.stock > 0 && p.stock <= p.minStockAlert
    );
    const outOfStock = products.filter((p) => p.isActive && p.stock <= 0);
    const expired = batches.filter(
      (b) => b.isActive && b.quantityAvailable > 0 && b.expiryDate <= todayStr
    );
    const exp30 = batches.filter(
      (b) =>
        b.isActive &&
        b.quantityAvailable > 0 &&
        b.expiryDate > todayStr &&
        b.expiryDate <= in30
    );
    const exp60 = batches.filter(
      (b) =>
        b.isActive &&
        b.quantityAvailable > 0 &&
        b.expiryDate > in30 &&
        b.expiryDate <= in60
    );
    return { totalSellable, lowStock, outOfStock, expired, exp30, exp60 };
  }, [products, batches, todayStr, in30, in60]);

  const refreshInventory = async () => {
    const res = await fetch("/api/admin/inventory");
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products);
      setBatches(data.batches);
      setSuppliers(data.suppliers);
      setTransactions(data.transactions);
    }
  };

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((v) => (v === msg ? null : v)), 3500);
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_batch",
        ...batchForm,
        quantityReceived: Number(batchForm.quantityReceived),
        purchasePrice: batchForm.purchasePrice
          ? Number(batchForm.purchasePrice)
          : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Failed to add batch.");
      return;
    }
    notify("New batch recorded and sellable stock synced.");
    setBatchForm({ ...batchForm, batchNumber: "", notes: "" });
    await refreshInventory();
    setTab("batches");
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustBatchId) return;
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "adjust_batch",
        batchId: adjustBatchId,
        newQuantity: Number(adjustQty),
        reason: adjustReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Adjustment failed.");
      return;
    }
    notify("Batch stock adjusted and logged.");
    setAdjustBatchId(null);
    setAdjustQty("");
    setAdjustReason("");
    await refreshInventory();
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_supplier", ...supForm }),
    });
    const data = await res.json();
    if (res.ok) {
      setSuppliers(data.suppliers);
      setSupForm({
        name: "",
        contactPerson: "",
        phone: "",
        email: "",
        address: "",
        gstin: "",
      });
      notify("Supplier added.");
    } else {
      notify(data.error || "Failed to add supplier.");
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Sellable Units", value: metrics.totalSellable, tone: "text-[#173B56]" },
          { label: "Low Stock", value: metrics.lowStock.length, tone: "text-amber-700" },
          { label: "Out of Stock", value: metrics.outOfStock.length, tone: "text-red-600" },
          { label: "Expiring ≤ 30d", value: metrics.exp30.length, tone: "text-amber-700" },
          { label: "Expiring 31–60d", value: metrics.exp60.length, tone: "text-[#159ED1]" },
          { label: "Expired (Blocked)", value: metrics.expired.length, tone: "text-red-600" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <p className="text-[11px] font-medium text-[#647B8C]">{card.label}</p>
            <p className={`mt-1 font-heading text-2xl font-extrabold ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#36B879]/40 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#258958]">
          {feedback}
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["batches", "Batches & Stock Adjustments"],
            ["alerts", "Stock & Expiry Alerts"],
            ["stock-in", "Stock-In (New Batch)"],
            ["suppliers", "Suppliers"],
            ["history", "Transaction History"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold ${
              tab === id
                ? "bg-[#159ED1] text-white"
                : "border border-[#DCE8F0] bg-white text-[#173B56]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "batches" && (
        <div className="space-y-4">
          {adjustBatchId && (
            <form
              onSubmit={handleAdjustSubmit}
              className="rounded-xl border border-[#159ED1] bg-[#EDF6FB] p-5 space-y-3"
            >
              <h3 className="font-heading text-sm font-bold text-[#173B56]">
                Adjust Batch Quantity (Audit-Logged)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                <input
                  required
                  type="number"
                  min={0}
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  placeholder="New Available Quantity"
                  className="rounded border border-[#DCE8F0] bg-white px-3 py-2"
                />
                <input
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Reason (e.g. Damaged pack, Physical count reconciliation)"
                  className="rounded border border-[#DCE8F0] bg-white px-3 py-2 sm:col-span-2"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded bg-[#173B56] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Confirm Adjustment
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustBatchId(null)}
                  className="rounded border border-[#DCE8F0] bg-white px-4 py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 font-heading text-base font-bold text-[#173B56]">
              <Boxes className="h-4.5 w-4.5 text-[#159ED1]" />
              <span>Medicine Batches &amp; Expiry Tracking</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                  <tr>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Batch #</th>
                    <th className="py-2 pr-3">Expiry Date</th>
                    <th className="py-2 pr-3">Supplier</th>
                    <th className="py-2 pr-3">Cost</th>
                    <th className="py-2 pr-3">Available / Recv</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {batches.map((b) => {
                    const isExpired = b.expiryDate <= todayStr;
                    const isExpSoon = !isExpired && b.expiryDate <= in60;
                    return (
                      <tr key={b.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-[#173B56]">
                            {b.productName}
                          </p>
                          <p className="text-[11px] text-[#647B8C]">
                            {b.productSku}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold">
                          {b.batchNumber}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              isExpired
                                ? "bg-red-100 text-red-700"
                                : isExpSoon
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-[#EBF7F0] text-[#258958]"
                            }`}
                          >
                            {b.expiryDate}
                            {isExpired ? " (EXPIRED)" : ""}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-[#4F6779]">
                          {b.supplierName || "—"}
                        </td>
                        <td className="py-2.5 pr-3">
                          {b.purchasePrice !== null
                            ? formatINR(b.purchasePrice)
                            : "—"}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-[#173B56]">
                          {b.quantityAvailable} / {b.quantityReceived}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustBatchId(b.id);
                              setAdjustQty(String(b.quantityAvailable));
                              setAdjustReason("");
                            }}
                            className="font-semibold text-[#159ED1] hover:underline"
                          >
                            Adjust Stock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "alerts" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-red-700">
              <AlertTriangle className="h-4 w-4" />
              <span>Low-Stock &amp; Out-of-Stock Products</span>
            </h3>
            {metrics.outOfStock.length === 0 && metrics.lowStock.length === 0 ? (
              <p className="text-xs text-[#36B879]">No stock warnings.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {metrics.outOfStock.map((p) => (
                  <li
                    key={p.id}
                    className="flex justify-between rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
                  >
                    <span>{p.name}</span>
                    <strong>OUT OF STOCK</strong>
                  </li>
                ))}
                {metrics.lowStock.map((p) => (
                  <li
                    key={p.id}
                    className="flex justify-between rounded border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
                  >
                    <span>{p.name}</span>
                    <strong>
                      {p.stock} left (min {p.minStockAlert})
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              <span>Expired &amp; Near-Expiry Batches (30 / 60 days)</span>
            </h3>
            {metrics.expired.length === 0 &&
            metrics.exp30.length === 0 &&
            metrics.exp60.length === 0 ? (
              <p className="text-xs text-[#36B879]">
                No batches expired or expiring within 60 days.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {metrics.expired.map((b) => (
                  <li
                    key={b.id}
                    className="flex justify-between rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
                  >
                    <span>
                      {b.productName} — {b.batchNumber}
                    </span>
                    <strong>EXPIRED {b.expiryDate}</strong>
                  </li>
                ))}
                {metrics.exp30.map((b) => (
                  <li
                    key={b.id}
                    className="flex justify-between rounded border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900"
                  >
                    <span>
                      {b.productName} — {b.batchNumber}
                    </span>
                    <strong>Expiring ≤30d ({b.expiryDate})</strong>
                  </li>
                ))}
                {metrics.exp60.map((b) => (
                  <li
                    key={b.id}
                    className="flex justify-between rounded border border-blue-200 bg-blue-50 px-3 py-2 text-[#173B56]"
                  >
                    <span>
                      {b.productName} — {b.batchNumber}
                    </span>
                    <strong>Expiring ≤60d ({b.expiryDate})</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === "stock-in" && (
        <form
          onSubmit={handleAddBatch}
          className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4"
        >
          <h2 className="font-heading text-base font-bold text-[#173B56]">
            Record New Purchase / Stock-In Batch
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <select
              value={batchForm.productId}
              onChange={(e) =>
                setBatchForm({ ...batchForm, productId: e.target.value })
              }
              className="rounded-md border border-[#DCE8F0] px-3 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
            <select
              value={batchForm.supplierId}
              onChange={(e) =>
                setBatchForm({ ...batchForm, supplierId: e.target.value })
              }
              className="rounded-md border border-[#DCE8F0] px-3 py-2"
            >
              <option value="">Select Supplier (Optional)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Batch Number *"
              value={batchForm.batchNumber}
              onChange={(e) =>
                setBatchForm({ ...batchForm, batchNumber: e.target.value })
              }
              className="rounded-md border border-[#DCE8F0] px-3 py-2"
            />
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#647B8C]">
                Expiry Date *
              </label>
              <input
                required
                type="date"
                value={batchForm.expiryDate}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, expiryDate: e.target.value })
                }
                className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#647B8C]">
                Quantity Received *
              </label>
              <input
                required
                type="number"
                min={1}
                value={batchForm.quantityReceived}
                onChange={(e) =>
                  setBatchForm({
                    ...batchForm,
                    quantityReceived: e.target.value,
                  })
                }
                className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#647B8C]">
                Purchase Price ₹ (per unit)
              </label>
              <input
                type="number"
                step="0.01"
                value={batchForm.purchasePrice}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, purchasePrice: e.target.value })
                }
                className="w-full rounded-md border border-[#DCE8F0] px-3 py-2"
              />
            </div>
          </div>
          <input
            placeholder="Purchase Invoice / Notes"
            value={batchForm.notes}
            onChange={(e) =>
              setBatchForm({ ...batchForm, notes: e.target.value })
            }
            className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#159ED1] px-5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Add Batch to Inventory</span>
          </button>
        </form>
      )}

      {tab === "suppliers" && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddSupplier}
            className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3"
          >
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#173B56]">
              <Truck className="h-4.5 w-4.5 text-[#159ED1]" />
              <span>Add Supplier</span>
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <input
                required
                placeholder="Supplier / Distributor Name *"
                value={supForm.name}
                onChange={(e) =>
                  setSupForm({ ...supForm, name: e.target.value })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Contact Person"
                value={supForm.contactPerson}
                onChange={(e) =>
                  setSupForm({ ...supForm, contactPerson: e.target.value })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Phone"
                value={supForm.phone}
                onChange={(e) =>
                  setSupForm({ ...supForm, phone: e.target.value })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                type="email"
                placeholder="Email"
                value={supForm.email}
                onChange={(e) =>
                  setSupForm({ ...supForm, email: e.target.value })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="GSTIN"
                value={supForm.gstin}
                onChange={(e) =>
                  setSupForm({ ...supForm, gstin: e.target.value })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Address"
                value={supForm.address}
                onChange={(e) =>
                  setSupForm({ ...supForm, address: e.target.value })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Supplier
            </button>
          </form>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <h3 className="mb-3 font-heading text-sm font-bold text-[#173B56]">
              Suppliers ({suppliers.length})
            </h3>
            <div className="divide-y divide-[#EDF2F7] text-xs">
              {suppliers.map((s) => (
                <div key={s.id} className="py-2.5 flex justify-between">
                  <div>
                    <p className="font-semibold text-[#173B56]">{s.name}</p>
                    <p className="text-[#647B8C]">
                      {s.contactPerson || "—"} • {s.phone || "—"} •{" "}
                      {s.gstin ? `GSTIN: ${s.gstin}` : ""}
                    </p>
                  </div>
                  <span className="text-[#647B8C]">{s.address}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-bold text-[#173B56]">
            Inventory Transaction Ledger ({transactions.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                <tr>
                  <th className="py-2 pr-3">Date / Time</th>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Prev → New</th>
                  <th className="py-2 pr-3">Reason</th>
                  <th className="py-2">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2 pr-3 text-[#647B8C]">
                      {formatDateIndia(tx.createdAt)}
                    </td>
                    <td className="py-2 pr-3 font-medium text-[#173B56]">
                      {tx.productName}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {tx.batchNumber || "—"}
                    </td>
                    <td className="py-2 pr-3 font-semibold">
                      {tx.transactionType}
                    </td>
                    <td className="py-2 pr-3">
                      {tx.previousQuantity} →{" "}
                      <strong
                        className={
                          tx.quantityDelta >= 0
                            ? "text-[#36B879]"
                            : "text-red-600"
                        }
                      >
                        {tx.newQuantity} ({tx.quantityDelta >= 0 ? "+" : ""}
                        {tx.quantityDelta})
                      </strong>
                    </td>
                    <td className="py-2 pr-3 text-[#4F6779]">{tx.reason}</td>
                    <td className="py-2 text-[#647B8C]">
                      {tx.adminUserName || "System"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
