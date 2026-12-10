import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { listCategories } from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { CategoriesAdminClient } from "@/components/admin/CategoriesAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const [{ admin, settings, unreadNotifications }, categories] =
    await Promise.all([requireAdminOrRedirect(), listCategories(true)]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Category Management"
      pageSubtitle="Create, edit, organize, and toggle category visibility on the storefront"
    >
      <CategoriesAdminClient initialCategories={categories} />
    </AdminShell>
  );
}
