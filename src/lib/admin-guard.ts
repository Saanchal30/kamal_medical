import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { getStoreSettings, listNotifications } from "./db/repositories";
import type { StoreSettingsRecord, UserRecord } from "./types";

export async function requireAdminOrRedirect(): Promise<{
  admin: UserRecord;
  settings: StoreSettingsRecord;
  unreadNotifications: number;
}> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/admin/login");
  }
  const [settings, notifications] = await Promise.all([
    getStoreSettings(),
    listNotifications(100),
  ]);
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  return { admin: user, settings, unreadNotifications };
}
