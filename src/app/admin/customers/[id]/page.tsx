import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/admin-guard";
import {
  listCustomerSummaries,
  listOrdersForUser,
} from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { CustomerDetailClient } from "@/components/admin/CustomerDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ admin, settings, unreadNotifications }, summaries, orders] =
    await Promise.all([
      requireAdminOrRedirect(),
      listCustomerSummaries(),
      listOrdersForUser(id),
    ]);

  const customer = summaries.find((c) => c.id === id);
  if (!customer) notFound();

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle={`Customer: ${customer.name}`}
      pageSubtitle={customer.email}
    >
      <CustomerDetailClient initialCustomer={customer} orders={orders} />
    </AdminShell>
  );
}
