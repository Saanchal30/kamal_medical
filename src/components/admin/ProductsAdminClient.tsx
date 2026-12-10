"use client";

import React, { useMemo, useState } from "react";
import { Database, Download, Plus, Search, Upload } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { DrugSetuProductDetail, DrugSetuSearchItem } from "@/lib/drugsetu";
import type { CategoryRecord, ProductRecord, SupplierRecord } from "@/lib/types";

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

export function ProductsAdminClient({
  initialProducts,
  categories,
  suppliers,
}: {
  initialProducts: ProductRecord[];
  categories: CategoryRecord[];
  suppliers: SupplierRecord[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("all");
  const [availability, setAvailability] = useState<"all" | "in" | "low" | "out">(
    "all"
  );
  const [showForm, setShowForm] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    "sku,name,generic_name,brand,manufacturer,category,mrp,price,purchase_price,gst_percent,stock,batch_number,expiry_date,requires_prescription,description\n"
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // DrugSetu lookup state
  const [showDrugSetu, setShowDrugSetu] = useState(false);
  const [dsQuery, setDsQuery] = useState("");
  const [dsResults, setDsResults] = useState<DrugSetuSearchItem[]>([]);
  const [dsSearching, setDsSearching] = useState(false);
  const [dsLoadingId, setDsLoadingId] = useState<string | null>(null);
  const [dsError, setDsError] = useState<string | null>(null);

  const emptyForm = {
    sku: "",
    name: "",
    genericName: "",
    brand: "",
    manufacturer: "",
    categoryId: categories[0]?.id || "cat-medicines",
    description: "",
    composition: "",
    strength: "",
    dosageForm: "Tablets",
    packSize: "",
    usageInfo: "",
    purchasePrice: "",
    mrp: "",
    price: "",
    gstPercent: "12",
    stock: "20",
    minStockAlert: "10",
    batchNumber: "",
    expiryDate: "",
    supplierId: suppliers[0]?.id || "",
    requiresPrescription: false,
    isPopular: false,
    isBestseller: false,
    isFeatured: false,
    showOnHomepage: true,
    isActive: true,
    imageUrl: "/images/products/medicine-strip.svg",
    additionalImages: "",
  };
  const [form, setForm] = useState(emptyForm);

  const brands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand))).sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (brandFilter !== "all" && p.brand !== brandFilter) return false;
      if (availability === "in" && p.stock <= 0) return false;
      if (
        availability === "low" &&
        (p.stock <= 0 || p.stock > p.minStockAlert)
      )
        return false;
      if (availability === "out" && p.stock > 0) return false;
      if (q) {
        const hay = `${p.name} ${p.genericName || ""} ${p.sku} ${p.brand}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, brandFilter, availability]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((v) => (v === msg ? null : v)), 3500);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "products");
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setForm((prev) => ({ ...prev, imageUrl: data.url }));
        notify("Product image uploaded.");
      } else {
        notify(data.error || "Upload failed.");
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const startEdit = (p: ProductRecord) => {
    setEditingId(p.id);
    setForm({
      ...emptyForm,
      sku: p.sku,
      name: p.name,
      genericName: p.genericName || "",
      brand: p.brand,
      manufacturer: p.manufacturer || "",
      categoryId: p.categoryId,
      description: p.description,
      composition: p.composition || "",
      strength: p.strength || "",
      dosageForm: p.dosageForm || "Tablets",
      packSize: p.packSize || "",
      usageInfo: p.usageInfo || "",
      purchasePrice: p.purchasePrice !== null ? String(p.purchasePrice) : "",
      mrp: String(p.mrp),
      price: String(p.price),
      gstPercent: String(p.gstPercent),
      stock: String(p.stock),
      minStockAlert: String(p.minStockAlert),
      requiresPrescription: p.requiresPrescription,
      isPopular: p.isPopular,
      isBestseller: p.isBestseller,
      isFeatured: p.isFeatured,
      showOnHomepage: p.showOnHomepage,
      isActive: p.isActive,
      imageUrl: p.imageUrl,
      additionalImages: p.galleryUrls
        .filter((u) => u !== p.imageUrl)
        .join(", "),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const extra = form.additionalImages
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const galleryUrls = [form.imageUrl.trim(), ...extra];

    const url = editingId ? `/api/products/${editingId}` : "/api/products";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku: form.sku,
        name: form.name,
        genericName: form.genericName || null,
        brand: form.brand,
        manufacturer: form.manufacturer || null,
        categoryId: form.categoryId,
        description: form.description,
        composition: form.composition || null,
        strength: form.strength || null,
        dosageForm: form.dosageForm || null,
        packSize: form.packSize || null,
        usageInfo: form.usageInfo || null,
        purchasePrice: form.purchasePrice ? Number(form.purchasePrice) : null,
        mrp: Number(form.mrp),
        price: Number(form.price),
        gstPercent: Number(form.gstPercent || 0),
        stock: Number(form.stock || 0),
        minStockAlert: Number(form.minStockAlert || 10),
        batchNumber: form.batchNumber || null,
        expiryDate: form.expiryDate || null,
        supplierId: form.supplierId || null,
        requiresPrescription: form.requiresPrescription,
        isPopular: form.isPopular,
        isBestseller: form.isBestseller,
        isFeatured: form.isFeatured,
        showOnHomepage: form.showOnHomepage,
        isActive: form.isActive,
        imageUrl: form.imageUrl,
        galleryUrls,
        isSampleData: false,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Unable to save product.");
      return;
    }

    if (editingId) {
      setProducts((prev) =>
        prev.map((item) => (item.id === editingId ? data.product : item))
      );
      notify("Product updated.");
    } else {
      setProducts((prev) => [data.product, ...prev]);
      notify("Product and initial batch created.");
    }
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok) {
      if (data.archived) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isActive: false } : p))
        );
        notify("Product archived (referenced by existing orders).");
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        notify("Product deleted.");
      }
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/products/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv: csvText }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Imported ${data.importedCount} product(s). Refreshing list...`);
      setShowCsvModal(false);
      const listRes = await fetch("/api/products?includeInactive=true&limit=500");
      if (listRes.ok) {
        const listData = await listRes.json();
        setProducts(listData.products);
      }
    } else {
      notify(data.error || "CSV import failed.");
    }
  };

  const handleDrugSetuSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dsQuery.trim().length < 2) return;
    setDsSearching(true);
    setDsError(null);
    try {
      const res = await fetch(
        `/api/admin/drugsetu/search?q=${encodeURIComponent(dsQuery.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setDsError(data.error || "DrugSetu lookup failed.");
        setDsResults([]);
      } else {
        setDsResults(data.results || []);
      }
    } catch {
      setDsError("Network error querying DrugSetu.");
    } finally {
      setDsSearching(false);
    }
  };

  const handleImportFromDrugSetu = async (productId: string) => {
    setDsLoadingId(productId);
    setDsError(null);
    try {
      const res = await fetch(`/api/admin/drugsetu/product/${productId}`);
      const data = await res.json();
      if (!res.ok || !data.product) {
        setDsError(data.error || "Unable to load medicine details.");
        return;
      }
      const d = data.product as DrugSetuProductDetail;
      const matchedForm =
        DOSAGE_FORMS.find(
          (f) =>
            d.product_form &&
            f.toLowerCase().includes(d.product_form.toLowerCase())
        ) || "Tablets";
      const images = Array.isArray(d.product_images) ? d.product_images : [];
      const mrpVal = d.mrp && d.mrp > 0 ? String(d.mrp) : "";

      setEditingId(null);
      setForm({
        ...emptyForm,
        sku: `DS-${d.product_id.replace("prod_", "").slice(0, 8).toUpperCase()}`,
        name: d.product_name,
        genericName: d.composition || "",
        brand: d.marketing_company || "Generic",
        manufacturer: d.manufacturing_company || d.marketing_company || "",
        categoryId: "cat-medicines",
        description:
          d.product_information ||
          d.benefits ||
          `${d.product_name}${d.composition ? ` (${d.composition})` : ""}`,
        composition: d.composition || "",
        dosageForm: matchedForm,
        packSize: d.packaging || "",
        usageInfo: d.product_usage || "",
        mrp: mrpVal,
        price: mrpVal,
        requiresPrescription: d.product_type === "drug",
        imageUrl: images[0] || "/images/products/medicine-strip.svg",
        additionalImages: images.slice(1).join(", "),
      });
      setShowForm(true);
      setShowDrugSetu(false);
      notify(
        `Loaded "${d.product_name}" from DrugSetu. Set your selling price, stock, batch, and expiry, then click Save.`
      );
    } finally {
      setDsLoadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738A9B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, generic, SKU, brand..."
              className="w-full rounded-md border border-[#DCE8F0] py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
          >
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by availability"
            value={availability}
            onChange={(e) =>
              setAvailability(e.target.value as "all" | "in" | "low" | "out")
            }
            className="rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
          >
            <option value="all">All Availability</option>
            <option value="in">In Stock</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDrugSetu((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#159ED1] bg-[#EDF6FB] px-3 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#DDF0FA]"
          >
            <Database className="h-3.5 w-3.5 text-[#159ED1]" />
            <span>DrugSetu Lookup</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCsvModal((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F8FAFC]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>CSV Import</span>
          </button>
          <a
            href="/api/admin/analytics?report=inventory&format=csv"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F8FAFC]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </a>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm);
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1189B6]"
          >
            <Plus className="h-4 w-4" />
            <span>{showForm ? "Close Form" : "Add Product"}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#36B879]/40 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#258958]">
          {feedback}
        </div>
      )}

      {showDrugSetu && (
        <div className="rounded-xl border border-[#159ED1] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-sm font-bold text-[#173B56]">
                DrugSetu Indian Medicine Database Lookup
              </h2>
              <p className="text-xs text-[#647B8C]">
                Search standardized Indian medicines (composition, manufacturer,
                MRP, packaging, images) and load directly into Add Product.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDrugSetu(false)}
              className="text-xs font-semibold text-[#647B8C] hover:text-[#173B56]"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleDrugSetuSearch} className="flex gap-2">
            <input
              type="search"
              value={dsQuery}
              onChange={(e) => setDsQuery(e.target.value)}
              placeholder="Search medicine brand or salt (e.g. Paracetamol, Crocin, Dolo, Zytone)..."
              className="flex-1 rounded-md border border-[#DCE8F0] px-3.5 py-2 text-xs focus:border-[#159ED1] focus:outline-none"
            />
            <button
              type="submit"
              disabled={dsSearching}
              className="rounded-md bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
            >
              {dsSearching ? "Searching..." : "Search DrugSetu"}
            </button>
          </form>

          {dsError && (
            <p className="rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {dsError}
            </p>
          )}

          {dsResults.length > 0 && (
            <div className="max-h-72 overflow-y-auto divide-y divide-[#EDF2F7] rounded-lg border border-[#E2E8F0]">
              {dsResults.map((item) => (
                <div
                  key={item.product_id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#173B56]">
                      {item.product_name}{" "}
                      <span className="ml-1 rounded bg-[#EDF6FB] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#159ED1]">
                        {item.product_type}
                      </span>
                    </p>
                    <p className="text-[#4F6779]">
                      {item.composition || "Composition N/A"} •{" "}
                      {item.marketing_company || "Manufacturer N/A"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={dsLoadingId === item.product_id}
                    onClick={() => handleImportFromDrugSetu(item.product_id)}
                    className="rounded bg-[#173B56] px-3 py-1.5 font-semibold text-white hover:bg-[#159ED1] disabled:opacity-50"
                  >
                    {dsLoadingId === item.product_id
                      ? "Loading..."
                      : "Load into Form"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showCsvModal && (
        <form
          onSubmit={handleCsvImport}
          className="rounded-xl border border-[#DCE8F0] bg-white p-5 space-y-3"
        >
          <h2 className="font-heading text-sm font-bold text-[#173B56]">
            Bulk Import Products (CSV)
          </h2>
          <p className="text-xs text-[#647B8C]">
            Paste CSV rows with headers shown below. Duplicate SKUs are skipped.
          </p>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-md border border-[#DCE8F0] p-3 font-mono text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md bg-[#173B56] px-4 py-2 text-xs font-semibold text-white"
            >
              Import CSV Rows
            </button>
            <button
              type="button"
              onClick={() => setShowCsvModal(false)}
              className="rounded-md border border-[#DCE8F0] px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Add / Edit Product Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#DCE8F0] bg-white p-6 space-y-6"
        >
          <h2 className="font-heading text-base font-bold text-[#173B56]">
            {editingId ? "Edit Product" : "Add New Medicine / Product"}
          </h2>

          {/* Basic Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
              Basic Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <input
                required
                placeholder="Product Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Generic Name"
                value={form.genericName}
                onChange={(e) =>
                  setForm({ ...form, genericName: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                required
                placeholder="SKU *"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                required
                placeholder="Brand *"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <select
                value={form.categoryId}
                onChange={(e) =>
                  setForm({ ...form, categoryId: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  required
                  placeholder="Primary Image URL *"
                  value={form.imageUrl}
                  onChange={(e) =>
                    setForm({ ...form, imageUrl: e.target.value })
                  }
                  className="flex-1 rounded-md border border-[#DCE8F0] px-3 py-2"
                />
                <label className="cursor-pointer rounded-md border border-[#159ED1] px-2.5 py-2 font-semibold text-[#159ED1]">
                  {uploadingImage ? "..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                placeholder="Additional Image URLs (comma-separated)"
                value={form.additionalImages}
                onChange={(e) =>
                  setForm({ ...form, additionalImages: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2 sm:col-span-3"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Product Description *"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-xs"
            />
          </div>

          {/* Medicine Info */}
          <div className="space-y-3 border-t border-[#EDF2F7] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
              Medicine Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <input
                placeholder="Composition (e.g. Paracetamol IP 500mg)"
                value={form.composition}
                onChange={(e) =>
                  setForm({ ...form, composition: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Strength (e.g. 500mg)"
                value={form.strength}
                onChange={(e) => setForm({ ...form, strength: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <select
                value={form.dosageForm}
                onChange={(e) =>
                  setForm({ ...form, dosageForm: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              >
                {DOSAGE_FORMS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                placeholder="Manufacturer"
                value={form.manufacturer}
                onChange={(e) =>
                  setForm({ ...form, manufacturer: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Pack Size (e.g. Strip of 15)"
                value={form.packSize}
                onChange={(e) => setForm({ ...form, packSize: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                placeholder="Verified Usage Info"
                value={form.usageInfo}
                onChange={(e) =>
                  setForm({ ...form, usageInfo: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
            </div>
          </div>

          {/* Pricing & Inventory */}
          <div className="space-y-3 border-t border-[#EDF2F7] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
              Pricing, Tax &amp; Initial Batch Inventory
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <input
                type="number"
                step="0.01"
                placeholder="Purchase Price ₹"
                value={form.purchasePrice}
                onChange={(e) =>
                  setForm({ ...form, purchasePrice: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                required
                type="number"
                step="0.01"
                placeholder="MRP ₹ *"
                value={form.mrp}
                onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                required
                type="number"
                step="0.01"
                placeholder="Selling Price ₹ *"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                type="number"
                step="0.01"
                placeholder="GST %"
                value={form.gstPercent}
                onChange={(e) =>
                  setForm({ ...form, gstPercent: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              <input
                type="number"
                placeholder="Min Stock Alert"
                value={form.minStockAlert}
                onChange={(e) =>
                  setForm({ ...form, minStockAlert: e.target.value })
                }
                className="rounded-md border border-[#DCE8F0] px-3 py-2"
              />
              {!editingId && (
                <>
                  <input
                    type="number"
                    placeholder="Initial Batch Stock"
                    value={form.stock}
                    onChange={(e) =>
                      setForm({ ...form, stock: e.target.value })
                    }
                    className="rounded-md border border-[#DCE8F0] px-3 py-2"
                  />
                  <input
                    placeholder="Batch Number"
                    value={form.batchNumber}
                    onChange={(e) =>
                      setForm({ ...form, batchNumber: e.target.value })
                    }
                    className="rounded-md border border-[#DCE8F0] px-3 py-2"
                  />
                  <input
                    type="date"
                    placeholder="Expiry Date"
                    value={form.expiryDate}
                    onChange={(e) =>
                      setForm({ ...form, expiryDate: e.target.value })
                    }
                    className="rounded-md border border-[#DCE8F0] px-3 py-2"
                  />
                </>
              )}
            </div>
          </div>

          {/* Visibility & Flags */}
          <div className="flex flex-wrap gap-5 border-t border-[#EDF2F7] pt-4 text-xs font-medium text-[#173B56]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.requiresPrescription}
                onChange={(e) =>
                  setForm({ ...form, requiresPrescription: e.target.checked })
                }
              />
              <span>Prescription Required (Rx)</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.checked })
                }
              />
              <span>Active</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm({ ...form, isFeatured: e.target.checked })
                }
              />
              <span>Featured</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isBestseller}
                onChange={(e) =>
                  setForm({ ...form, isBestseller: e.target.checked })
                }
              />
              <span>Best Seller</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.showOnHomepage}
                onChange={(e) =>
                  setForm({ ...form, showOnHomepage: e.target.checked })
                }
              />
              <span>Homepage Display</span>
            </label>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              className="rounded-md bg-[#159ED1] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6]"
            >
              {editingId ? "Update Product" : "Save Product"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md border border-[#DCE8F0] px-5 py-2.5 text-xs font-semibold text-[#173B56]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Products Data Table */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
              <tr>
                <th className="py-2.5 pr-3">Product</th>
                <th className="py-2.5 pr-3">Category</th>
                <th className="py-2.5 pr-3">Cost / MRP / Price</th>
                <th className="py-2.5 pr-3">Sellable Stock</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="h-10 w-10 rounded border border-[#E2E8F0] bg-[#F8FAFC] object-contain p-1"
                      />
                      <div>
                        <p className="font-semibold text-[#173B56]">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-[#647B8C]">
                          {p.sku} • {p.brand}
                          {p.genericName ? ` • ${p.genericName}` : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-[#4F6779]">
                    {p.categoryName}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="font-bold text-[#173B56]">
                      {formatINR(p.price)}
                    </span>{" "}
                    <span className="text-[#8AA0B0] line-through">
                      {formatINR(p.mrp)}
                    </span>
                    {p.purchasePrice !== null && (
                      <p className="text-[10px] text-[#647B8C]">
                        Cost: {formatINR(p.purchasePrice)} • GST {p.gstPercent}%
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`font-bold ${
                        p.stock === 0
                          ? "text-red-600"
                          : p.stock <= p.minStockAlert
                            ? "text-amber-700"
                            : "text-[#36B879]"
                      }`}
                    >
                      {p.stock} units
                    </span>
                  </td>
                  <td className="py-3 pr-3 space-x-1">
                    {p.requiresPrescription && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Rx
                      </span>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        p.isActive
                          ? "bg-[#EBF7F0] text-[#258958]"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {p.isActive ? "Active" : "Archived"}
                    </span>
                  </td>
                  <td className="py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="font-semibold text-[#159ED1] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="font-semibold text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
