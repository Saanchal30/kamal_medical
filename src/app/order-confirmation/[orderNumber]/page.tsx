import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, FileCheck2 } from "lucide-react";
import { getOrderByNumber } from "@/lib/db/repositories";
import { formatDateIndia, formatINR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const order = await getOrderByNumber(orderNumber);

  if (!order) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-[#DCE8F0] bg-white p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-4 flex h-14 w-14 items-center justify-center rounded-full ${
              order.requiresPrescription
                ? "bg-amber-50 text-amber-700"
                : "bg-[#E9F7F0] text-[#36B879]"
            }`}
          >
            {order.requiresPrescription ? (
              <Clock className="h-8 w-8" />
            ) : (
              <CheckCircle2 className="h-8 w-8" />
            )}
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
            Order Reference #{order.orderNumber}
          </span>
          <h1 className="mt-1 font-heading text-2xl font-bold text-[#173B56]">
            {order.requiresPrescription
              ? "Order Received — Pending Prescription Verification"
              : "Thank You! Your Order is Confirmed"}
          </h1>
          <p className="mt-2 max-w-lg text-sm text-[#4F6779]">
            {order.requiresPrescription
              ? "Our pharmacy team is reviewing your uploaded prescription. Your order will be confirmed and processed once verified."
              : "Kamal Medical Store has received your order and will prepare it shortly."}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-[#5E7688]">Customer</p>
            <p className="font-semibold text-[#173B56]">
              {order.customerName}
            </p>
            <p className="text-xs text-[#4F6779]">{order.customerPhone}</p>
            <p className="text-xs text-[#4F6779]">{order.customerEmail}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#5E7688]">
              Delivery Address
            </p>
            <p className="text-xs leading-relaxed text-[#263746]">
              {order.address}, {order.city}, {order.state} - {order.pincode}
            </p>
            <p className="mt-1 text-xs font-medium text-[#173B56]">
              Payment: {order.paymentMethod.replace(/_/g, " ")} •{" "}
              {formatDateIndia(order.createdAt)}
            </p>
          </div>
        </div>

        {order.requiresPrescription && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            <FileCheck2 className="h-4.5 w-4.5 shrink-0" />
            <span>
              Prescription Status:{" "}
              <strong>{order.prescriptionStatus.replace(/_/g, " ")}</strong>
            </span>
          </div>
        )}

        <div className="mt-6">
          <h2 className="mb-3 font-heading text-sm font-bold text-[#173B56]">
            Ordered Items
          </h2>
          <div className="divide-y divide-[#EEF4F8] rounded-lg border border-[#E5EEF4]">
            {order.items?.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-[#173B56]">
                    {item.productName}
                  </p>
                  <p className="text-xs text-[#5E7688]">
                    SKU: {item.productSku} • Qty: {item.quantity}
                  </p>
                </div>
                <span className="font-bold text-[#173B56]">
                  {formatINR(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-[#4F6779]">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#4F6779]">
              <span>Delivery Fee</span>
              <span>
                {order.deliveryFee === 0
                  ? "Free"
                  : formatINR(order.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E5EEF4] pt-2 font-heading text-base font-bold text-[#173B56]">
              <span>Total Amount</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/shop"
            className="rounded-md bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6]"
          >
            Continue Shopping
          </Link>
          <Link
            href="/account"
            className="rounded-md border border-[#173B56] px-5 py-2.5 text-sm font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
          >
            View My Orders
          </Link>
        </div>
      </div>
    </div>
  );
}
