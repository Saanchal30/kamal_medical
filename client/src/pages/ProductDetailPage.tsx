import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ShieldCheck, ShoppingCart } from "lucide-react";
import { ProductCard } from "../components/products/ProductCard";
import { useCart } from "../hooks/useCart";
import { formatINR, getDiscountPercent } from "../lib/format";
import { extractApiErrorMessage } from "../services/api";
import { fetchProductBySlug } from "../services/products";
import type { Product } from "../types/catalog";

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  const [related, setRelated] = useState<Product[]>([]);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);

    fetchProductBySlug(slug)
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setRelated(data.related);
        setSelectedImage(data.product.imageUrl);
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
        Loading product details...
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center space-y-3">
        <h1 className="text-xl font-bold text-[#173B56]">Product not found</h1>
        <p className="text-sm text-[#5E7688]">
          {error || "The requested medicine is unavailable."}
        </p>
        <Link
          to="/shop"
          className="inline-block rounded-lg bg-[#159ED1] px-5 py-2.5 text-xs font-semibold text-white"
        >
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const discount = getDiscountPercent(product.mrp, product.price);
  const inStock = product.stock > 0;

  return (
    <div className="space-y-10">
      <nav aria-label="Breadcrumb" className="text-xs text-[#5E7688]">
        <Link to="/" className="hover:text-[#159ED1]">
          Home
        </Link>
        <span className="mx-2">/</span>
        <Link to="/shop" className="hover:text-[#159ED1]">
          Shop
        </Link>
        {product.categoryName && (
          <>
            <span className="mx-2">/</span>
            <Link
              to={`/shop?category=${encodeURIComponent(product.categorySlug || "all")}`}
              className="hover:text-[#159ED1]"
            >
              {product.categoryName}
            </Link>
          </>
        )}
        <span className="mx-2">/</span>
        <span className="font-semibold text-[#173B56]">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-[#DCE8F0] bg-white p-8">
            <img
              src={selectedImage || product.imageUrl}
              alt={product.name}
              className="h-full w-full object-contain"
            />
            {discount > 0 && (
              <span className="absolute left-4 top-4 rounded bg-[#36B879] px-2.5 py-1 text-xs font-bold text-white">
                Save {discount}%
              </span>
            )}
          </div>

          {product.galleryUrls.length > 1 && (
            <div className="flex flex-wrap gap-2.5">
              {product.galleryUrls.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setSelectedImage(url)}
                  className={`h-16 w-16 overflow-hidden rounded-lg border bg-white p-1.5 ${
                    selectedImage === url
                      ? "border-[#159ED1]"
                      : "border-[#DCE8F0]"
                  }`}
                >
                  <img
                    src={url}
                    alt={product.name}
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-[#5E7688]">
              <span className="font-semibold text-[#159ED1]">
                {product.categoryName || "Healthcare"}
              </span>
              <span>•</span>
              <span>Brand: {product.brand}</span>
              <span>•</span>
              <span>SKU: {product.sku}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#173B56] sm:text-3xl">
              {product.name}
            </h1>
          </div>

          {product.requiresPrescription && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Prescription Required (Rx Medicine)</p>
                <p className="mt-0.5 leading-relaxed text-amber-900">
                  This medicine requires a valid medical prescription verified by
                  our pharmacist before fulfillment.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#DCE8F0] bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-[#173B56]">
                  {formatINR(product.price)}
                </span>
                {discount > 0 && (
                  <>
                    <span className="text-sm text-[#7D93A4] line-through">
                      MRP {formatINR(product.mrp)}
                    </span>
                    <span className="rounded bg-[#EBF7F0] px-2 py-0.5 text-xs font-bold text-[#237A50]">
                      {discount}% OFF
                    </span>
                  </>
                )}
              </div>

              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  inStock ? "text-[#36B879]" : "text-[#5E7688]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {inStock
                  ? `In Stock (${product.stock})`
                  : "Stock managed in Inventory (0 available)"}
              </span>
            </div>

            {inStock && (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#E5EEF4] pt-4">
                <div className="flex items-center rounded-lg border border-[#DCE8F0]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-xs font-bold text-[#173B56] hover:bg-[#F4F8FA]"
                  >
                    -
                  </button>
                  <span className="min-w-[2.5rem] text-center text-xs font-bold text-[#173B56]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQty((q) => Math.min(product.stock, 100, q + 1))
                    }
                    className="px-3 py-2 text-xs font-bold text-[#173B56] hover:bg-[#F4F8FA]"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => addToCart(product, qty)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#159ED1] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1189B6]"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>Add to Cart</span>
                </button>
              </div>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#263746]">
            {product.description}
          </p>

          <div className="rounded-xl border border-[#DCE8F0] bg-white">
            <div className="border-b border-[#E5EEF4] px-5 py-3">
              <h2 className="text-sm font-bold text-[#173B56]">
                Product Information
              </h2>
            </div>
            <dl className="divide-y divide-[#EEF4F8] text-xs">
              <div className="grid grid-cols-3 px-5 py-3">
                <dt className="font-medium text-[#5E7688]">Brand</dt>
                <dd className="col-span-2 font-semibold text-[#173B56]">
                  {product.brand}
                </dd>
              </div>
              {product.genericName && (
                <div className="grid grid-cols-3 px-5 py-3">
                  <dt className="font-medium text-[#5E7688]">Generic Name</dt>
                  <dd className="col-span-2">{product.genericName}</dd>
                </div>
              )}
              {product.composition && (
                <div className="grid grid-cols-3 px-5 py-3">
                  <dt className="font-medium text-[#5E7688]">Composition</dt>
                  <dd className="col-span-2">{product.composition}</dd>
                </div>
              )}
              {product.dosageForm && (
                <div className="grid grid-cols-3 px-5 py-3">
                  <dt className="font-medium text-[#5E7688]">Dosage Form</dt>
                  <dd className="col-span-2">{product.dosageForm}</dd>
                </div>
              )}
              {product.packSize && (
                <div className="grid grid-cols-3 px-5 py-3">
                  <dt className="font-medium text-[#5E7688]">Pack Size</dt>
                  <dd className="col-span-2">{product.packSize}</dd>
                </div>
              )}
              <div className="grid grid-cols-3 px-5 py-3">
                <dt className="font-medium text-[#5E7688]">Safety Note</dt>
                <dd className="col-span-2 flex items-start gap-2 text-[#4F6779]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#36B879]" />
                  <span>
                    Always follow your physician&apos;s guidance and read physical
                    packaging before use.
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-[#DCE8F0] pt-8">
          <h2 className="mb-4 text-lg font-bold text-[#173B56]">
            Related Products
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
