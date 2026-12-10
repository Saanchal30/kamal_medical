"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { ProductCard } from "@/components/products/ProductCard";
import type { ProductRecord } from "@/lib/types";

export default function WishlistPage() {
  const { wishlistIds } = useStore();
  const [allProducts, setAllProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/products?limit=200")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.products)) setAllProducts(data.products);
      })
      .finally(() => setLoading(false));
  }, []);

  const savedProducts = allProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-heading text-2xl font-bold text-[#173B56]">
        My Wishlist
      </h1>

      {loading ? (
        <p className="text-sm text-[#5E7688]">Loading saved products...</p>
      ) : savedProducts.length === 0 ? (
        <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-12 text-center">
          <Heart className="mx-auto mb-3 h-11 w-11 text-[#A8C2D4]" />
          <h2 className="font-heading text-lg font-bold text-[#173B56]">
            No items saved in your wishlist
          </h2>
          <p className="mt-1 text-sm text-[#5E7688]">
            Tap the heart icon on any product to keep track of it here.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-block rounded-md bg-[#159ED1] px-6 py-2.5 text-sm font-semibold text-white"
          >
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
