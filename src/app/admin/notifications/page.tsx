import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { listNotifications } from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { NotificationsAdminClient } from "@/components/admin/NotificationsAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const [{ admin, settings, unreadNotifications }, notifications] =
    await Promise.all([requireAdminOrRedirect(), listNotifications(150)]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Admin Notification Center"
      pageSubtitle="Real-time alerts for orders, customers, prescriptions, stock, and batch expiry"
    >
      <NotificationsAdminClient initialNotifications={notifications} />
    </AdminShell>
  );
}
