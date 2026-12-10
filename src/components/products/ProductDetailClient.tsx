"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { formatINR, getDiscountPercent } from "@/lib/format";
import type { ProductRecord } from "@/lib/types";

export function ProductDetailClient({ product }: { product: ProductRecord }) {
  const router = useRouter();
  const { addToCart, toggleWishlist, isWishlisted, openCartDrawer } =
    useStore();
  const [selectedImage, setSelectedImage] = useState(product.imageUrl);
  const [quantity, setQuantity] = useState(1);

  // Rx upload state directly from Product page (stored in sessionStorage for checkout convenience)
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [rxName, setRxName] = useState("");
  const [rxPhone, setRxPhone] = useState("");
  const [rxUploading, setRxUploading] = useState(false);
  const [rxUploadedId, setRxUploadedId] = useState<string | null>(null);
  const [rxUploadedFileName, setRxUploadedFileName] = useState<string | null>(
    null
  );
  const [rxError, setRxError] = useState<string | null>(null);

  const wishlisted = isWishlisted(product.id);
  const discount = getDiscountPercent(product.mrp, product.price);
  const inStock = product.stock > 0;

  const handleRxUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setRxError(null);
    if (!rxFile) {
      setRxError("Please select a prescription image or PDF file.");
      return;
    }
    if (rxName.trim().length < 2 || rxPhone.trim().length < 8) {
      setRxError("Please enter patient name and valid mobile number.");
      return;
    }

    setRxUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", rxFile);
      formData.append("patientName", rxName.trim());
      formData.append("phone", rxPhone.trim());

      const res = await fetch("/api/prescriptions", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setRxError(data.error || "Failed to upload prescription.");
      } else {
        setRxUploadedId(data.prescription.id);
        setRxUploadedFileName(data.prescription.fileName);
        sessionStorage.setItem(
          "kamal_pending_rx",
          JSON.stringify({
            id: data.prescription.id,
            fileName: data.prescription.fileName,
          })
        );
      }
    } catch {
      setRxError("Network error while uploading prescription.");
    } finally {
      setRxUploading(false);
    }
  };

  const handleAddToCart = () => {
    addToCart(product, quantity);
    openCartDrawer();
  };

  const handleProceedWithRx = () => {
    addToCart(product, quantity);
    router.push("/checkout");
  };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      {/* Left: Image Gallery */}
      <div className="lg:col-span-5 space-y-3">
        <div className="relative aspect-square overflow-hidden rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-8">
          <img
            src={selectedImage}
            alt={product.name}
            className="h-full w-full object-contain"
          />
          {discount > 0 && (
            <span className="absolute left-4 top-4 rounded bg-[#36B879] px-2.5 py-1 text-xs font-bold text-white">
              Save {discount}%
            </span>
          )}
        </div>
        {product.galleryUrls.length > 1 && (
          <div className="flex gap-2.5">
            {product.galleryUrls.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setSelectedImage(url)}
                className={`h-18 w-18 overflow-hidden rounded-lg border bg-[#F4F8FA] p-2 ${
                  selectedImage === url
                    ? "border-[#159ED1]"
                    : "border-[#DCE8F0]"
                }`}
              >
                <img
                  src={url}
                  alt={`${product.name} view ${idx + 1}`}
                  className="h-full w-full object-contain"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Product Info & Actions */}
      <div className="lg:col-span-7 space-y-5">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <Link
              href={`/shop?category=${product.categorySlug || "all"}`}
              className="font-semibold text-[#159ED1] hover:underline"
            >
              {product.categoryName}
            </Link>
            <span className="text-[#9AB0C0]">•</span>
            <span className="font-medium text-[#5E7688]">
              Brand: {product.brand}
            </span>
            <span className="text-[#9AB0C0]">•</span>
            <span className="text-[#738A9B]">SKU: {product.sku}</span>
          </div>

          <h1 className="font-heading text-2xl font-bold text-[#173B56] sm:text-3xl">
            {product.name}
          </h1>

          {product.isSampleData && (
            <p className="mt-1.5 text-xs text-[#647B8C]">
              Sample demonstration product entry — verify final pack &amp; batch
              details with the pharmacy.
            </p>
          )}
        </div>

        {/* Prescription Requirement Warning */}
        {product.requiresPrescription && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div className="space-y-1 text-sm text-amber-950">
                <p className="font-bold">
                  Prescription Required (Rx Medicine)
                </p>
                <p className="text-xs leading-relaxed text-amber-900">
                  This medicine cannot be purchased unrestrictedly. A valid
                  prescription from a registered medical practitioner must be
                  uploaded and verified by our pharmacist before order
                  acceptance or fulfillment.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Pricing & Stock */}
        <div className="rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <span className="font-heading text-3xl font-extrabold text-[#173B56]">
                {formatINR(product.price)}
              </span>
              {discount > 0 && (
                <>
                  <span className="text-base text-[#7D93A4] line-through">
                    MRP {formatINR(product.mrp)}
                  </span>
                  <span className="rounded bg-[#36B879]/15 px-2 py-0.5 text-xs font-bold text-[#258958]">
                    {discount}% OFF
                  </span>
                </>
              )}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                inStock ? "text-[#36B879]" : "text-red-600"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {inStock
                ? `In Stock (${product.stock} available)`
                : "Currently Out of Stock"}
            </span>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#263746]">
          {product.description}
        </p>

        {/* Quantity + Add to Cart + Wishlist */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="inline-flex items-center rounded-md border border-[#DCE8F0] bg-white">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="px-3 py-2.5 text-[#173B56] hover:bg-[#F4F8FA]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-10 text-center text-sm font-bold text-[#173B56]">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() =>
                setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
              }
              aria-label="Increase quantity"
              className="px-3 py-2.5 text-[#173B56] hover:bg-[#F4F8FA]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={handleAddToCart}
            className="inline-flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-md bg-[#159ED1] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingCart className="h-4.5 w-4.5" />
            <span>
              {product.requiresPrescription
                ? "Add to Cart (Rx Verification at Checkout)"
                : "Add to Cart"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label="Toggle wishlist"
            className={`inline-flex items-center gap-1.5 rounded-md border px-4 py-3 text-sm font-semibold transition-colors ${
              wishlisted
                ? "border-[#36B879] bg-[#36B879] text-white"
                : "border-[#DCE8F0] bg-white text-[#173B56] hover:border-[#159ED1]"
            }`}
          >
            <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
            <span>{wishlisted ? "Saved" : "Wishlist"}</span>
          </button>
        </div>

        {/* Direct Prescription Upload Panel for Rx Medicines */}
        {product.requiresPrescription && (
          <div className="rounded-xl border border-[#D4E4EE] bg-[#F4F8FA] p-5">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#173B56]">
              <FileUp className="h-4.5 w-4.5 text-[#159ED1]" />
              <span>Upload Prescription for Pharmacist Review</span>
            </h2>
            <p className="mt-1 text-xs text-[#4F6779]">
              You can upload your prescription here before going to checkout, or
              upload it directly during checkout. Accepted formats: JPG, PNG,
              WEBP, PDF (max 8 MB).
            </p>

            {rxUploadedId ? (
              <div className="mt-4 space-y-3 rounded-lg border border-[#36B879]/40 bg-white p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#238858]">
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  <span>
                    Prescription uploaded ({rxUploadedFileName}) — Pending
                    pharmacist verification
                  </span>
                </p>
                <button
                  type="button"
                  onClick={handleProceedWithRx}
                  className="rounded-md bg-[#173B56] px-5 py-2 text-xs font-semibold text-white hover:bg-[#159ED1]"
                >
                  Proceed to Checkout with Uploaded Rx
                </button>
              </div>
            ) : (
              <form onSubmit={handleRxUpload} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={rxName}
                    onChange={(e) => setRxName(e.target.value)}
                    placeholder="Patient Name"
                    className="rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-sm focus:border-[#159ED1] focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    value={rxPhone}
                    onChange={(e) => setRxPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-sm focus:border-[#159ED1] focus:outline-none"
                  />
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setRxFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-xs text-[#263746]"
                />
                {rxError && (
                  <p className="text-xs font-medium text-red-600">{rxError}</p>
                )}
                <button
                  type="submit"
                  disabled={rxUploading}
                  className="rounded-md bg-[#173B56] px-5 py-2 text-xs font-semibold text-white hover:bg-[#159ED1] disabled:opacity-50"
                >
                  {rxUploading ? "Uploading..." : "Upload Prescription"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Product Information Table */}
        <div className="rounded-xl border border-[#E5EEF4] bg-white">
          <div className="border-b border-[#E5EEF4] px-5 py-3">
            <h2 className="font-heading text-sm font-bold text-[#173B56]">
              Product Information
            </h2>
          </div>
          <dl className="divide-y divide-[#EEF4F8] text-sm">
            <div className="grid grid-cols-3 px-5 py-3">
              <dt className="font-medium text-[#5E7688]">Brand</dt>
              <dd className="col-span-2 font-medium text-[#173B56]">
                {product.brand}
              </dd>
            </div>
            {product.dosageForm && (
              <div className="grid grid-cols-3 px-5 py-3">
                <dt className="font-medium text-[#5E7688]">Form</dt>
                <dd className="col-span-2 text-[#263746]">
                  {product.dosageForm}
                </dd>
              </div>
            )}
            {product.packSize && (
              <div className="grid grid-cols-3 px-5 py-3">
                <dt className="font-medium text-[#5E7688]">Pack Size</dt>
                <dd className="col-span-2 text-[#263746]">
                  {product.packSize}
                </dd>
              </div>
            )}
            {product.composition && (
              <div className="grid grid-cols-3 px-5 py-3">
                <dt className="font-medium text-[#5E7688]">Composition</dt>
                <dd className="col-span-2 text-[#263746]">
                  {product.composition}
                </dd>
              </div>
            )}
            <div className="grid grid-cols-3 px-5 py-3">
              <dt className="font-medium text-[#5E7688]">Safety Note</dt>
              <dd className="col-span-2 flex items-start gap-2 text-xs text-[#4F6779]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#36B879]" />
                <span>
                  Product information is displayed for general reference only
                  and does not constitute personalized medical advice or dosage
                  recommendations. Please follow your physician&apos;s
                  guidance and read the physical label carefully.
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
