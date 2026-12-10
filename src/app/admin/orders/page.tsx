import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { listAllOrders } from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { OrdersListClient } from "@/components/admin/OrdersListClient";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [{ admin, settings, unreadNotifications }, orders] = await Promise.all([
    requireAdminOrRedirect(),
    listAllOrders(),
  ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Order Management"
      pageSubtitle="Inspect, verify prescriptions, update status, and print invoices"
    >
      <OrdersListClient initialOrders={orders} />
    </AdminShell>
  );
}
