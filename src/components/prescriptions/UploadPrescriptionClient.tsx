"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/format";
import type { StoreSettingsRecord, UserRecord } from "@/lib/types";

export function UploadPrescriptionClient({
  settings,
  user,
}: {
  settings: StoreSettingsRecord;
  user: UserRecord | null;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [patientName, setPatientName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [fulfillmentType, setFulfillmentType] = useState<
    "DELIVERY" | "STORE_PICKUP"
  >("DELIVERY");
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || "");
  const [city, setCity] = useState(user?.city || "");
  const [state, setState] = useState(user?.state || "");
  const [pincode, setPincode] = useState(user?.pincode || "");
  const [customerNotes, setCustomerNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRx, setSubmittedRx] = useState<{
    id: string;
    fileName: string;
    patientName: string;
    fulfillmentType: string;
  } | null>(null);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    setFile(picked);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (picked && picked.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(picked));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError("Please upload a clear photo or PDF of your doctor's prescription.");
      return;
    }
    if (fulfillmentType === "DELIVERY" && deliveryAddress.trim().length < 5) {
      setError("Please enter your delivery address.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("patientName", patientName.trim());
      fd.append("phone", phone.trim());
      if (email.trim()) fd.append("email", email.trim());
      fd.append("fulfillmentType", fulfillmentType);
      if (fulfillmentType === "DELIVERY") {
        fd.append("deliveryAddress", deliveryAddress.trim());
        fd.append("city", city.trim());
        fd.append("state", state.trim());
        fd.append("pincode", pincode.trim());
      }
      if (customerNotes.trim()) {
        fd.append("customerNotes", customerNotes.trim());
      }

      const res = await fetch("/api/prescriptions", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to upload prescription.");
        return;
      }

      setSubmittedRx({
        id: data.prescription.id,
        fileName: data.prescription.fileName,
        patientName: data.prescription.patientName,
        fulfillmentType: data.prescription.fulfillmentType,
      });
    } catch {
      setError("Network error while uploading prescription.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    submittedRx
      ? `Hello ${settings.storeName}, I just uploaded my doctor's prescription (Ref: ${submittedRx.id}) for ${submittedRx.patientName}.`
      : `Hello ${settings.storeName}, I would like to share a doctor's prescription for medicine packing.`
  );

  if (submittedRx) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-[#DCE8F0] bg-white p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EBF7F0] text-[#36B879]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <span className="inline-block rounded-full bg-[#EDF6FB] px-3 py-1 text-xs font-bold text-[#159ED1]">
            Reference ID: {submittedRx.id.toUpperCase()}
          </span>
          <h1 className="font-heading text-2xl font-bold text-[#173B56]">
            Doctor&apos;s Prescription Received
          </h1>
          <p className="text-sm leading-relaxed text-[#4F6779]">
            Thank you, <strong>{submittedRx.patientName}</strong>. Your
            prescription photo (<strong>{submittedRx.fileName}</strong>) has
            been securely sent to {settings.storeName} for{" "}
            <strong>
              {submittedRx.fulfillmentType === "STORE_PICKUP"
                ? "Store Pickup Packing"
                : "Home Delivery"}
            </strong>
            . Our pharmacist will review it and pack your medicines accordingly.
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-[#36B879] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2CA168]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Message on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => {
                setSubmittedRx(null);
                setFile(null);
                setPreviewUrl(null);
                setCustomerNotes("");
              }}
              className="rounded-md border border-[#173B56] px-5 py-2.5 text-sm font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
            >
              Upload Another Receipt
            </button>
            <Link
              href="/shop"
              className="rounded-md bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6]"
            >
              Browse Shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 border-b border-[#E5EEF4] pb-5">
        <span className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
          Direct Pharmacy Packing Service
        </span>
        <h1 className="mt-1 font-heading text-2xl font-extrabold text-[#173B56] sm:text-3xl">
          Upload Doctor&apos;s Prescription / Receipt
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4F6779]">
          Upload a clear photo or scan of your doctor&apos;s prescription or
          medicine list. The owner at {settings.storeName} will review it and
          pack your medicines for home delivery or quick store counter pickup.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Upload Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-[#DCE8F0] bg-white p-6 space-y-5"
        >
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-[#173B56]">
              1. Photo or PDF of Doctor&apos;s Prescription *
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#159ED1]/50 bg-[#F4F8FA] p-6 text-center transition-colors hover:border-[#159ED1] hover:bg-[#EDF6FB]">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Prescription preview"
                  className="mb-3 max-h-56 rounded-lg border border-[#DCE8F0] object-contain"
                />
              ) : (
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#159ED1] shadow-xs">
                  <Camera className="h-6 w-6" />
                </div>
              )}
              <span className="text-sm font-semibold text-[#173B56]">
                {file
                  ? `Selected: ${file.name}`
                  : "Tap to take a photo or choose prescription image / PDF"}
              </span>
              <span className="mt-1 text-xs text-[#647B8C]">
                Accepted: JPG, PNG, WEBP, PDF (max 8 MB) — stored privately
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFilePick}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-[#173B56]">
              2. Patient &amp; Contact Details
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Patient / Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-[#173B56]">
              3. How would you like to receive the medicines?
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-xs ${
                  fulfillmentType === "DELIVERY"
                    ? "border-[#159ED1] bg-[#EDF6FB]"
                    : "border-[#DCE8F0]"
                }`}
              >
                <input
                  type="radio"
                  name="fulfillmentType"
                  checked={fulfillmentType === "DELIVERY"}
                  onChange={() => setFulfillmentType("DELIVERY")}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold text-[#173B56]">Home Delivery</p>
                  <p className="text-[#5E7688]">
                    Pack and deliver to my address
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-xs ${
                  fulfillmentType === "STORE_PICKUP"
                    ? "border-[#159ED1] bg-[#EDF6FB]"
                    : "border-[#DCE8F0]"
                }`}
              >
                <input
                  type="radio"
                  name="fulfillmentType"
                  checked={fulfillmentType === "STORE_PICKUP"}
                  onChange={() => setFulfillmentType("STORE_PICKUP")}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold text-[#173B56]">
                    Store Counter Pickup
                  </p>
                  <p className="text-[#5E7688]">
                    Pack medicines ready for pickup
                  </p>
                </div>
              </label>
            </div>

            {fulfillmentType === "DELIVERY" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                    Delivery Address *
                  </label>
                  <input
                    type="text"
                    required={fulfillmentType === "DELIVERY"}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House/Flat No., Street, Landmark"
                    className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="State"
                  className="rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="PIN Code"
                  className="rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#173B56]">
              Packing Notes / Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="e.g. Pack all items for 10 days, or call me with the bill amount before packing."
              className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#159ED1] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
          >
            <FileUp className="h-4.5 w-4.5" />
            <span>
              {submitting
                ? "Uploading Prescription..."
                : "Submit Prescription for Packing"}
            </span>
          </button>
        </form>

        {/* Right Info Panel */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-6 space-y-4">
            <h2 className="font-heading text-lg font-bold text-[#173B56]">
              How It Works
            </h2>
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#159ED1] border border-[#DCE8F0]">
                  <Camera className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-[#173B56]">
                    1. Upload Doctor&apos;s Receipt Photo
                  </p>
                  <p className="text-xs text-[#4F6779]">
                    Ensure the doctor&apos;s name, date, and medicine names are
                    clearly visible.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#159ED1] border border-[#DCE8F0]">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-[#173B56]">
                    2. Pharmacist Review &amp; Verification
                  </p>
                  <p className="text-xs text-[#4F6779]">
                    Our pharmacy team verifies your prescription privately and
                    checks stock availability.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#36B879] border border-[#DCE8F0]">
                  <PackageCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-[#173B56]">
                    3. Packed &amp; Ready for You
                  </p>
                  <p className="text-xs text-[#4F6779]">
                    Medicines are packed accurately for home delivery or quick
                    counter collection.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#DCE8F0] bg-white p-3.5 text-xs text-[#4F6779] flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#36B879]" />
              <span>
                Your prescription image is stored privately and only accessible
                to authorized store personnel at {settings.storeName}.
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE8F0] bg-white p-5 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#173B56]">
              Prefer sending on WhatsApp?
            </h3>
            <p className="text-xs text-[#4F6779]">
              You can also reach {settings.storeName} directly at{" "}
              {settings.phone} for assistance.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#36B879] py-2.5 text-xs font-semibold text-white hover:bg-[#2CA168]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
