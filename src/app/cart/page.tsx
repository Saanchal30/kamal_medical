"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { formatINR } from "@/lib/format";

export default function CartPage() {
  const {
    cart,
    cartSubtotal,
    cartRequiresPrescription,
    updateQuantity,
    removeFromCart,
  } = useStore();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-heading text-2xl font-bold text-[#173B56]">
        Shopping Cart
      </h1>

      {cart.length === 0 ? (
        <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-12 text-center">
          <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-[#A8C2D4]" />
          <h2 className="font-heading text-lg font-bold text-[#173B56]">
            Your cart is currently empty
          </h2>
          <p className="mt-1 text-sm text-[#5E7688]">
            Explore our medicines, supplements, and healthcare essentials.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#159ED1] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6]"
          >
            <span>Browse Pharmacy Store</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-xl border border-[#E5EEF4] bg-white">
              <div className="divide-y divide-[#EEF4F8]">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-20 w-20 shrink-0 rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] object-contain p-2"
                      />
                      <div>
                        <Link
                          href={`/product/${item.slug}`}
                          className="font-medium text-[#173B56] hover:text-[#159ED1]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-[#647B8C]">{item.brand}</p>
                        <p className="mt-1 text-sm font-bold text-[#173B56]">
                          {formatINR(item.price)}
                        </p>
                        {item.requiresPrescription && (
                          <span className="mt-1 inline-block rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Prescription Required (Rx)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="inline-flex items-center rounded-md border border-[#DCE8F0]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="px-2.5 py-1.5 text-[#173B56] hover:bg-[#F4F8FA]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-9 text-center text-sm font-semibold text-[#173B56]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="px-2.5 py-1.5 text-[#173B56] hover:bg-[#F4F8FA]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="min-w-[80px] text-right text-base font-bold text-[#173B56]">
                        {formatINR(item.price * item.quantity)}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded p-1.5 text-[#7D93A4] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] p-6 space-y-4">
              <h2 className="font-heading text-lg font-bold text-[#173B56]">
                Order Summary
              </h2>

              <div className="space-y-2 border-b border-[#DCE8F0] pb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#4F6779]">Subtotal</span>
                  <span className="font-semibold text-[#173B56]">
                    {formatINR(cartSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4F6779]">Delivery Charges</span>
                  <span className="text-xs font-medium text-[#5E7688]">
                    Calculated at checkout
                  </span>
                </div>
              </div>

              <div className="flex justify-between">
                <span className="font-heading text-base font-bold text-[#173B56]">
                  Estimated Total
                </span>
                <span className="font-heading text-xl font-extrabold text-[#173B56]">
                  {formatINR(cartSubtotal)}
                </span>
              </div>

              {cartRequiresPrescription && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  Your cart contains prescription-only medicines. Prescription
                  upload &amp; pharmacist verification will be required at
                  checkout.
                </div>
              )}

              <Link
                href="/checkout"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#159ED1] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1189B6]"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
