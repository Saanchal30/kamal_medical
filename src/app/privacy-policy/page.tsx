import { getStoreSettings } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export default async function PrivacyPolicyPage() {
  const settings = await getStoreSettings();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-5">
      <h1 className="font-heading text-3xl font-bold text-[#173B56]">
        Privacy Policy
      </h1>
      <p className="text-sm leading-relaxed text-[#4F6779]">
        {settings.storeName} respects your privacy and handles customer
        information, contact details, delivery addresses, and uploaded
        prescriptions strictly for order verification, fulfillment, and customer
        assistance.
      </p>
      <p className="text-sm leading-relaxed text-[#4F6779]">
        Uploaded medical prescriptions are reviewed solely by authorized store
        personnel for verifying prescription-only medicine orders. For questions
        about your data, please contact us at {settings.email}.
      </p>
    </div>
  );
}
