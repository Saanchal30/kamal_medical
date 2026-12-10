import { requireAdminOrRedirect } from "@/lib/admin-guard";
import {
  listAllOrders,
  listPrescriptions,
  listProducts,
} from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { PrescriptionsAdminClient } from "@/components/admin/PrescriptionsAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPrescriptionsPage() {
  const [
    { admin, settings, unreadNotifications },
    prescriptions,
    orders,
    prodRes,
  ] = await Promise.all([
    requireAdminOrRedirect(),
    listPrescriptions(),
    listAllOrders(),
    listProducts({ includeInactive: false, limit: 1000 }),
  ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Prescription & Receipt Management"
      pageSubtitle="Inspect uploaded doctor receipts, pack medicines into orders, and verify Rx submissions"
    >
      <PrescriptionsAdminClient
        initialPrescriptions={prescriptions}
        orders={orders}
        products={prodRes.products}
      />
    </AdminShell>
  );
}
