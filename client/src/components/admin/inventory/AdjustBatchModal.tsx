import { useState, type FormEvent } from "react";
import axios from "axios";
import { AlertTriangle, X } from "lucide-react";
import { extractApiErrorMessage } from "../../../services/api";
import { adjustInventoryBatch } from "../../../services/inventory";
import type { InventoryBatch } from "../../../types/inventory";

export function AdjustBatchModal({
  batch,
  onClose,
  onSuccess,
}: {
  batch: InventoryBatch;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [newQuantity, setNewQuantity] = useState(String(batch.quantityAvailable));
  const [reason, setReason] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedQty = Number(newQuantity);
  const delta = Number.isInteger(parsedQty)
    ? parsedQty - batch.quantityAvailable
    : 0;

  const handleContinue = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      setError("New quantity must be a non-negative whole number.");
      return;
    }
    if (reason.trim().length < 3) {
      setError("Please enter an adjustment reason (at least 3 characters).");
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmSubmit = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await adjustInventoryBatch(batch.id, {
        newQuantity: parsedQty,
        expectedPreviousQuantity: batch.quantityAvailable,
        reason: reason.trim(),
      });
      onSuccess(
        `Batch "${batch.batchNumber}" adjusted to ${res.batch.quantityAvailable} (${res.transaction.transactionType}). Updated sellable stock: ${res.sellableStock}.`
      );
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setError(
          "Conflict: This batch was modified by another operation while you were editing. Close this dialog, refresh inventory, and try again."
        );
      } else {
        setError(extractApiErrorMessage(err));
      }
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173B56]/50 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5EEF4] px-6 py-4">
          <h2 className="text-lg font-bold text-[#173B56]">
            Adjust Batch Stock ({batch.batchNumber})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close adjustment modal"
            className="rounded-lg p-1 text-[#5E7688] hover:bg-[#F4F8FA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-3.5 space-y-1">
            <p className="font-bold text-[#173B56]">
              {batch.productName || batch.productId}
            </p>
            <p className="text-[#5E7688]">
              Current Available Quantity:{" "}
              <strong className="text-[#173B56]">{batch.quantityAvailable}</strong>
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {!confirmStep ? (
            <form onSubmit={handleContinue} className="space-y-4">
              <div>
                <label className="mb-1 block font-semibold text-[#173B56]">
                  New Available Quantity *
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  step={1}
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#173B56]">
                  Adjustment Reason *
                </label>
                <textarea
                  required
                  minLength={3}
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Damaged pack removed, Physical count reconciliation"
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
                  className="rounded-lg bg-[#159ED1] px-5 py-2 font-semibold text-white hover:bg-[#1189B6]"
                >
                  Review Adjustment
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div className="space-y-1">
                  <p className="font-bold">Confirm Audit-Logged Adjustment</p>
                  <p>
                    Quantity will change from{" "}
                    <strong>{batch.quantityAvailable}</strong> to{" "}
                    <strong>{parsedQty}</strong> (
                    <strong>{delta >= 0 ? `+${delta}` : delta}</strong>) as{" "}
                    <strong>{delta >= 0 ? "ADJUSTMENT" : "STOCK_OUT"}</strong>.
                  </p>
                  <p className="text-[11px] text-amber-900">
                    Reason: {reason.trim()}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E5EEF4] pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmStep(false)}
                  className="rounded-lg border border-[#DCE8F0] px-4 py-2 font-semibold text-[#173B56]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmSubmit()}
                  className="rounded-lg bg-[#173B56] px-5 py-2 font-semibold text-white hover:bg-[#159ED1] disabled:opacity-60"
                >
                  {submitting ? "Applying..." : "Confirm Adjustment"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
