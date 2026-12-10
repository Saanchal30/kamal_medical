import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { getDashboardAnalytics } from "@/lib/db/analytics";
import { AdminShell } from "@/components/admin/AdminShell";
import { AnalyticsReportsClient } from "@/components/admin/AnalyticsReportsClient";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const [{ admin, settings, unreadNotifications }, analytics] =
    await Promise.all([
      requireAdminOrRedirect(),
      getDashboardAnalytics({ range: "30d" }),
    ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Analytics & Financial Reports"
      pageSubtitle="Gross & net sales, tax/GST, refunds, profit, and CSV/Excel exports"
    >
      <AnalyticsReportsClient initialAnalytics={analytics} />
    </AdminShell>
  );
}
