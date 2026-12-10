import { requireAdminOrRedirect } from "@/lib/admin-guard";
import {
  listInventoryTransactions,
  listProductBatches,
  listProducts,
  listSuppliers,
} from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { InventoryAdminClient } from "@/components/admin/InventoryAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  const [
    { admin, settings, unreadNotifications },
    prodRes,
    batches,
    suppliers,
    transactions,
  ] = await Promise.all([
    requireAdminOrRedirect(),
    listProducts({ includeInactive: true, limit: 1000 }),
    listProductBatches(),
    listSuppliers(),
    listInventoryTransactions(150),
  ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Inventory & Batch Management"
      pageSubtitle="Track batch expiry dates, stock-in records, suppliers, and audit-logged adjustments"
    >
      <InventoryAdminClient
        initialProducts={prodRes.products}
        initialBatches={batches}
        initialSuppliers={suppliers}
        initialTransactions={transactions}
      />
    </AdminShell>
  );
}
