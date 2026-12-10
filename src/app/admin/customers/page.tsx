import { requireAdminOrRedirect } from "@/lib/admin-guard";
import {
  listContactMessages,
  listCustomerSummaries,
} from "@/lib/db/repositories";
import { AdminShell } from "@/components/admin/AdminShell";
import { CustomersAdminClient } from "@/components/admin/CustomersAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const [{ admin, settings, unreadNotifications }, customers, messages] =
    await Promise.all([
      requireAdminOrRedirect(),
      listCustomerSummaries(),
      listContactMessages(),
    ]);

  return (
    <AdminShell
      admin={admin}
      settings={settings}
      unreadNotifications={unreadNotifications}
      pageTitle="Customer Management"
      pageSubtitle="View customer profiles, spending totals, order history, and enquiries"
    >
      <CustomersAdminClient initialCustomers={customers} messages={messages} />
    </AdminShell>
  );
}
