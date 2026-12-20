import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Store, Truck } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { formatINR } from "../lib/format";
import { extractApiErrorMessage } from "../services/api";
import { createOrder, fetchPublicSettings } from "../services/orders";
import type { OrderPaymentMethod, StoreSettings } from "../types/order";

export function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, cartSubtotal, clearCart, revalidateCart } = useCart();

  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);

  const [customerName, setCustomerName] = useState(user?.name ?? "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? "");
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? "");
  const [address, setAddress] = useState(user?.address ?? "");
  const [city, setCity] = useState(user?.city ?? "");
  const [stateName, setStateName] = useState(user?.state ?? "");
  const [pincode, setPincode] = useState(user?.pincode ?? "");
  const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>("COD");
  const [notes, setNotes] = useState("");

  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingInit(true);
    Promise.all([fetchPublicSettings(), revalidateCart()])
      .then(([loadedSettings]) => {
        if (!active) return;
        setSettings(loadedSettings);
        if (!loadedSettings.codEnabled && loadedSettings.storePickupEnabled) {
          setPaymentMethod("STORE_PICKUP");
        }
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasUnavailable = items.some(
    (item) => item.isAvailable === false || item.stock <= 0 || item.quantity > item.stock
  );

  const deliveryFee = useMemo(() => {
    if (!settings) return 0;
    if (paymentMethod === "STORE_PICKUP") return 0;
    if (
      settings.freeDeliveryThreshold > 0 &&
      cartSubtotal >= settings.freeDeliveryThreshold
    ) {
      return 0;
    }
    return settings.deliveryFee;
  }, [cartSubtotal, paymentMethod, settings]);

  const totalAmount = useMemo(
    () => Math.round((cartSubtotal + deliveryFee + Number.EPSILON) * 100) / 100,
    [cartSubtotal, deliveryFee]
  );

  const belowMinOrder =
    settings !== null &&
    settings.minOrderValue > 0 &&
    cartSubtotal < settings.minOrderValue;

  const noPaymentEnabled =
    settings !== null && !settings.codEnabled && !settings.storePickupEnabled;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || items.length === 0 || hasUnavailable || belowMinOrder) return;
    setError(null);

    if (paymentMethod === "COD") {
      if (address.trim().length < 5 || city.trim().length < 2 || stateName.trim().length < 2 || pincode.trim().length < 4) {
        setError("Please fill in your complete delivery address for Cash on Delivery.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await createOrder(
        {
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          address: paymentMethod === "COD" ? address.trim() : null,
          city: paymentMethod === "COD" ? city.trim() : null,
          state: paymentMethod === "COD" ? stateName.trim() : null,
          pincode: paymentMethod === "COD" ? pincode.trim() : null,
          paymentMethod,
          notes: notes.trim() || null,
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        },
        idempotencyKey
      );
      clearCart();
      navigate(`/orders/${res.order.id}?placed=1`);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center text-sm text-[#5E7688]">
        Preparing checkout and verifying store settings...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-12 text-center space-y-3">
        <h1 className="text-xl font-bold text-[#173B56]">Your cart is empty</h1>
        <p className="text-sm text-[#4F6779]">
          Add medicines from the storefront before checking out.
        </p>
        <Link
          to="/shop"
          className="inline-block rounded-lg bg-[#159ED1] px-5 py-2.5 text-xs font-semibold text-white"
        >
          Browse Catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#173B56]">Checkout</h1>
        <p className="mt-1 text-xs text-[#5E7688]">
          All item prices, GST, and delivery fees are verified and finalized on the server.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {(hasUnavailable || belowMinOrder || noPaymentEnabled) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-1">
            {hasUnavailable && (
              <p>Some items in your cart are out of stock. Return to cart to update them.</p>
            )}
            {belowMinOrder && settings && (
              <p>
                Minimum order value is {formatINR(settings.minOrderValue)}. Add{" "}
                {formatINR(settings.minOrderValue - cartSubtotal)} more to place your order.
              </p>
            )}
            {noPaymentEnabled && (
              <p>Orders are temporarily paused by the store.</p>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Contact Details */}
          <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-[#173B56]">Contact Information</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#173B56]">
                  Full Name *
                </label>
                <input
                  required
                  minLength={2}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#173B56]">
                  Phone Number *
                </label>
                <input
                  required
                  minLength={8}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#173B56]">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Payment / Fulfillment Method */}
          <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-[#173B56]">
              Delivery &amp; Payment Method
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <button
                type="button"
                disabled={!settings?.codEnabled}
                onClick={() => setPaymentMethod("COD")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === "COD"
                    ? "border-[#159ED1] bg-[#EDF6FB]"
                    : "border-[#DCE8F0] hover:border-[#159ED1]"
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <Truck className="mt-0.5 h-5 w-5 text-[#159ED1]" />
                <div>
                  <p className="font-bold text-[#173B56]">Cash on Delivery (COD)</p>
                  <p className="mt-0.5 text-[#4F6779]">
                    {settings?.codEnabled
                      ? "Pay in cash upon home delivery."
                      : "Currently disabled."}
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={!settings?.storePickupEnabled}
                onClick={() => setPaymentMethod("STORE_PICKUP")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === "STORE_PICKUP"
                    ? "border-[#159ED1] bg-[#EDF6FB]"
                    : "border-[#DCE8F0] hover:border-[#159ED1]"
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <Store className="mt-0.5 h-5 w-5 text-[#36B879]" />
                <div>
                  <p className="font-bold text-[#173B56]">Store Pickup</p>
                  <p className="mt-0.5 text-[#4F6779]">
                    {settings?.storePickupEnabled
                      ? "Pick up & pay at Kamal Medical counter (₹0 delivery)."
                      : "Currently disabled."}
                  </p>
                </div>
              </button>
            </div>

            {paymentMethod === "COD" && (
              <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 text-xs">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[#173B56]">
                    Delivery Address *
                  </label>
                  <input
                    required
                    minLength={5}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat no, Street, Landmark"
                    className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#173B56]">
                    City *
                  </label>
                  <input
                    required
                    minLength={2}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#173B56]">
                    State *
                  </label>
                  <input
                    required
                    minLength={2}
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#173B56]">
                    Pincode *
                  </label>
                  <input
                    required
                    minLength={4}
                    maxLength={12}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="pt-2 text-xs">
              <label className="mb-1 block font-semibold text-[#173B56]">
                Order Notes (Optional)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any delivery instructions..."
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <div className="h-fit rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#173B56]">Order Summary</h2>
          <div className="divide-y divide-[#E5EEF4] text-xs">
            {items.map((item) => (
              <div key={item.productId} className="flex justify-between py-2 gap-2">
                <span className="text-[#4F6779]">
                  {item.name} × {item.quantity}
                </span>
                <span className="font-semibold text-[#173B56]">
                  {formatINR(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-[#E5EEF4] pt-3 text-xs text-[#4F6779]">
            <div className="flex justify-between">
              <span>Subtotal (incl. GST)</span>
              <span className="font-semibold text-[#173B56]">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span className="font-semibold text-[#173B56]">
                {deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)}
              </span>
            </div>
            {settings &&
              paymentMethod === "COD" &&
              settings.freeDeliveryThreshold > 0 &&
              cartSubtotal < settings.freeDeliveryThreshold && (
                <p className="rounded-lg bg-[#EDF6FB] px-3 py-2 text-[11px] text-[#173B56]">
                  Add {formatINR(settings.freeDeliveryThreshold - cartSubtotal)} more for free delivery!
                </p>
              )}
          </div>

          <div className="flex justify-between border-t border-[#E5EEF4] pt-3 text-base font-extrabold text-[#173B56]">
            <span>Total Payable</span>
            <span>{formatINR(totalAmount)}</span>
          </div>

          <button
            type="submit"
            disabled={
              submitting || hasUnavailable || belowMinOrder || noPaymentEnabled
            }
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#36B879] px-4 py-3 text-xs font-bold text-white hover:bg-[#2CA36A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{submitting ? "Placing Order..." : "Place Order"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
