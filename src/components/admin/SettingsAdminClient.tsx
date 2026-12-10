"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { StoreSettingsRecord } from "@/lib/types";

export function SettingsAdminClient({
  initialSettings,
}: {
  initialSettings: StoreSettingsRecord;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "logo");
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) {
      setSettings((s) => ({ ...s, logoUrl: data.url }));
      setFeedback("Logo uploaded. Click Save Settings to apply.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(data.settings);
        setFeedback("Store settings saved.");
        router.refresh();
      } else {
        setFeedback(data.error || "Failed to update settings.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {feedback && (
        <div className="rounded-lg border border-[#36B879]/40 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#258958]">
          {feedback}
        </div>
      )}

      {/* Store Identity & Contact */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Store Identity, Address &amp; Contact
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Store Name
            </label>
            <input
              required
              value={settings.storeName}
              onChange={(e) =>
                setSettings({ ...settings, storeName: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Store Logo
            </label>
            <div className="flex items-center gap-2">
              <input
                value={settings.logoUrl}
                onChange={(e) =>
                  setSettings({ ...settings, logoUrl: e.target.value })
                }
                className="flex-1 rounded border border-[#DCE8F0] px-3 py-2"
              />
              <label className="cursor-pointer rounded border border-[#159ED1] px-3 py-2 font-semibold text-[#159ED1]">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Street Address
            </label>
            <input
              value={settings.addressLine}
              onChange={(e) =>
                setSettings({ ...settings, addressLine: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              City, State &amp; PIN Code
            </label>
            <input
              value={settings.cityStatePin}
              onChange={(e) =>
                setSettings({ ...settings, cityStatePin: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Phone Number
            </label>
            <input
              value={settings.phone}
              onChange={(e) =>
                setSettings({ ...settings, phone: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              WhatsApp Number (Country code + digits)
            </label>
            <input
              value={settings.whatsappNumber}
              onChange={(e) =>
                setSettings({ ...settings, whatsappNumber: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Email Address
            </label>
            <input
              type="email"
              value={settings.email}
              onChange={(e) =>
                setSettings({ ...settings, email: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Business Hours
            </label>
            <input
              value={settings.businessHours}
              onChange={(e) =>
                setSettings({ ...settings, businessHours: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              GSTIN (Optional)
            </label>
            <input
              value={settings.gstin}
              onChange={(e) =>
                setSettings({ ...settings, gstin: e.target.value })
              }
              placeholder="e.g. 08ABCDE1234F1Z5"
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Google Maps Embed URL
            </label>
            <input
              value={settings.mapEmbedUrl}
              onChange={(e) =>
                setSettings({ ...settings, mapEmbedUrl: e.target.value })
              }
              placeholder="https://www.google.com/maps/embed?..."
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
        </div>
      </div>

      {/* Delivery, Minimum Order & Payment Options */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Delivery &amp; Payment Configuration
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Delivery Charge (₹)
            </label>
            <input
              type="number"
              min={0}
              value={settings.deliveryFee}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  deliveryFee: Number(e.target.value || 0),
                })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Free Delivery Threshold (₹, 0 = always charge/free)
            </label>
            <input
              type="number"
              min={0}
              value={settings.freeDeliveryThreshold}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  freeDeliveryThreshold: Number(e.target.value || 0),
                })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Minimum Order Value (₹)
            </label>
            <input
              type="number"
              min={0}
              value={settings.minOrderValue}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  minOrderValue: Number(e.target.value || 0),
                })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-xs font-medium text-[#173B56]">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.codEnabled}
              onChange={(e) =>
                setSettings({ ...settings, codEnabled: e.target.checked })
              }
            />
            <span>Cash on Delivery (COD)</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.storePickupEnabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  storePickupEnabled: e.target.checked,
                })
              }
            />
            <span>Store Pickup</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.onlinePaymentEnabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  onlinePaymentEnabled: e.target.checked,
                })
              }
            />
            <span>Online Payment Gateway</span>
          </label>
        </div>
      </div>

      {/* Social Links */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Social Media Links
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
          {(["facebook", "instagram", "twitter", "youtube"] as const).map(
            (key) => (
              <input
                key={key}
                placeholder={`${key.charAt(0).toUpperCase() + key.slice(1)} URL`}
                value={settings.socialLinks[key] || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    socialLinks: {
                      ...settings.socialLinks,
                      [key]: e.target.value,
                    },
                  })
                }
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
            )
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-[#159ED1] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save Store Settings"}
      </button>
    </form>
  );
}
