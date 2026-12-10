"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Database,
  Filter,
  Heart,
  Info,
  LayoutGrid,
  List,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/products/ProductCard";
import { useStore } from "@/components/providers/StoreContext";
import { formatINR, getDiscountPercent } from "@/lib/format";
import type { DrugSetuProductDetail, DrugSetuSearchItem } from "@/lib/drugsetu";
import type { CategoryRecord, ProductRecord } from "@/lib/types";

interface ShopCatalogClientProps {
  initialProducts: ProductRecord[];
  categories: CategoryRecord[];
  brands: string[];
  initialCategory?: string;
  initialBrand?: string;
  initialSearch?: string;
  initialSort?: string;
}

const PAGE_SIZE = 12;

export function ShopCatalogClient({
  initialProducts,
  categories,
  brands,
  initialCategory = "all",
  initialBrand = "all",
  initialSearch = "",
  initialSort = "popular",
}: ShopCatalogClientProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [brand, setBrand] = useState(initialBrand);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // DrugSetu reference lookup state (for medicines not yet in online inventory)
  const [dsResults, setDsResults] = useState<DrugSetuSearchItem[]>([]);
  const [dsLoading, setDsLoading] = useState(false);
  const [dsError, setDsError] = useState<string | null>(null);
  const [dsDetail, setDsDetail] = useState<DrugSetuProductDetail | null>(null);
  const [dsDetailLoadingId, setDsDetailLoadingId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setDsResults([]);
      setDsError(null);
      return;
    }
    const timer = setTimeout(async () => {
      setDsLoading(true);
      setDsError(null);
      try {
        const res = await fetch(
          `/api/medicines/lookup?q=${encodeURIComponent(q)}`
        );
        const data = await res.json();
        if (res.ok) {
          setDsResults(data.results || []);
        } else {
          setDsResults([]);
          if (data.error) setDsError(data.error);
        }
      } catch {
        setDsResults([]);
      } finally {
        setDsLoading(false);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [search]);

  const openDrugSetuDetail = async (productId: string) => {
    setDsDetailLoadingId(productId);
    try {
      const res = await fetch(`/api/medicines/lookup/${productId}`);
      const data = await res.json();
      if (res.ok && data.product) {
        setDsDetail(data.product);
      }
    } finally {
      setDsDetailLoadingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;

    const list = initialProducts.filter((p) => {
      if (category !== "all") {
        if (category === "healthcare") {
          if (
            !["health-devices", "first-aid", "nutrition"].includes(
              p.categorySlug || ""
            )
          ) {
            return false;
          }
        } else if (p.categorySlug !== category) {
          return false;
        }
      }
      if (brand !== "all" && p.brand.toLowerCase() !== brand.toLowerCase()) {
        return false;
      }
      if (min !== null && !Number.isNaN(min) && p.price < min) return false;
      if (max !== null && !Number.isNaN(max) && p.price > max) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.sku} ${p.categoryName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else if (sort === "newest")
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else {
      sorted.sort(
        (a, b) =>
          Number(b.isPopular) * 2 +
          Number(b.isBestseller) -
          (Number(a.isPopular) * 2 + Number(a.isBestseller))
      );
    }
    return sorted;
  }, [initialProducts, search, category, brand, minPrice, maxPrice, sort]);

  const visibleProducts = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const resetFilters = () => {
    setSearch("");
    setCategory("all");
    setBrand("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("popular");
    setVisibleCount(PAGE_SIZE);
  };

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2.5 font-heading text-sm font-bold text-[#173B56]">
          Search Catalogue
        </h3>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738A9B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Name, brand, SKU..."
            className="w-full rounded-md border border-[#DCE8F0] bg-[#F4F8FA] py-2 pl-9 pr-3 text-sm text-[#263746] focus:border-[#159ED1] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <h3 className="mb-2.5 font-heading text-sm font-bold text-[#173B56]">
          Categories
        </h3>
        <ul className="space-y-1">
          <li>
            <button
              type="button"
              onClick={() => {
                setCategory("all");
                setVisibleCount(PAGE_SIZE);
              }}
              className={`w-full rounded-md px-3 py-1.5 text-left text-sm ${
                category === "all"
                  ? "bg-[#159ED1] font-semibold text-white"
                  : "text-[#263746] hover:bg-[#F4F8FA]"
              }`}
            >
              All Products
            </button>
          </li>
          {categories.map((cat) => (
            <li key={cat.id}>
              <button
                type="button"
                onClick={() => {
                  setCategory(cat.slug);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`w-full rounded-md px-3 py-1.5 text-left text-sm ${
                  category === cat.slug
                    ? "bg-[#159ED1] font-semibold text-white"
                    : "text-[#263746] hover:bg-[#F4F8FA]"
                }`}
              >
                {cat.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2.5 font-heading text-sm font-bold text-[#173B56]">
          Brand
        </h3>
        <select
          aria-label="Filter by brand"
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="w-full rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-sm text-[#263746] focus:border-[#159ED1] focus:outline-none"
        >
          <option value="all">All Brands</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div>
        <h3 className="mb-2.5 font-heading text-sm font-bold text-[#173B56]">
          Price Range (₹ INR)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            className="w-full rounded-md border border-[#DCE8F0] px-2.5 py-2 text-sm focus:border-[#159ED1] focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            className="w-full rounded-md border border-[#DCE8F0] px-2.5 py-2 text-sm focus:border-[#159ED1] focus:outline-none"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full rounded-md border border-[#DCE8F0] py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
      >
        Reset Filters
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E5EEF4] pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#173B56]">
            Pharmacy Catalogue
          </h1>
          <p className="mt-1 text-sm text-[#5E7688]">
            Showing {visibleProducts.length} of {filtered.length} products
            (Sample demonstration data)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-xs font-semibold text-[#173B56] lg:hidden"
          >
            <Filter className="h-4 w-4 text-[#159ED1]" />
            <span>Filters</span>
          </button>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#5E7688]" />
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-md border border-[#DCE8F0] bg-white px-3 py-2 text-xs font-semibold text-[#173B56] focus:border-[#159ED1] focus:outline-none"
            >
              <option value="popular">Sort: Popularity</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>

          <div className="inline-flex rounded-md border border-[#DCE8F0] bg-[#F4F8FA] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded p-1.5 ${
                viewMode === "grid"
                  ? "bg-white text-[#159ED1] shadow-xs"
                  : "text-[#647B8C]"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`rounded p-1.5 ${
                viewMode === "list"
                  ? "bg-white text-[#159ED1] shadow-xs"
                  : "text-[#647B8C]"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="rounded-xl border border-[#E5EEF4] bg-white p-5">
            {filterPanel}
          </div>
        </aside>

        {/* Product Listing */}
        <div className="lg:col-span-9">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-10 text-center">
              <p className="font-heading text-lg font-bold text-[#173B56]">
                No matching products found
              </p>
              <p className="mt-1 text-sm text-[#5E7688]">
                Try clearing some filters or searching with a different keyword.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-md bg-[#159ED1] px-5 py-2 text-sm font-semibold text-white"
              >
                Reset All Filters
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleProducts.map((product) => {
                const discount = getDiscountPercent(product.mrp, product.price);
                const wishlisted = isWishlisted(product.id);
                const inStock = product.stock > 0;
                return (
                  <div
                    key={product.id}
                    className="flex flex-col gap-4 rounded-lg border border-[#E5EEF4] bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      className="h-28 w-28 shrink-0 rounded-md bg-[#F4F8FA] p-3"
                    >
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-full w-full object-contain"
                      />
                    </Link>
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium text-[#159ED1]">
                          {product.categoryName}
                        </span>
                        <span className="text-[#8AA0B0]">•</span>
                        <span className="text-[#647B8C]">{product.brand}</span>
                        {product.requiresPrescription && (
                          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Rx Required
                          </span>
                        )}
                      </div>
                      <Link
                        href={`/product/${product.slug}`}
                        className="block font-heading text-base font-semibold text-[#173B56] hover:text-[#159ED1]"
                      >
                        {product.name}
                      </Link>
                      <p className="line-clamp-2 text-xs text-[#4F6779]">
                        {product.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-row items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <div className="text-right">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold text-[#173B56]">
                            {formatINR(product.price)}
                          </span>
                          {discount > 0 && (
                            <span className="text-xs text-[#8398A8] line-through">
                              {formatINR(product.mrp)}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            inStock ? "text-[#36B879]" : "text-red-600"
                          }`}
                        >
                          {inStock ? "In Stock" : "Out of Stock"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleWishlist(product.id)}
                          aria-label="Toggle wishlist"
                          className={`rounded-md border p-2 ${
                            wishlisted
                              ? "border-[#36B879] bg-[#36B879] text-white"
                              : "border-[#DCE8F0] text-[#5D7485]"
                          }`}
                        >
                          <Heart
                            className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`}
                          />
                        </button>
                        {product.requiresPrescription ? (
                          <Link
                            href={`/product/${product.slug}`}
                            className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
                          >
                            Rx Upload &amp; Order
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={!inStock}
                            onClick={() => addToCart(product, 1)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>Add to Cart</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="rounded-full border border-[#173B56] px-6 py-2.5 text-sm font-semibold text-[#173B56] transition-colors hover:bg-[#173B56] hover:text-white"
              >
                Load More Products ({filtered.length - visibleCount} remaining)
              </button>
            </div>
          )}

          {/* DrugSetu Medicine Database Reference Results when searching */}
          {search.trim().length >= 2 && (
            <div className="mt-8 rounded-xl border border-[#D4E6F1] bg-[#F4F8FA] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="h-4.5 w-4.5 text-[#159ED1]" />
                  <h2 className="font-heading text-base font-bold text-[#173B56]">
                    Medicine Reference Database (DrugSetu India)
                  </h2>
                </div>
                {dsLoading && (
                  <span className="text-xs font-medium text-[#159ED1]">
                    Looking up medicines...
                  </span>
                )}
              </div>

              <p className="text-xs text-[#4F6779]">
                Looking for a medicine not currently listed in our online cart?
                Inspect standardized details below and contact Kamal Medical
                Store to request availability.
              </p>

              {dsError && (
                <p className="text-xs text-amber-800">{dsError}</p>
              )}

              {!dsLoading && dsResults.length === 0 && !dsError && (
                <p className="text-xs text-[#647B8C]">
                  No additional medicine reference matches for &ldquo;
                  {search.trim()}&rdquo;.
                </p>
              )}

              {dsResults.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {dsResults.slice(0, 6).map((item) => (
                    <div
                      key={item.product_id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#DCE8F0] bg-white p-3.5 text-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-[#173B56]">
                            {item.product_name}
                          </h3>
                          <span className="shrink-0 rounded bg-[#EDF6FB] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#159ED1]">
                            {item.product_type}
                          </span>
                        </div>
                        {item.composition && (
                          <p className="mt-1 text-[#263746]">
                            Composition: {item.composition}
                          </p>
                        )}
                        {item.marketing_company && (
                          <p className="mt-0.5 text-[#647B8C]">
                            {item.marketing_company}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={dsDetailLoadingId === item.product_id}
                          onClick={() => openDrugSetuDetail(item.product_id)}
                          className="inline-flex items-center gap-1 font-semibold text-[#159ED1] hover:underline"
                        >
                          <Info className="h-3.5 w-3.5" />
                          <span>
                            {dsDetailLoadingId === item.product_id
                              ? "Loading..."
                              : "View Info"}
                          </span>
                        </button>
                        <Link
                          href="/contact"
                          className="rounded bg-[#173B56] px-3 py-1.5 font-semibold text-white hover:bg-[#159ED1]"
                        >
                          Enquire at Store
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* DrugSetu Detail Modal */}
      {dsDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173B56]/50 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5EEF4] px-5 py-4">
              <div>
                <h3 className="font-heading text-base font-bold text-[#173B56]">
                  {dsDetail.product_name}
                </h3>
                <p className="text-xs text-[#647B8C]">
                  {dsDetail.marketing_company}
                  {dsDetail.packaging ? ` • ${dsDetail.packaging}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDsDetail(null)}
                aria-label="Close medicine details"
                className="rounded p-1 text-[#5E7688] hover:bg-[#F4F8FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-[#263746]">
              <div className="flex flex-wrap gap-3 rounded-lg bg-[#F4F8FA] p-3">
                {dsDetail.composition && (
                  <span>
                    <strong>Composition:</strong> {dsDetail.composition}
                  </span>
                )}
                {dsDetail.product_form && (
                  <span>
                    <strong>Form:</strong> {dsDetail.product_form}
                  </span>
                )}
                {dsDetail.mrp !== null && (
                  <span>
                    <strong>Reference MRP:</strong> {formatINR(dsDetail.mrp)}
                  </span>
                )}
              </div>

              {dsDetail.product_information && (
                <div>
                  <h4 className="mb-1 font-bold text-[#173B56]">Overview</h4>
                  <p className="leading-relaxed">
                    {dsDetail.product_information}
                  </p>
                </div>
              )}
              {dsDetail.product_usage && (
                <div>
                  <h4 className="mb-1 font-bold text-[#173B56]">
                    Reference Uses
                  </h4>
                  <p>{dsDetail.product_usage}</p>
                </div>
              )}
              {dsDetail.side_effects && (
                <div>
                  <h4 className="mb-1 font-bold text-[#173B56]">
                    Reported Side Effects
                  </h4>
                  <p>{dsDetail.side_effects}</p>
                </div>
              )}
              <p className="rounded border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                Reference information is provided via DrugSetu for informational
                purposes only and does not replace a registered physician&apos;s
                advice or prescription.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5EEF4] px-5 py-3">
              <Link
                href="/contact"
                className="rounded-md bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white"
              >
                Enquire Availability with Kamal Medical Store
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#173B56]/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E5EEF4] pb-3">
              <h2 className="font-heading text-base font-bold text-[#173B56]">
                Filter Products
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X className="h-5 w-5 text-[#173B56]" />
              </button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
