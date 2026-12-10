import { requireAdminOrRedirect } from "@/lib/admin-guard";
import {
  listCategories,
  listProducts,
  listSuppliers,
} from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductsAdminClient } from "@/components/admin/ProductsAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [{ admin, settings, unreadNotifications }, prodRes, categories, suppliers] =
    await Promise.all([
      requireAdminOrRedirect(),
      listProducts({ includeInactive: true, limit: 1000 }),
      listCategories(true),
      listSuppliers(),
    ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Product Management"
      pageSubtitle="Add medicines, manage pricing/GST, visibility, and bulk CSV import/export"
    >
      <ProductsAdminClient
        initialProducts={prodRes.products}
        categories={categories}
        suppliers={suppliers}
      />
    </AdminShell>
  );
}
