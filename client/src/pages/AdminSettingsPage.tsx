import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Save, Settings } from "lucide-react";
import { extractApiErrorMessage } from "../services/api";
import { fetchAdminSettings, updateAdminSettings } from "../services/orders";

export function AdminSettingsPage() {
  const [codEnabled, setCodEnabled] = useState(true);
  const [storePickupEnabled, setStorePickupEnabled] = useState(true);
  const [deliveryFee, setDeliveryFee] = useState("40");
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState("500");
  const [minOrderValue, setMinOrderValue] = useState("0");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchAdminSettings()
      .then((s) => {
        setCodEnabled(s.codEnabled);
        setStorePickupEnabled(s.storePickupEnabled);
        setDeliveryFee(String(s.deliveryFee));
        setFreeDeliveryThreshold(String(s.freeDeliveryThreshold));
        setMinOrderValue(String(s.minOrderValue));
      })
      .catch((err) => setError(extractApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setFeedback(null);

    const fee = Number(deliveryFee);
    const threshold = Number(freeDeliveryThreshold);
    const minVal = Number(minOrderValue);

    if (
      Number.isNaN(fee) ||
      fee < 0 ||
      Number.isNaN(threshold) ||
      threshold < 0 ||
      Number.isNaN(minVal) ||
      minVal < 0
    ) {
      setError("Fees and thresholds must be non-negative numbers.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAdminSettings({
        codEnabled,
        storePickupEnabled,
        deliveryFee: fee,
        freeDeliveryThreshold: threshold,
        minOrderValue: minVal,
      });
      setDeliveryFee(String(updated.deliveryFee));
      setFreeDeliveryThreshold(String(updated.freeDeliveryThreshold));
      setMinOrderValue(String(updated.minOrderValue));
      setFeedback("Store settings updated successfully.");
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
        Loading store settings...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#173B56]">
          <Settings className="h-6 w-6 text-[#159ED1]" />
          <span>Store Settings</span>
        </h1>
        <p className="mt-1 text-xs text-[#5E7688]">
          Configure checkout payment methods, delivery fee, and minimum order rules.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-5 text-xs"
      >
        <div className="space-y-3">
          <label className="flex items-center justify-between rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4">
            <div>
              <p className="font-bold text-[#173B56]">Cash on Delivery (COD)</p>
              <p className="text-[#5E7688]">Allow customers to order with home delivery COD.</p>
            </div>
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
              className="h-4 w-4"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4">
            <div>
              <p className="font-bold text-[#173B56]">Store Pickup</p>
              <p className="text-[#5E7688]">Allow customers to reserve medicines for counter pickup.</p>
            </div>
            <input
              type="checkbox"
              checked={storePickupEnabled}
              onChange={(e) => setStorePickupEnabled(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Delivery Fee (₹)
            </label>
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Free Delivery Threshold (₹)
            </label>
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={freeDeliveryThreshold}
              onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
              className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Minimum Order Value (₹)
            </label>
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={minOrderValue}
              onChange={(e) => setMinOrderValue(e.target.value)}
              className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#159ED1] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </button>
      </form>
    </div>
  );
}
