import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { CategoryManager } from "../components/admin/CategoryManager";
import { extractApiErrorMessage } from "../services/api";
import { fetchCategories } from "../services/categories";
import type { Category } from "../types/catalog";

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCategories(true)
      .then(setCategories)
      .catch((err) => setError(extractApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#159ED1] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Products</span>
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-[#173B56]">
            Category Management
          </h1>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center text-sm text-[#5E7688]">
          Loading categories...
        </div>
      ) : (
        <CategoryManager
          categories={categories}
          onCategoriesChange={setCategories}
        />
      )}
    </div>
  );
}
