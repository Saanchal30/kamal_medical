import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { extractApiErrorMessage } from "../../../services/api";
import { createStockInBatch } from "../../../services/inventory";
import type { AdminProduct } from "../../../types/catalog";

export function StockInModal({
  products,
  onClose,
  onSuccess,
}: {
  products: AdminProduct[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const activeProducts = products.filter((p) => p.isActive);
  const [productId, setProductId] = useState(activeProducts[0]?.id ?? "");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [quantityReceived, setQuantityReceived] = useState("20");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!productId) {
      setError("Please select an active product.");
      return;
    }

    const qty = Number(quantityReceived);
    if (!Number.isInteger(qty) || qty < 1) {
      setError("Quantity received must be a positive whole number.");
      return;
    }

    const parsedCost = purchasePrice.trim() ? Number(purchasePrice) : null;
    if (parsedCost !== null && (Number.isNaN(parsedCost) || parsedCost < 0)) {
      setError("Purchase price must be a non-negative number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createStockInBatch({
        productId,
        batchNumber: batchNumber.trim(),
        expiryDate,
        quantityReceived: qty,
        purchasePrice: parsedCost,
        notes: notes.trim() || null,
      });
      onSuccess(
        `Batch "${res.batch.batchNumber}" received (+${res.batch.quantityReceived}). Updated sellable stock: ${res.sellableStock}.`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173B56]/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5EEF4] px-6 py-4">
          <h2 className="text-lg font-bold text-[#173B56]">
            Record Stock-In (New Batch)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stock-in modal"
            className="rounded-lg p-1 text-[#5E7688] hover:bg-[#F4F8FA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 text-xs">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Product *
            </label>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
            >
              {activeProducts.length === 0 ? (
                <option value="">No active products available</option>
              ) : (
                activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Batch Number *
              </label>
              <input
                required
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g. B-2027-01"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Expiry Date *
              </label>
              <input
                required
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Quantity Received *
              </label>
              <input
                required
                type="number"
                min={1}
                step={1}
                value={quantityReceived}
                onChange={(e) => setQuantityReceived(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Purchase Price ₹ (Optional)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="Cost per unit"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Notes / Invoice Reference (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Distributor Invoice #INV-2026-88"
              className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E5EEF4] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DCE8F0] px-4 py-2 font-semibold text-[#173B56]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || activeProducts.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#159ED1] px-5 py-2 font-semibold text-white hover:bg-[#1189B6] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{submitting ? "Saving..." : "Add Stock Batch"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
