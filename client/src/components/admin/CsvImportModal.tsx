import { useState, type FormEvent } from "react";
import { Upload, X } from "lucide-react";
import { extractApiErrorMessage } from "../../services/api";
import { importProductsCsv } from "../../services/products";
import type { CsvImportResult } from "../../types/catalog";

const SAMPLE_HEADER =
  "sku,name,generic_name,brand,manufacturer,category,mrp,price,purchase_price,gst_percent,requires_prescription,description\n";

export function CsvImportModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [csv, setCsv] = useState(SAMPLE_HEADER);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    try {
      const res = await importProductsCsv(csv);
      setResult(res);
      if (res.importedCount > 0) {
        onImported();
      }
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173B56]/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5EEF4] px-6 py-4">
          <h2 className="text-lg font-bold text-[#173B56]">
            Bulk CSV Product Import
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import modal"
            className="rounded-lg p-1 text-[#5E7688] hover:bg-[#F4F8FA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 text-xs">
          <p className="text-[#4F6779]">
            Paste CSV rows below. Each row is validated individually (SKU uniqueness,
            valid category slug/name, <code>price ≤ mrp</code>). Stock is initialized
            to <code>0</code>.
          </p>

          <textarea
            rows={8}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            className="w-full rounded-lg border border-[#DCE8F0] p-3 font-mono text-xs"
          />

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-700"
            >
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-xl border border-[#DCE8F0] bg-[#F4F8FA] p-4">
              <p className="font-bold text-[#173B56]">
                Imported: {result.importedCount} • Failed: {result.failedCount}
              </p>
              {result.errors.length > 0 && (
                <ul className="max-h-36 space-y-1 overflow-y-auto text-red-700">
                  {result.errors.map((err, idx) => (
                    <li key={`${err.row}-${idx}`}>
                      Row {err.row}
                      {err.sku ? ` (${err.sku})` : ""}: {err.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DCE8F0] px-4 py-2 font-semibold text-[#173B56]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#159ED1] px-4 py-2 font-semibold text-white hover:bg-[#1189B6] disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{submitting ? "Importing..." : "Import CSV"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
