import { Archive, Edit3, RotateCcw } from "lucide-react";
import { formatINR } from "../../lib/format";
import type { AdminProduct } from "../../types/catalog";

export function ProductTable({
  products,
  onEdit,
  onArchive,
  onRestore,
}: {
  products: AdminProduct[];
  onEdit: (product: AdminProduct) => void;
  onArchive: (product: AdminProduct) => void;
  onRestore: (product: AdminProduct) => void;
}) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center text-sm text-[#5E7688]">
        No products match the current filters.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#DCE8F0] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5EEF4] bg-[#F4F8FA] text-[#5E7688]">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Purchase</th>
              <th className="px-4 py-3">MRP / Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF4F8]">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-[#F9FCFE]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="h-10 w-10 rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] object-contain p-1"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#173B56]">{p.name}</p>
                      <p className="text-[11px] text-[#647B8C]">
                        {p.brand}
                        {p.requiresPrescription ? " • Rx" : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-[#4F6779]">{p.sku}</td>
                <td className="px-4 py-3 text-[#4F6779]">
                  {p.categoryName || "—"}
                </td>
                <td className="px-4 py-3 text-[#4F6779]">
                  {p.purchasePrice !== null ? formatINR(p.purchasePrice) : "—"}
                </td>
                <td className="px-4 py-3">
                  <span className="font-bold text-[#173B56]">
                    {formatINR(p.price)}
                  </span>{" "}
                  <span className="text-[#8398A8] line-through">
                    {formatINR(p.mrp)}
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold text-[#173B56]">
                  {p.stock}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      p.isActive
                        ? "bg-[#EBF7F0] text-[#237A50]"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {p.isActive ? "ACTIVE" : "ARCHIVED"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-2.5 py-1.5 font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    {p.isActive ? (
                      <button
                        type="button"
                        onClick={() => onArchive(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Archive</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRestore(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#36B879]/40 px-2.5 py-1.5 font-semibold text-[#237A50] hover:bg-[#EBF7F0]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restore</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
