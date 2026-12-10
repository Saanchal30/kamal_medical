"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Lock,
  ShoppingBag,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { formatINR } from "@/lib/format";
import type {
  PaymentMethod,
  StoreSettingsRecord,
  UserRecord,
} from "@/lib/types";

export function CheckoutClient({
  settings,
  user,
}: {
  settings: StoreSettingsRecord;
  user: UserRecord | null;
}) {
  const router = useRouter();
  const { cart, cartSubtotal, cartRequiresPrescription, clearCart } =
    useStore();

  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
  const [address, setAddress] = useState(user?.address || "");
  const [city, setCity] = useState(user?.city || "");
  const [state, setState] = useState(user?.state || "");
  const [pincode, setPincode] = useState(user?.pincode || "");
  const [notes, setNotes] = useState("");

  const defaultPayment: PaymentMethod = settings.codEnabled
    ? "COD"
    : settings.storePickupEnabled
      ? "STORE_PICKUP"
      : "ONLINE_GATEWAY";
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(defaultPayment);

  // Prescription upload state
  const [rxId, setRxId] = useState<string | null>(null);
  const [rxFileName, setRxFileName] = useState<string | null>(null);
  const [rxUploading, setRxUploading] = useState(false);
  const [rxAck, setRxAck] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("kamal_pending_rx");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.id) {
          setRxId(parsed.id);
          setRxFileName(parsed.fileName || "Uploaded prescription");
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const deliveryFee =
    paymentMethod === "STORE_PICKUP"
      ? 0
      : settings.freeDeliveryThreshold > 0 &&
          cartSubtotal >= settings.freeDeliveryThreshold
        ? 0
        : settings.deliveryFee;

  const totalAmount = cartSubtotal + deliveryFee;

  const handleRxFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setRxUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("patientName", customerName.trim() || "Customer");
      formData.append("phone", customerPhone.trim() || "0000000000");

      const res = await fetch("/api/prescriptions", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to upload prescription.");
      } else {
        setRxId(data.prescription.id);
        setRxFileName(data.prescription.fileName);
        sessionStorage.setItem(
          "kamal_pending_rx",
          JSON.stringify({
            id: data.prescription.id,
            fileName: data.prescription.fileName,
          })
        );
      }
    } catch {
      setError("Failed to upload prescription file.");
    } finally {
      setRxUploading(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (cart.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (cartRequiresPrescription) {
      if (!rxId) {
        setError(
          "Please upload a valid doctor's prescription before placing this order."
        );
        return;
      }
      if (!rxAck) {
        setError(
          "Please acknowledge that prescription medicines require pharmacist verification before fulfillment."
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          address,
          city,
          state,
          pincode,
          paymentMethod,
          prescriptionId: rxId,
          prescriptionAcknowledged: rxAck,
          notes,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to place order.");
        return;
      }

      sessionStorage.removeItem("kamal_pending_rx");
      clearCart();
      router.push(`/order-confirmation/${data.order.orderNumber}`);
    } catch {
      setError("Network error while placing your order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
        <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-[#A8C2D4]" />
        <h1 className="font-heading text-2xl font-bold text-[#173B56]">
          No items in your cart
        </h1>
        <p className="mt-1 text-sm text-[#5E7688]">
          Add medicines or healthcare essentials to proceed with checkout.
        </p>
        <Link
          href="/shop"
          className="mt-5 inline-block rounded-md bg-[#159ED1] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Go to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-heading text-2xl font-bold text-[#173B56]">
        Checkout
      </h1>

      <form
        onSubmit={handleSubmitOrder}
        className="grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        <div className="lg:col-span-7 space-y-6">
          {/* Customer & Delivery Address */}
          <section className="rounded-xl border border-[#E5EEF4] bg-white p-6 space-y-4">
            <h2 className="font-heading text-lg font-bold text-[#173B56]">
              Customer &amp; Delivery Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter customer full name"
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
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Delivery Address *
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/Flat No., Street, Landmark"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  State *
                </label>
                <input
                  type="text"
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  PIN Code *
                </label>
                <input
                  type="text"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Order Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery timing or notes"
                  className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Prescription Upload Section (Mandatory when Rx items present) */}
          {cartRequiresPrescription && (
            <section className="rounded-xl border border-amber-300 bg-amber-50 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div>
                  <h2 className="font-heading text-base font-bold text-amber-950">
                    Prescription Upload Required (Rx Verification)
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900">
                    One or more items in your order require a valid medical
                    prescription. Your order will remain pending verification
                    until reviewed by {settings.storeName}.
                  </p>
                </div>
              </div>

              {rxId ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#36B879]/40 bg-white p-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#238858]">
                    <CheckCircle2 className="h-4.5 w-4.5" />
                    <span>Attached: {rxFileName}</span>
                  </div>
                  <label className="cursor-pointer text-xs font-semibold text-[#159ED1] hover:underline">
                    Replace file
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleRxFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-amber-400 bg-white p-5 text-center hover:bg-amber-50/50">
                  <FileUp className="mb-2 h-6 w-6 text-[#159ED1]" />
                  <span className="text-sm font-semibold text-[#173B56]">
                    {rxUploading
                      ? "Uploading prescription..."
                      : "Click to upload prescription (JPG, PNG, WEBP, PDF)"}
                  </span>
                  <span className="mt-0.5 text-xs text-[#647B8C]">
                    Maximum file size: 8 MB
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleRxFileChange}
                    className="hidden"
                  />
                </label>
              )}

              <label className="flex items-start gap-2.5 text-xs text-amber-950">
                <input
                  type="checkbox"
                  checked={rxAck}
                  onChange={(e) => setRxAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-400 text-[#159ED1]"
                />
                <span>
                  I confirm this is a valid doctor&apos;s prescription and
                  understand that the order will only be accepted and fulfilled
                  after pharmacist verification.
                </span>
              </label>
            </section>
          )}

          {/* Payment Method Selection (Configurable via Store Settings) */}
          <section className="rounded-xl border border-[#E5EEF4] bg-white p-6 space-y-3">
            <h2 className="font-heading text-lg font-bold text-[#173B56]">
              Payment &amp; Fulfillment Method
            </h2>

            <div className="space-y-2.5">
              {settings.codEnabled && (
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCE8F0] p-3.5 hover:border-[#159ED1]">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "COD"}
                    onChange={() => setPaymentMethod("COD")}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#173B56]">
                      Cash on Delivery (COD)
                    </p>
                    <p className="text-xs text-[#5E7688]">
                      Pay in cash or UPI upon delivery after verification.
                    </p>
                  </div>
                </label>
              )}

              {settings.storePickupEnabled && (
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCE8F0] p-3.5 hover:border-[#159ED1]">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "STORE_PICKUP"}
                    onChange={() => setPaymentMethod("STORE_PICKUP")}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#173B56]">
                      Store Pickup — Pay at Counter
                    </p>
                    <p className="text-xs text-[#5E7688]">
                      Collect directly from {settings.storeName} ({settings.addressLine}).
                    </p>
                  </div>
                </label>
              )}

              {settings.onlinePaymentEnabled && (
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCE8F0] p-3.5 hover:border-[#159ED1]">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "ONLINE_GATEWAY"}
                    onChange={() => setPaymentMethod("ONLINE_GATEWAY")}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#173B56]">
                      {settings.onlinePaymentLabel}
                    </p>
                  </div>
                </label>
              )}
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-6 space-y-4">
            <h2 className="font-heading text-lg font-bold text-[#173B56]">
              Order Summary
            </h2>

            <ul className="divide-y divide-[#DCE8F0]">
              {cart.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#173B56]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#5E7688]">
                      Qty: {item.quantity} × {formatINR(item.price)}
                      {item.requiresPrescription ? " • Rx" : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-[#173B56]">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-[#DCE8F0] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#4F6779]">Subtotal</span>
                <span className="font-semibold text-[#173B56]">
                  {formatINR(cartSubtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4F6779]">Delivery Fee</span>
                <span className="font-semibold text-[#173B56]">
                  {deliveryFee === 0 ? "Free" : formatINR(deliveryFee)}
                </span>
              </div>
            </div>

            <div className="flex justify-between border-t border-[#DCE8F0] pt-4">
              <span className="font-heading text-base font-bold text-[#173B56]">
                Total Amount
              </span>
              <span className="font-heading text-xl font-extrabold text-[#173B56]">
                {formatINR(totalAmount)}
              </span>
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || rxUploading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#159ED1] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6] disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>
                {submitting
                  ? "Placing Order..."
                  : cartRequiresPrescription
                    ? "Submit Order for Rx Verification"
                    : "Place Order"}
              </span>
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
