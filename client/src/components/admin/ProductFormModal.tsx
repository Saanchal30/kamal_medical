import { useState, type FormEvent } from "react";
import { Upload, X } from "lucide-react";
import { extractApiErrorMessage } from "../../services/api";
import {
  createProduct,
  updateProduct,
  type ProductInputPayload,
} from "../../services/products";
import { uploadImageFile } from "../../services/uploads";
import type { AdminProduct, Category } from "../../types/catalog";

const DOSAGE_FORMS = [
  "Tablets",
  "Capsules",
  "Syrup",
  "Injection",
  "Cream",
  "Gel",
  "Drops",
  "Powder",
  "Medical Device",
  "Kit",
  "Liquid",
];

export function ProductFormModal({
  editingProduct,
  categories,
  onClose,
  onSaved,
}: {
  editingProduct: AdminProduct | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: AdminProduct, isEdit: boolean) => void;
}) {
  const [sku, setSku] = useState(editingProduct?.sku ?? "");
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [genericName, setGenericName] = useState(editingProduct?.genericName ?? "");
  const [brand, setBrand] = useState(editingProduct?.brand ?? "");
  const [manufacturer, setManufacturer] = useState(
    editingProduct?.manufacturer ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    editingProduct?.categoryId ?? categories[0]?.id ?? ""
  );
  const [description, setDescription] = useState(
    editingProduct?.description ?? ""
  );
  const [composition, setComposition] = useState(editingProduct?.composition ?? "");
  const [strength, setStrength] = useState(editingProduct?.strength ?? "");
  const [dosageForm, setDosageForm] = useState(
    editingProduct?.dosageForm ?? "Tablets"
  );
  const [packSize, setPackSize] = useState(editingProduct?.packSize ?? "");
  const [usageInfo, setUsageInfo] = useState(editingProduct?.usageInfo ?? "");
  const [purchasePrice, setPurchasePrice] = useState(
    editingProduct?.purchasePrice !== null &&
      editingProduct?.purchasePrice !== undefined
      ? String(editingProduct.purchasePrice)
      : ""
  );
  const [mrp, setMrp] = useState(editingProduct ? String(editingProduct.mrp) : "");
  const [price, setPrice] = useState(
    editingProduct ? String(editingProduct.price) : ""
  );
  const [gstPercent, setGstPercent] = useState(
    editingProduct ? String(editingProduct.gstPercent) : "12"
  );
  const [minStockAlert, setMinStockAlert] = useState(
    editingProduct ? String(editingProduct.minStockAlert) : "10"
  );
  const [requiresPrescription, setRequiresPrescription] = useState(
    editingProduct?.requiresPrescription ?? false
  );
  const [isPopular, setIsPopular] = useState(editingProduct?.isPopular ?? false);
  const [isBestseller, setIsBestseller] = useState(
    editingProduct?.isBestseller ?? false
  );
  const [isFeatured, setIsFeatured] = useState(editingProduct?.isFeatured ?? false);
  const [showOnHomepage, setShowOnHomepage] = useState(
    editingProduct?.showOnHomepage ?? true
  );
  const [isActive, setIsActive] = useState(editingProduct?.isActive ?? true);
  const [imageUrl, setImageUrl] = useState(
    editingProduct?.imageUrl ?? ""
  );
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    editingProduct?.galleryUrls ?? []
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePrimaryUpload = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const res = await uploadImageFile(file, "products");
      setImageUrl(res.url);
      setGalleryUrls((prev) =>
        prev.includes(res.url) ? prev : [res.url, ...prev]
      );
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleGalleryUpload = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const res = await uploadImageFile(file, "products");
      setGalleryUrls((prev) => (prev.includes(res.url) ? prev : [...prev, res.url]));
      if (!imageUrl) setImageUrl(res.url);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const mrpNum = Number(mrp);
    const priceNum = Number(price);
    if (Number.isNaN(mrpNum) || Number.isNaN(priceNum) || priceNum > mrpNum) {
      setError("Selling price must be a valid number and cannot exceed MRP.");
      return;
    }
    if (!imageUrl.trim()) {
      setError("Please upload or provide a primary product image URL.");
      return;
    }

    const mergedGallery = Array.from(
      new Set([imageUrl.trim(), ...galleryUrls.filter(Boolean)])
    );

    const payload: ProductInputPayload = {
      sku: sku.trim(),
      name: name.trim(),
      genericName: genericName.trim() || null,
      brand: brand.trim(),
      manufacturer: manufacturer.trim() || null,
      categoryId,
      description: description.trim(),
      composition: composition.trim() || null,
      strength: strength.trim() || null,
      dosageForm: dosageForm.trim() || null,
      packSize: packSize.trim() || null,
      usageInfo: usageInfo.trim() || null,
      purchasePrice: purchasePrice.trim() ? Number(purchasePrice) : null,
      mrp: mrpNum,
      price: priceNum,
      gstPercent: Number(gstPercent || 0),
      minStockAlert: Number(minStockAlert || 10),
      requiresPrescription,
      isPopular,
      isBestseller,
      isFeatured,
      showOnHomepage,
      isActive,
      imageUrl: imageUrl.trim(),
      galleryUrls: mergedGallery,
    };

    setSaving(true);
    try {
      const saved = editingProduct
        ? await updateProduct(editingProduct.id, payload)
        : await createProduct(payload);
      onSaved(saved, Boolean(editingProduct));
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173B56]/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5EEF4] px-6 py-4">
          <h2 className="text-lg font-bold text-[#173B56]">
            {editingProduct ? `Edit Product (${editingProduct.sku})` : "Add New Product"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#5E7688] hover:bg-[#F4F8FA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                SKU *
              </label>
              <input
                required
                minLength={2}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="KMS-MED-001"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#173B56]">
                Product Name *
              </label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Paracetamol 500mg Tablets"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Category *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Brand *
              </label>
              <input
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Generic Name
              </label>
              <input
                value={genericName}
                onChange={(e) => setGenericName(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Manufacturer
              </label>
              <input
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Dosage Form
              </label>
              <select
                value={dosageForm}
                onChange={(e) => setDosageForm(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              >
                {DOSAGE_FORMS.map((df) => (
                  <option key={df} value={df}>
                    {df}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Pack Size
              </label>
              <input
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
                placeholder="Strip of 15 Tablets"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Strength
              </label>
              <input
                value={strength}
                onChange={(e) => setStrength(e.target.value)}
                placeholder="500mg"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#173B56]">
                Composition
              </label>
              <input
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                placeholder="Paracetamol IP 500mg"
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Purchase Price ₹
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                MRP ₹ *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Selling Price ₹ *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                GST % (0–28)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={28}
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Min Stock Alert
              </label>
              <input
                type="number"
                min={0}
                value={minStockAlert}
                onChange={(e) => setMinStockAlert(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Stock (Read-Only)
              </label>
              <input
                disabled
                value={editingProduct ? String(editingProduct.stock) : "0"}
                className="w-full rounded-lg border border-[#DCE8F0] bg-[#F4F8FA] px-3 py-2 text-sm text-[#5E7688]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Description *
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Usage Information
              </label>
              <textarea
                rows={3}
                value={usageInfo}
                onChange={(e) => setUsageInfo(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Image & Gallery Upload */}
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-4 space-y-3 text-xs">
            <p className="font-bold text-[#173B56]">
              Product Image &amp; Gallery (JPEG, PNG, WEBP — max 5 MB)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                required
                placeholder="Primary Image URL * (upload or enter path)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="flex-1 min-w-[220px] rounded-lg border border-[#DCE8F0] bg-white px-3 py-2 text-sm"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#159ED1] px-3.5 py-2 font-semibold text-white hover:bg-[#1189B6]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? "Uploading..." : "Upload Primary"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handlePrimaryUpload(file);
                  }}
                  className="hidden"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#173B56] bg-white px-3.5 py-2 font-semibold text-[#173B56] hover:bg-[#EDF6FB]">
                <Upload className="h-3.5 w-3.5" />
                <span>Add Gallery Image</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleGalleryUpload(file);
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {galleryUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {galleryUrls.map((url) => (
                  <div
                    key={url}
                    className="relative h-16 w-16 overflow-hidden rounded-lg border border-[#DCE8F0] bg-white p-1"
                  >
                    <img src={url} alt="Gallery" className="h-full w-full object-contain" />
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryUrls((prev) => prev.filter((u) => u !== url))
                      }
                      aria-label="Remove gallery image"
                      className="absolute right-0.5 top-0.5 rounded-full bg-white/90 p-0.5 text-red-600 shadow"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Flags */}
          <div className="flex flex-wrap gap-4 text-xs font-medium text-[#173B56]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={requiresPrescription}
                onChange={(e) => setRequiresPrescription(e.target.checked)}
              />
              <span>Requires Prescription (Rx)</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isPopular}
                onChange={(e) => setIsPopular(e.target.checked)}
              />
              <span>Popular</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isBestseller}
                onChange={(e) => setIsBestseller(e.target.checked)}
              />
              <span>Best Seller</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              <span>Featured</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showOnHomepage}
                onChange={(e) => setShowOnHomepage(e.target.checked)}
              />
              <span>Show on Homepage</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Active</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E5EEF4] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DCE8F0] px-4 py-2 text-xs font-semibold text-[#173B56]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-[#159ED1] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingProduct
                  ? "Save Changes"
                  : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
