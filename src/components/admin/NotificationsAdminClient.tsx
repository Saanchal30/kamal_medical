"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { formatDateIndia } from "@/lib/format";
import type { NotificationRecord } from "@/lib/types";

export function NotificationsAdminClient({
  initialNotifications,
}: {
  initialNotifications: NotificationRecord[];
}) {
  const [notifications, setNotifications] = useState(initialNotifications);

  useEffect(() => {
    // Sync daily low-stock / out-of-stock / expiry notifications on visit
    fetch("/api/admin/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.notifications) setNotifications(data.notifications);
      });
  }, []);

  const markRead = async (id: string, isRead: boolean) => {
    const res = await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isRead }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications);
    }
  };

  const markAllRead = async () => {
    const res = await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-5 py-3.5">
        <p className="text-xs font-semibold text-[#173B56]">
          Unread Alerts:{" "}
          <span className="text-red-600">
            {notifications.filter((n) => !n.isRead).length}
          </span>
        </p>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE8F0] px-3 py-1.5 text-xs font-semibold text-[#173B56] hover:bg-[#F8FAFC]"
        >
          <CheckCheck className="h-4 w-4 text-[#36B879]" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        {notifications.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#647B8C]">
            <Bell className="mx-auto mb-2 h-8 w-8 text-[#B6CBD9]" />
            No alerts or notifications at this time.
          </div>
        ) : (
          <ul className="divide-y divide-[#EDF2F7]">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`flex flex-wrap items-center justify-between gap-3 py-3.5 px-3 rounded-lg ${
                  n.isRead ? "bg-white" : "bg-[#EDF6FB]/60"
                }`}
              >
                <div className="space-y-0.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        n.type === "EXPIRED" ||
                        n.type === "OUT_OF_STOCK" ||
                        n.type === "ORDER_CANCELLED"
                          ? "bg-red-100 text-red-700"
                          : n.type === "LOW_STOCK" || n.type === "EXPIRING_SOON"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#EBF7F0] text-[#258958]"
                      }`}
                    >
                      {n.type.replace(/_/g, " ")}
                    </span>
                    <span className="font-bold text-[#173B56]">{n.title}</span>
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-[#159ED1]" />
                    )}
                  </div>
                  <p className="text-[#4F6779]">{n.message}</p>
                  <p className="text-[11px] text-[#647B8C]">
                    {formatDateIndia(n.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {n.linkUrl && (
                    <Link
                      href={n.linkUrl}
                      className="rounded border border-[#DCE8F0] px-2.5 py-1 font-semibold text-[#159ED1] hover:bg-white"
                    >
                      Open
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => markRead(n.id, !n.isRead)}
                    className="rounded border border-[#DCE8F0] px-2.5 py-1 font-semibold text-[#173B56] hover:bg-white"
                  >
                    {n.isRead ? "Mark Unread" : "Mark Read"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
