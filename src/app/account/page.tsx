import { getCurrentUser } from "@/lib/auth";
import { listOrdersForUser } from "@/lib/db/repositories";
import { AccountClient } from "@/components/account/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getCurrentUser();
  const orders = user ? await listOrdersForUser(user.id) : [];

  return <AccountClient initialUser={user} initialOrders={orders} />;
}
