"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  FileText,
  Info,
  PackagePlus,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type {
  OrderRecord,
  PrescriptionRecord,
  ProductRecord,
} from "@/lib/types";

export function PrescriptionsAdminClient({
  initialPrescriptions,
  orders,
  products,
}: {
  initialPrescriptions: PrescriptionRecord[];
  orders: OrderRecord[];
  products: ProductRecord[];
}) {
  const [prescriptions, setPrescriptions] = useState(initialPrescriptions);
  const [previewRx, setPreviewRx] = useState<PrescriptionRecord | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [orderLinkById, setOrderLinkById] = useState<Record<string, string>>(
    {}
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  // Pack-to-Order builder state
  const [packingRxId, setPackingRxId] = useState<string | null>(null);
  const [packItems, setPackItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);
  const [selectedProdId, setSelectedProdId] = useState(
    products.find((p) => p.isActive && p.stock > 0)?.id || ""
  );
  const [selectedQty, setSelectedQty] = useState("1");
  const [packPayment, setPackPayment] = useState<"COD" | "STORE_PICKUP">("COD");
  const [packNote, setPackNote] = useState("");
  const [packingSubmitting, setPackingSubmitting] = useState(false);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );
  const availableProducts = useMemo(
    () => products.filter((p) => p.isActive && p.stock > 0),
    [products]
  );

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((v) => (v === msg ? null : v)), 3500);
  };

  const refreshList = async () => {
    const res = await fetch("/api/prescriptions");
    if (res.ok) {
      const data = await res.json();
      setPrescriptions(data.prescriptions);
    }
  };

  const handleReview = async (
    rx: PrescriptionRecord,
    status:
      | "APPROVED"
      | "REJECTED"
      | "ADDITIONAL_INFO_REQUIRED"
      | "PENDING_VERIFICATION"
  ) => {
    const note = notesById[rx.id] ?? rx.reviewerNotes ?? "";
    if (status === "REJECTED" && !note.trim()) {
      notify("Please enter a rejection reason before rejecting.");
      return;
    }

    const res = await fetch(`/api/prescriptions/${rx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        reviewerNotes: note.trim() || null,
        orderId: orderLinkById[rx.id] || rx.orderId || null,
      }),
    });

    if (res.ok) {
      notify(`Prescription updated to ${status.replace(/_/g, " ")}.`);
      await refreshList();
    } else {
      const data = await res.json();
      notify(data.error || "Update failed.");
    }
  };

  const handleAssociateOrder = async (rxId: string) => {
    const orderId = orderLinkById[rxId];
    if (!orderId) return;
    const res = await fetch(`/api/prescriptions/${rxId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
    if (res.ok) {
      notify("Prescription associated with order.");
      await refreshList();
    }
  };

  const openPackBuilder = (rx: PrescriptionRecord) => {
    setPackingRxId(rx.id);
    setPackItems([]);
    setPackPayment(rx.fulfillmentType === "STORE_PICKUP" ? "STORE_PICKUP" : "COD");
    setPackNote("");
  };

  const addPackItem = () => {
    if (!selectedProdId) return;
    const qty = Math.max(1, Number(selectedQty || 1));
    setPackItems((prev) => {
      const existing = prev.find((i) => i.productId === selectedProdId);
      if (existing) {
        return prev.map((i) =>
          i.productId === selectedProdId
            ? { ...i, quantity: i.quantity + qty }
            : i
        );
      }
      return [...prev, { productId: selectedProdId, quantity: qty }];
    });
  };

  const handleCreatePackedOrder = async (rxId: string) => {
    if (packItems.length === 0) {
      notify("Add at least one medicine to pack.");
      return;
    }
    setPackingSubmitting(true);
    try {
      const res = await fetch(`/api/admin/prescriptions/${rxId}/pack-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: packPayment,
          items: packItems,
          note: packNote || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to pack order.");
        return;
      }
      notify(`Created & packed Order #${data.order.orderNumber}!`);
      setPackingRxId(null);
      setPackItems([]);
      await refreshList();
    } finally {
      setPackingSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="rounded-lg border border-[#36B879]/40 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#258958]">
          {feedback}
        </div>
      )}

      {/* Secure Inline Viewer Modal */}
      {previewRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173B56]/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#173B56]">
                  Prescription: {previewRx.patientName} ({previewRx.fileName})
                </h3>
                <p className="text-[11px] text-[#647B8C]">
                  Served via authenticated private endpoint
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRx(null)}
                className="rounded border border-[#DCE8F0] px-3 py-1 text-xs font-semibold text-[#173B56]"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4 text-center">
              {previewRx.mimeType === "application/pdf" ? (
                <iframe
                  src={previewRx.fileUrl}
                  title={previewRx.fileName}
                  className="h-[65vh] w-full rounded border border-[#E2E8F0]"
                />
              ) : (
                <img
                  src={previewRx.fileUrl}
                  alt={previewRx.fileName}
                  className="mx-auto max-h-[65vh] rounded border border-[#E2E8F0] object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {prescriptions.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#647B8C]">
          No prescriptions have been uploaded yet.
        </div>
      ) : (
        <div className="space-y-4">
          {prescriptions.map((rx) => {
            const packSubtotal = packItems.reduce((s, it) => {
              const p = productMap.get(it.productId);
              return s + (p ? p.price * it.quantity : 0);
            }, 0);

            return (
              <div
                key={rx.id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-bold text-[#173B56]">
                        {rx.patientName}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          rx.status === "APPROVED"
                            ? "bg-[#EBF7F0] text-[#258958]"
                            : rx.status === "REJECTED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {rx.status.replace(/_/g, " ")}
                      </span>
                      <span className="rounded bg-[#EDF6FB] px-2 py-0.5 text-[10px] font-bold text-[#159ED1]">
                        {rx.fulfillmentType === "STORE_PICKUP"
                          ? "STORE PICKUP"
                          : "HOME DELIVERY"}
                      </span>
                    </div>
                    <p className="text-[#4F6779]">
                      Phone: {rx.phone}
                      {rx.email ? ` • ${rx.email}` : ""} • Uploaded{" "}
                      {formatDateIndia(rx.createdAt)} • File: {rx.fileName}
                    </p>
                    {rx.deliveryAddress && (
                      <p className="text-[#263746]">
                        <strong>Delivery Address:</strong> {rx.deliveryAddress}
                        {rx.city ? `, ${rx.city}` : ""}
                        {rx.state ? `, ${rx.state}` : ""}
                        {rx.pincode ? ` - ${rx.pincode}` : ""}
                      </p>
                    )}
                    {rx.customerNotes && (
                      <p className="rounded bg-[#F8FAFC] px-2.5 py-1.5 text-[#173B56]">
                        <strong>Customer Instructions:</strong>{" "}
                        {rx.customerNotes}
                      </p>
                    )}
                    {rx.orderId && (
                      <p>
                        Linked Order:{" "}
                        <Link
                          href={`/admin/orders/${rx.orderId}`}
                          className="font-bold text-[#159ED1] hover:underline"
                        >
                          #{rx.orderNumber || rx.orderId}
                        </Link>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewRx(rx)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#159ED1] bg-[#EDF6FB] px-3 py-1.5 text-xs font-semibold text-[#173B56]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#159ED1]" />
                      <span>View Receipt Photo</span>
                    </button>
                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-[#DCE8F0] px-3 py-1.5 text-xs font-semibold text-[#173B56]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Open Tab</span>
                    </a>
                    {!rx.orderId && (
                      <button
                        type="button"
                        onClick={() =>
                          packingRxId === rx.id
                            ? setPackingRxId(null)
                            : openPackBuilder(rx)
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#173B56] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#159ED1]"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        <span>Pack Medicines into Order</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Owner Pack-to-Order Builder */}
                {packingRxId === rx.id && !rx.orderId && (
                  <div className="rounded-lg border border-[#159ED1] bg-[#EDF6FB] p-4 space-y-3 text-xs">
                    <h4 className="font-heading text-sm font-bold text-[#173B56]">
                      Pack Medicines from Doctor&apos;s Receipt
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedProdId}
                        onChange={(e) => setSelectedProdId(e.target.value)}
                        className="flex-1 min-w-[220px] rounded border border-[#DCE8F0] bg-white px-3 py-2"
                      >
                        {availableProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatINR(p.price)} • Stock: {p.stock})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={selectedQty}
                        onChange={(e) => setSelectedQty(e.target.value)}
                        className="w-20 rounded border border-[#DCE8F0] bg-white px-2.5 py-2"
                      />
                      <button
                        type="button"
                        onClick={addPackItem}
                        className="inline-flex items-center gap-1 rounded bg-[#159ED1] px-3 py-2 font-semibold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Medicine</span>
                      </button>
                    </div>

                    {packItems.length > 0 && (
                      <div className="rounded border border-[#DCE8F0] bg-white p-3 space-y-1.5">
                        {packItems.map((it) => {
                          const p = productMap.get(it.productId);
                          if (!p) return null;
                          return (
                            <div
                              key={it.productId}
                              className="flex items-center justify-between"
                            >
                              <span>
                                {p.name} × {it.quantity}
                              </span>
                              <div className="flex items-center gap-3">
                                <span className="font-bold">
                                  {formatINR(p.price * it.quantity)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPackItems((prev) =>
                                      prev.filter(
                                        (x) => x.productId !== it.productId
                                      )
                                    )
                                  }
                                  className="text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        <div className="border-t border-[#EDF2F7] pt-1.5 flex justify-between font-bold text-[#173B56]">
                          <span>Items Subtotal</span>
                          <span>{formatINR(packSubtotal)}</span>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select
                        value={packPayment}
                        onChange={(e) =>
                          setPackPayment(
                            e.target.value as "COD" | "STORE_PICKUP"
                          )
                        }
                        className="rounded border border-[#DCE8F0] bg-white px-3 py-2"
                      >
                        <option value="COD">Cash on Delivery (COD)</option>
                        <option value="STORE_PICKUP">
                          Store Counter Pickup
                        </option>
                      </select>
                      <input
                        value={packNote}
                        onChange={(e) => setPackNote(e.target.value)}
                        placeholder="Pharmacist packing note (optional)"
                        className="rounded border border-[#DCE8F0] bg-white px-3 py-2 sm:col-span-2"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={packingSubmitting}
                        onClick={() => handleCreatePackedOrder(rx.id)}
                        className="rounded bg-[#36B879] px-4 py-2 font-semibold text-white disabled:opacity-50"
                      >
                        {packingSubmitting
                          ? "Creating Order..."
                          : "Approve Rx & Create Packed Order"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPackingRxId(null)}
                        className="rounded border border-[#DCE8F0] bg-white px-4 py-2 font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Associate Order + Review Notes + Action Buttons */}
                <div className="grid grid-cols-1 gap-3 border-t border-[#EDF2F7] pt-3 lg:grid-cols-12 text-xs">
                  <div className="flex items-center gap-2 lg:col-span-4">
                    <select
                      aria-label="Associate with order"
                      value={orderLinkById[rx.id] ?? rx.orderId ?? ""}
                      onChange={(e) =>
                        setOrderLinkById({
                          ...orderLinkById,
                          [rx.id]: e.target.value,
                        })
                      }
                      className="flex-1 rounded border border-[#DCE8F0] px-2.5 py-2"
                    >
                      <option value="">Associate with Order...</option>
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>
                          #{o.orderNumber} — {o.customerName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAssociateOrder(rx.id)}
                      className="rounded border border-[#DCE8F0] px-2.5 py-2 font-semibold text-[#173B56]"
                    >
                      Link
                    </button>
                  </div>

                  <input
                    placeholder="Reviewer notes / rejection reason..."
                    value={notesById[rx.id] ?? rx.reviewerNotes ?? ""}
                    onChange={(e) =>
                      setNotesById({ ...notesById, [rx.id]: e.target.value })
                    }
                    className="rounded border border-[#DCE8F0] px-3 py-2 lg:col-span-4"
                  />

                  <div className="flex flex-wrap items-center justify-end gap-1.5 lg:col-span-4">
                    <button
                      type="button"
                      onClick={() => handleReview(rx, "APPROVED")}
                      className="inline-flex items-center gap-1 rounded bg-[#36B879] px-3 py-2 font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleReview(rx, "ADDITIONAL_INFO_REQUIRED")
                      }
                      className="inline-flex items-center gap-1 rounded bg-amber-500 px-3 py-2 font-semibold text-white"
                    >
                      <Info className="h-3.5 w-3.5" />
                      <span>Need Info</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(rx, "REJECTED")}
                      className="inline-flex items-center gap-1 rounded bg-red-600 px-3 py-2 font-semibold text-white"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                {/* Verification History */}
                {rx.history && rx.history.length > 0 && (
                  <div className="rounded-lg bg-[#F8FAFC] p-3 text-[11px] text-[#4F6779]">
                    <p className="mb-1 font-bold text-[#173B56]">
                      Verification History:
                    </p>
                    <ul className="space-y-1">
                      {rx.history.map((h) => (
                        <li key={h.id}>
                          {new Date(h.createdAt).toLocaleString("en-IN")} —{" "}
                          <strong>{h.toStatus.replace(/_/g, " ")}</strong> by{" "}
                          {h.reviewedByName}
                          {h.note ? ` (${h.note})` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
