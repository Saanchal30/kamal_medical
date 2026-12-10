import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { getDashboardAnalytics } from "@/lib/db/analytics";
import {
  listAllOrders,
  listCustomers,
  listPrescriptions,
  listProductBatches,
  listProducts,
  todayISODate,
} from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { DashboardOverviewClient } from "@/components/admin/DashboardOverviewClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const { admin, settings, unreadNotifications } =
    await requireAdminOrRedirect();

  const [analytics, orders, prodRes, batches, prescriptions, users] =
    await Promise.all([
      getDashboardAnalytics({ range: "30d" }),
      listAllOrders(),
      listProducts({ includeInactive: true, limit: 1000 }),
      listProductBatches(),
      listPrescriptions(),
      listCustomers(),
    ]);

  const lowStockProducts = prodRes.products.filter(
    (p) => p.isActive && p.stock <= p.minStockAlert
  );
  const todayStr = todayISODate();
  const in60 = new Date(Date.now() + 60 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);
  const expiringBatches = batches.filter(
    (b) => b.isActive && b.quantityAvailable > 0 && b.expiryDate <= in60
  );
  const pendingPrescriptions = prescriptions.filter(
    (p) => p.status === "PENDING_VERIFICATION"
  );
  const recentCustomers = users.filter((u) => u.role === "CUSTOMER");

  // Trigger expiry/stock notification check cleanly if needed
  void todayStr;

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Business Overview"
      pageSubtitle="Real-time pharmacy sales, inventory, and prescription status"
    >
      <DashboardOverviewClient
        initialAnalytics={analytics}
        recentOrders={orders}
        lowStockProducts={lowStockProducts}
        expiringBatches={expiringBatches}
        pendingPrescriptions={pendingPrescriptions}
        recentCustomers={recentCustomers}
      />
    </AdminShell>
  );
}
