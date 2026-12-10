"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { formatINR } from "@/lib/format";

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartRequiresPrescription,
    isCartDrawerOpen,
    closeCartDrawer,
    updateQuantity,
    removeFromCart,
  } = useStore();

  if (!isCartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#173B56]/40"
        onClick={closeCartDrawer}
      />
      <aside
        aria-label="Shopping Cart Drawer"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E3ECF2] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#159ED1]" />
            <h2 className="font-heading text-base font-bold text-[#173B56]">
              Your Cart ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCartDrawer}
            aria-label="Close cart"
            className="rounded-md p-1.5 text-[#5D7485] hover:bg-[#F4F8FA] hover:text-[#173B56]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-3 h-12 w-12 text-[#B8CEDC]" />
              <p className="font-heading text-base font-semibold text-[#173B56]">
                Your pharmacy cart is empty
              </p>
              <p className="mt-1 text-sm text-[#5E7688]">
                Browse medicines, healthcare essentials, and personal care items.
              </p>
              <Link
                href="/shop"
                onClick={closeCartDrawer}
                className="mt-5 rounded-md bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6]"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF4F8]">
              {cart.map((item) => (
                <li key={item.productId} className="flex gap-3.5 py-4">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-18 w-18 shrink-0 rounded-md border border-[#E8F0F5] bg-[#F4F8FA] object-contain p-1.5"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${item.slug}`}
                          onClick={closeCartDrawer}
                          className="text-sm font-medium text-[#173B56] hover:text-[#159ED1]"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          aria-label={`Remove ${item.name}`}
                          className="text-[#7D93A4] hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#647B8C]">{item.brand}</p>
                      {item.requiresPrescription && (
                        <span className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                          Rx Required
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded border border-[#DCE8F0]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="px-2 py-1 text-[#173B56] hover:bg-[#F4F8FA]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold text-[#173B56]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="px-2 py-1 text-[#173B56] hover:bg-[#F4F8FA]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#173B56]">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E3ECF2] bg-[#F4F8FA] p-5">
            {cartRequiresPrescription && (
              <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Prescription upload will be required at checkout for Rx items.
              </div>
            )}
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-[#4B6478]">Subtotal</span>
              <span className="font-heading text-lg font-bold text-[#173B56]">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/cart"
                onClick={closeCartDrawer}
                className="rounded-md border border-[#173B56] bg-white py-2.5 text-center text-sm font-semibold text-[#173B56] hover:bg-[#EEF4F8]"
              >
                View Cart
              </Link>
              <Link
                href="/checkout"
                onClick={closeCartDrawer}
                className="rounded-md bg-[#159ED1] py-2.5 text-center text-sm font-semibold text-white hover:bg-[#1189B6]"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
