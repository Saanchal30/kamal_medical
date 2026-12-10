import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { listAuditLogs } from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminProfileClient } from "@/components/admin/AdminProfileClient";

export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const [{ admin, settings, unreadNotifications }, auditLogs] =
    await Promise.all([requireAdminOrRedirect(), listAuditLogs(100)]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Admin Profile & Security"
      pageSubtitle="Manage administrator credentials and review system audit logs"
    >
      <AdminProfileClient admin={admin} auditLogs={auditLogs} />
    </AdminShell>
  );
}
