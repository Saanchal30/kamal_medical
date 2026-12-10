"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  ExternalLink,
  FileCheck,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Tag,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type { StoreSettingsRecord, UserRecord } from "@/lib/types";

interface AdminShellProps {
  admin: UserRecord;
  settings: StoreSettingsRecord;
  unreadNotifications: number;
  pageTitle: string;
  pageSubtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AdminShell({
  admin,
  settings,
  unreadNotifications,
  pageTitle,
  pageSubtitle,
  actions,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  };

  const groups = [
    {
      title: "DASHBOARD",
      items: [
        { label: "Overview", href: "/admin/dashboard", icon: LayoutDashboard },
        { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
        { label: "Products", href: "/admin/products", icon: Package },
        { label: "Categories", href: "/admin/categories", icon: Tag },
        { label: "Inventory", href: "/admin/inventory", icon: Boxes },
        { label: "Prescriptions", href: "/admin/prescriptions", icon: FileCheck },
        { label: "Customers", href: "/admin/customers", icon: Users },
        {
          label: "Analytics & Reports",
          href: "/admin/analytics",
          icon: BarChart3,
        },
      ],
    },
    {
      title: "STORE MANAGEMENT",
      items: [
        { label: "Homepage", href: "/admin/homepage", icon: Home },
        { label: "Store Settings", href: "/admin/settings", icon: Settings },
      ],
    },
    {
      title: "SYSTEM",
      items: [
        {
          label: "Notifications",
          href: "/admin/notifications",
          icon: Bell,
          badge: unreadNotifications,
        },
        { label: "Admin Profile", href: "/admin/profile", icon: UserCog },
      ],
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0]">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5">
          <img
            src={settings.logoUrl || "/images/logo/kamal-logo.svg"}
            alt={settings.storeName}
            className="h-8 w-8 rounded-md object-contain"
          />
          <div className="leading-tight">
            <span className="block font-heading text-sm font-bold text-[#173B56]">
              {settings.storeName}
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#159ED1]">
              Pharmacy Admin
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-[#64748B] lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-[#788B9A]">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/admin/dashboard" &&
                    pathname?.startsWith(item.href));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-[#159ED1] font-semibold text-white"
                          : "text-[#173B56] hover:bg-[#F1F5F9]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {"badge" in item &&
                        typeof item.badge === "number" &&
                        item.badge > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              active
                                ? "bg-white text-[#159ED1]"
                                : "bg-red-600 text-white"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <div>
          <ul className="space-y-0.5">
            <li>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Logout</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <div className="border-t border-[#E2E8F0] p-4">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-center gap-1.5 rounded-md border border-[#DCE8F0] bg-[#F8FAFC] py-2 text-xs font-semibold text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>View Public Storefront</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F3F5F8] text-[#173B56]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#173B56]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-68 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="rounded-md border border-[#DCE8F0] p-1.5 text-[#173B56] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-heading text-lg font-bold text-[#173B56] sm:text-xl">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="text-xs text-[#647B8C]">{pageSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {actions}
            <Link
              href="/admin/notifications"
              aria-label="Notifications"
              className="relative rounded-md border border-[#E2E8F0] p-2 text-[#173B56] hover:bg-[#F8FAFC]"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            <Link
              href="/admin/profile"
              className="hidden items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#173B56] sm:flex"
            >
              <span>{admin.name}</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
