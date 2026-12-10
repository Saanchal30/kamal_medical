import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { AdminShell } from "@/components/admin/AdminShell";
import { SettingsAdminClient } from "@/components/admin/SettingsAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const { admin, settings, unreadNotifications } =
    await requireAdminOrRedirect();

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Store Settings"
      pageSubtitle="Configure store details, GSTIN, delivery charges, social links, and payment methods"
    >
      <SettingsAdminClient initialSettings={settings} />
    </AdminShell>
  );
}
