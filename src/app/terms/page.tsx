import { getStoreSettings } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const settings = await getStoreSettings();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-5">
      <h1 className="font-heading text-3xl font-bold text-[#173B56]">
        Terms &amp; Conditions
      </h1>
      <p className="text-sm leading-relaxed text-[#4F6779]">
        Orders placed through {settings.storeName} are subject to product
        availability and, where applicable, verification of a valid prescription
        from a registered medical practitioner.
      </p>
      <p className="text-sm leading-relaxed text-[#4F6779]">
        Product information shown on this website is for general reference only
        and is not a substitute for professional medical advice. Always verify
        actual product labels and consult a qualified doctor regarding usage.
      </p>
    </div>
  );
}
