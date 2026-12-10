import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/admin-guard";
import { getOrderById } from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { OrderDetailClient } from "@/components/admin/OrderDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ admin, settings, unreadNotifications }, order] = await Promise.all([
    requireAdminOrRedirect(),
    getOrderById(id),
  ]);

  if (!order) notFound();

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle={`Order #${order.orderNumber}`}
      pageSubtitle="Order inspection, status workflow, and invoice"
    >
      <OrderDetailClient initialOrder={order} settings={settings} />
    </AdminShell>
  );
}
