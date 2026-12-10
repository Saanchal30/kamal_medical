import { getStoreSettings } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export default async function ReturnPolicyPage() {
  const settings = await getStoreSettings();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-5">
      <h1 className="font-heading text-3xl font-bold text-[#173B56]">
        Return &amp; Refund Policy
      </h1>
      <p className="text-sm leading-relaxed text-[#4F6779]">
        At {settings.storeName}, if you receive a damaged, expired, or incorrect
        item, please contact our pharmacy desk at {settings.phone} or{" "}
        {settings.email} with your order number so we can assist you promptly.
      </p>
      <p className="text-sm leading-relaxed text-[#4F6779]">
        Please note that opened or temperature-sensitive medicines and personal
        hygiene items may not be eligible for return once unsealed, unless
        damaged or incorrect upon delivery.
      </p>
    </div>
  );
}
