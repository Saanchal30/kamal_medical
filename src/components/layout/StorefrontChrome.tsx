"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";
import type { CategoryRecord, StoreSettingsRecord } from "@/lib/types";

export function StorefrontChrome({
  settings,
  categories,
  userName,
  userRole,
  children,
}: {
  settings: StoreSettingsRecord;
  categories: CategoryRecord[];
  userName: string | null;
  userRole: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");

  if (isAdminRoute) {
    return <main className="min-h-screen flex-1">{children}</main>;
  }

  return (
    <>
      <SiteHeader
        settings={settings}
        categories={categories}
        userName={userName}
        userRole={userRole}
      />
      <CartDrawer />
      <main className="flex-1">{children}</main>
      <SiteFooter settings={settings} />
      <FloatingWhatsApp
        whatsappNumber={settings.whatsappNumber}
        storeName={settings.storeName}
      />
    </>
  );
}
