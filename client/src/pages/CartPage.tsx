import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { formatINR } from "../lib/format";

export function CartPage() {
  const { isAuthenticated } = useAuth();
  const {
    items,
    cartCount,
    cartSubtotal,
    updateQuantity,
    removeFromCart,
    clearCart,
    revalidateCart,
  } = useCart();
  const [validating, setValidating] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;
    setValidating(true);
    void revalidateCart().finally(() => setValidating(false));
    // Revalidate once when opening the cart page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasUnavailable = items.some(
    (item) => item.isAvailable === false || item.stock <= 0 || item.quantity > item.stock
  );

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center shadow-sm space-y-4">
        <ShoppingBag className="mx-auto h-10 w-10 text-[#159ED1]" />
        <h1 className="text-2xl font-bold text-[#173B56]">Your Cart is Empty</h1>
        <p className="text-sm text-[#4F6779]">
          Browse our verified pharmacy catalogue to add medicines and healthcare essentials.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 rounded-lg bg-[#159ED1] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6]"
        >
          <span>Browse Medicines</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#173B56]">
            Shopping Cart ({cartCount})
          </h1>
          <p className="mt-1 text-xs text-[#5E7688]">
            {validating
              ? "Checking live product availability and prices..."
              : "Product prices and stock are revalidated at checkout."}
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="text-xs font-semibold text-red-600 hover:underline"
        >
          Clear Cart
        </button>
      </div>

      {hasUnavailable && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            One or more items in your cart are unavailable or exceed current stock.
            Adjust quantities or remove unavailable items before checkout.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {items.map((item) => {
            const unavailable = item.isAvailable === false || item.stock <= 0;
            return (
              <div
                key={item.productId}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8F0] bg-white p-4 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <Link
                    to={`/products/${item.slug}`}
                    className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-1.5"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-contain"
                    />
                  </Link>
                  <div>
                    <Link
                      to={`/products/${item.slug}`}
                      className="text-sm font-bold text-[#173B56] hover:text-[#159ED1]"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-[#5E7688]">
                      {item.brand} • SKU: {item.sku}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="font-bold text-[#173B56]">
                        {formatINR(item.price)}
                      </span>
                      {item.mrp > item.price && (
                        <span className="text-[#8398A8] line-through">
                          {formatINR(item.mrp)}
                        </span>
                      )}
                    </div>
                    {unavailable ? (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        Currently unavailable / out of stock
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-[#36B879]">
                        {item.stock} units available
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center rounded-lg border border-[#DCE8F0]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="px-2.5 py-1.5 text-[#173B56] hover:bg-[#F4F8FA]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2rem] text-center text-xs font-bold text-[#173B56]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      disabled={unavailable || item.quantity >= item.stock}
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="px-2.5 py-1.5 text-[#173B56] hover:bg-[#F4F8FA] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-[4.5rem] text-right text-sm font-bold text-[#173B56]">
                    {formatINR(item.price * item.quantity)}
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeFromCart(item.productId)}
                    className="rounded-lg p-1.5 text-[#5E7688] hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="h-fit rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#173B56]">Order Summary</h2>
          <div className="space-y-2 text-xs text-[#4F6779]">
            <div className="flex justify-between">
              <span>Items ({cartCount})</span>
              <span className="font-semibold text-[#173B56]">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span>Calculated at checkout</span>
            </div>
          </div>
          <div className="border-t border-[#E5EEF4] pt-3 flex justify-between text-sm font-bold text-[#173B56]">
            <span>Estimated Subtotal</span>
            <span>{formatINR(cartSubtotal)}</span>
          </div>

          {isAuthenticated ? (
            hasUnavailable ? (
              <button
                type="button"
                disabled
                className="w-full rounded-lg bg-[#DCE8F0] px-4 py-2.5 text-xs font-semibold text-[#5E7688] cursor-not-allowed"
              >
                Resolve Unavailable Items to Checkout
              </button>
            ) : (
              <Link
                to="/checkout"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#159ED1] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6]"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )
          ) : (
            <Link
              to="/login"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#173B56] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#159ED1]"
            >
              <span>Sign In to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
