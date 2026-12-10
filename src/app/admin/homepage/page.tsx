import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { listBanners, listProducts } from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { HomepageAdminClient } from "@/components/admin/HomepageAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminHomepagePage() {
  const [{ admin, settings, unreadNotifications }, banners, prodRes] =
    await Promise.all([
      requireAdminOrRedirect(),
      listBanners(true),
      listProducts({ includeInactive: true, limit: 200 }),
    ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Homepage Management"
      pageSubtitle="Update hero copy, owner/store photos, promotional banners, and section visibility"
    >
      <HomepageAdminClient
        initialSettings={settings}
        initialBanners={banners}
        initialProducts={prodRes.products}
      />
    </AdminShell>
  );
}
