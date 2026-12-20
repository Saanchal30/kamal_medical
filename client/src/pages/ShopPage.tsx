import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { ProductCard } from "../components/products/ProductCard";
import { extractApiErrorMessage } from "../services/api";
import { fetchCategories } from "../services/categories";
import { fetchPublicProducts } from "../services/products";
import type { Category, Product, ProductSortOption } from "../types/catalog";

const PAGE_SIZE = 12;

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [brand, setBrand] = useState(searchParams.get("brand") || "all");
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [sort, setSort] = useState<ProductSortOption>(
    (searchParams.get("sort") as ProductSortOption) || "popular"
  );
  const [page, setPage] = useState(
    Math.max(1, Number(searchParams.get("page") || "1") || 1)
  );

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchCategories(false)
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPublicProducts({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(category !== "all" ? { category } : {}),
        ...(brand !== "all" ? { brand } : {}),
        ...(minPrice ? { minPrice: Number(minPrice) } : {}),
        ...(maxPrice ? { maxPrice: Number(maxPrice) } : {}),
        sort,
        page,
        limit: PAGE_SIZE,
      });
      setProducts(res.products);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setBrands(res.brands);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, brand, minPrice, maxPrice, sort, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProducts();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("search", search.trim());
    if (category !== "all") next.set("category", category);
    if (brand !== "all") next.set("brand", brand);
    if (minPrice) next.set("minPrice", minPrice);
    if (maxPrice) next.set("maxPrice", maxPrice);
    if (sort !== "popular") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));
    setSearchParams(next, { replace: true });
  }, [search, category, brand, minPrice, maxPrice, sort, page, setSearchParams]);

  const resetFilters = () => {
    setSearch("");
    setCategory("all");
    setBrand("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("popular");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE8F0] pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#173B56]">
            Pharmacy Catalogue
          </h1>
          <p className="text-xs text-[#5E7688]">
            Browse medicines and healthcare essentials ({total} matching item
            {total === 1 ? "" : "s"})
          </p>
        </div>

        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as ProductSortOption);
            setPage(1);
          }}
          className="rounded-lg border border-[#DCE8F0] bg-white px-3 py-2 text-xs font-semibold text-[#173B56]"
        >
          <option value="popular">Sort: Popular</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="newest">Sort: Newest</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3 space-y-5 rounded-2xl border border-[#DCE8F0] bg-white p-5 h-fit">
          <div>
            <label className="mb-2 block text-xs font-bold text-[#173B56]">
              Search
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738A9B]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Medicine, generic, brand, SKU..."
                className="w-full rounded-lg border border-[#DCE8F0] bg-[#F4F8FA] py-2 pl-9 pr-3 text-xs focus:border-[#159ED1] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-[#173B56]">Categories</p>
            <ul className="space-y-1 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("all");
                    setPage(1);
                  }}
                  className={`w-full rounded-lg px-3 py-1.5 text-left font-medium ${
                    category === "all"
                      ? "bg-[#159ED1] text-white"
                      : "text-[#263746] hover:bg-[#F4F8FA]"
                  }`}
                >
                  All Categories
                </button>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory(cat.slug);
                      setPage(1);
                    }}
                    className={`w-full rounded-lg px-3 py-1.5 text-left font-medium ${
                      category === cat.slug
                        ? "bg-[#159ED1] text-white"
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
            <label className="mb-2 block text-xs font-bold text-[#173B56]">
              Brand
            </label>
            <select
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-xs"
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
            <p className="mb-2 text-xs font-bold text-[#173B56]">Price Range (₹)</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#DCE8F0] px-2.5 py-1.5"
              />
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#DCE8F0] px-2.5 py-1.5"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="w-full rounded-lg border border-[#DCE8F0] py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
          >
            Reset Filters
          </button>
        </aside>

        <div className="lg:col-span-9 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[#173B56]">
                No products found
              </p>
              <p className="text-xs text-[#5E7688]">
                Try clearing filters or searching with a different keyword.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-[#DCE8F0] bg-white px-4 py-3 text-xs">
              <span className="text-[#5E7688]">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold text-[#173B56] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold text-[#173B56] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
