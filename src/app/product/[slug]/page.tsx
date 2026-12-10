import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/lib/db/repositories";
import { ProductDetailClient } from "@/components/products/ProductDetailClient";
import { ProductCard } from "@/components/products/ProductCard";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const related = await getRelatedProducts(product.id, product.categoryId, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-[#5E7688]">
        <Link href="/" className="hover:text-[#159ED1]">
          Home
        </Link>
        <span className="mx-2">/</span>
        <Link href="/shop" className="hover:text-[#159ED1]">
          Shop
        </Link>
        <span className="mx-2">/</span>
        <Link
          href={`/shop?category=${product.categorySlug || "all"}`}
          className="hover:text-[#159ED1]"
        >
          {product.categoryName}
        </Link>
        <span className="mx-2">/</span>
        <span className="font-medium text-[#173B56]">{product.name}</span>
      </nav>

      <ProductDetailClient product={product} />

      {related.length > 0 && (
        <section className="mt-14 border-t border-[#E5EEF4] pt-10">
          <h2 className="mb-6 font-heading text-xl font-bold text-[#173B56]">
            Related Healthcare Products
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
