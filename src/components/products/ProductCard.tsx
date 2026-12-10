"use client";

import Link from "next/link";
import { Heart, ShoppingCart } from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { formatINR, getDiscountPercent } from "@/lib/format";
import type { ProductRecord } from "@/lib/types";

export function ProductCard({ product }: { product: ProductRecord }) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const wishlisted = isWishlisted(product.id);
  const discount = getDiscountPercent(product.mrp, product.price);
  const inStock = product.stock > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-[#E5EEF4] bg-white transition-colors hover:border-[#B6D6E8]">
      {/* Image area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F8FA]">
        <Link
          href={`/product/${product.slug}`}
          className="block h-full w-full p-4"
        >
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Top-left badges */}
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

        {/* Wishlist Icon */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={
            wishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
            wishlisted
              ? "border-[#36B879] bg-[#36B879] text-white"
              : "border-[#DCE8F0] bg-white text-[#5D7485] hover:border-[#159ED1] hover:text-[#159ED1]"
          }`}
        >
          <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
        </button>
      </div>

      {/* Product info */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <Link
            href={`/shop?category=${product.categorySlug || "all"}`}
            className="truncate font-medium text-[#159ED1] hover:underline"
          >
            {product.categoryName || "Healthcare"}
          </Link>
          <span
            className={`shrink-0 font-semibold ${
              inStock ? "text-[#36B879]" : "text-red-600"
            }`}
          >
            {inStock ? "In Stock" : "Out of Stock"}
          </span>
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="line-clamp-2 min-h-[2.4rem] text-[13.5px] font-medium leading-snug text-[#173B56] hover:text-[#159ED1]"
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

        <div className="mt-auto pt-3">
          {product.requiresPrescription ? (
            <Link
              href={`/product/${product.slug}`}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
            >
              <span>Rx Upload &amp; Order</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product, 1)}
              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#EDF6FB] px-3 py-2 text-xs font-semibold text-[#173B56] transition-colors hover:bg-[#159ED1] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>{inStock ? "Add to Cart" : "Out of Stock"}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
