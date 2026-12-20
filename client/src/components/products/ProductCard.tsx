import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { useCart } from "../../hooks/useCart";
import { formatINR, getDiscountPercent } from "../../lib/format";
import type { Product } from "../../types/catalog";

export function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const discount = getDiscountPercent(product.mrp, product.price);
  const inStock = product.stock > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E5EEF4] bg-white transition-colors hover:border-[#159ED1]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F8FA]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full p-4">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
          {discount > 0 && (
            <span className="rounded bg-[#36B879] px-2 py-0.5 text-[10px] font-bold text-white">
              {discount}% OFF
            </span>
          )}
          {product.requiresPrescription && (
            <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              Rx Required
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <Link
            to={`/shop?category=${encodeURIComponent(product.categorySlug || "all")}`}
            className="truncate font-medium text-[#159ED1] hover:underline"
          >
            {product.categoryName || "Healthcare"}
          </Link>
          <span
            className={`shrink-0 font-semibold ${
              inStock ? "text-[#36B879]" : "text-[#647B8C]"
            }`}
          >
            {inStock ? "In Stock" : "Stock: 0"}
          </span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="line-clamp-2 min-h-[2.4rem] text-[13.5px] font-semibold leading-snug text-[#173B56] hover:text-[#159ED1]"
        >
          {product.name}
        </Link>

        <p className="mt-1 truncate text-xs text-[#647B8C]">{product.brand}</p>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-base font-bold text-[#173B56]">
            {formatINR(product.price)}
          </span>
          {discount > 0 && (
            <span className="text-xs text-[#8398A8] line-through">
              {formatINR(product.mrp)}
            </span>
          )}
        </div>

        <div className="mt-auto flex gap-2 pt-3">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => addToCart(product, 1)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#159ED1] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1189B6] disabled:cursor-not-allowed disabled:bg-[#DCE8F0] disabled:text-[#5E7688]"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>{inStock ? "Add" : "Out of Stock"}</span>
          </button>
          <Link
            to={`/products/${product.slug}`}
            className="flex items-center justify-center rounded-lg bg-[#EDF6FB] px-3 py-2 text-xs font-semibold text-[#173B56] transition-colors hover:bg-[#DCE8F0]"
          >
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}
