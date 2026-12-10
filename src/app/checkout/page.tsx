import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/db/repositories";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [settings, user] = await Promise.all([
    getStoreSettings(),
    getCurrentUser(),
  ]);

  return <CheckoutClient settings={settings} user={user} />;
}
