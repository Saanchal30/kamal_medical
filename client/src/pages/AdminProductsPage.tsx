import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Plus,
  Search,
  Tag,
} from "lucide-react";
import { CsvImportModal } from "../components/admin/CsvImportModal";
import { ProductFormModal } from "../components/admin/ProductFormModal";
import { ProductTable } from "../components/admin/ProductTable";
import { extractApiErrorMessage } from "../services/api";
import { fetchCategories } from "../services/categories";
import {
  archiveProduct,
  fetchAdminProducts,
  updateProduct,
} from "../services/products";
import type {
  AdminProduct,
  Category,
  ProductSortOption,
} from "../types/catalog";

const PAGE_SIZE = 10;

export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<string[]>([]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [brand, setBrand] = useState("all");
  const [sort, setSort] = useState<ProductSortOption>("newest");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [showCsv, setShowCsv] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catList] = await Promise.all([
        fetchAdminProducts({
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category !== "all" ? { category } : {}),
          ...(brand !== "all" ? { brand } : {}),
          sort,
          page,
          limit: PAGE_SIZE,
        }),
        fetchCategories(true),
      ]);
      setProducts(prodRes.products);
      setTotal(prodRes.total);
      setTotalPages(prodRes.totalPages);
      setBrands(prodRes.brands);
      setCategories(catList);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, brand, sort, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleArchive = async (product: AdminProduct) => {
    try {
      await archiveProduct(product.id);
      setFeedback(`Archived "${product.name}".`);
      void loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  const handleRestore = async (product: AdminProduct) => {
    try {
      await updateProduct(product.id, { isActive: true });
      setFeedback(`Restored "${product.name}".`);
      void loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#173B56]">
            Product Catalogue Management
          </h1>
          <p className="text-xs text-[#5E7688]">
            Manage medicines, pricing, categories, and visibility ({total} total)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/categories"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#173B56] hover:border-[#159ED1]"
          >
            <Tag className="h-3.5 w-3.5" />
            <span>Categories</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowCsv(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#173B56] bg-white px-3.5 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1189B6]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE8F0] bg-white p-4 text-xs sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738A9B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, generic, brand, SKU..."
            className="w-full rounded-lg border border-[#DCE8F0] py-2 pl-9 pr-3 text-xs"
          />
        </div>

        <select
          aria-label="Filter category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[#DCE8F0] px-3 py-2"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter brand"
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[#DCE8F0] px-3 py-2"
        >
          <option value="all">All Brands</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as ProductSortOption);
            setPage(1);
          }}
          className="rounded-lg border border-[#DCE8F0] px-3 py-2"
        >
          <option value="newest">Newest First</option>
          <option value="popular">Popular</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-[#36B879]/30 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#237A50]">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center text-sm text-[#5E7688]">
          Loading products...
        </div>
      ) : (
        <ProductTable
          products={products}
          onEdit={(p) => {
            setEditingProduct(p);
            setShowForm(true);
          }}
          onArchive={(p) => void handleArchive(p)}
          onRestore={(p) => void handleRestore(p)}
        />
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
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <ProductFormModal
          editingProduct={editingProduct}
          categories={categories}
          onClose={() => {
            setShowForm(false);
            setEditingProduct(null);
          }}
          onSaved={(saved, isEdit) => {
            setShowForm(false);
            setEditingProduct(null);
            setFeedback(
              isEdit
                ? `Updated "${saved.name}".`
                : `Created "${saved.name}".`
            );
            void loadData();
          }}
        />
      )}

      {showCsv && (
        <CsvImportModal
          onClose={() => setShowCsv(false)}
          onImported={() => void loadData()}
        />
      )}
    </div>
  );
}
