import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/db/repositories";
import { UploadPrescriptionClient } from "@/components/prescriptions/UploadPrescriptionClient";

export const dynamic = "force-dynamic";

export default async function UploadPrescriptionPage() {
  const [settings, user] = await Promise.all([
    getStoreSettings(),
    getCurrentUser(),
  ]);

  return <UploadPrescriptionClient settings={settings} user={user} />;
}
