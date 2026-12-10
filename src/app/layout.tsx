import type { Metadata } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings, listCategories } from "@/lib/db/repositories";
import { StoreProvider } from "@/components/providers/StoreContext";
import { StorefrontChrome } from "@/components/layout/StorefrontChrome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kamal Medical Store | Online Pharmacy & Healthcare Essentials",
  description:
    "Kamal Medical Store — trusted online pharmacy for medicines, healthcare devices, vitamins, personal care, and wellness essentials in India.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, categories, user] = await Promise.all([
    getStoreSettings(),
    listCategories(),
    getCurrentUser(),
  ]);

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-white text-[#263746]">
        <StoreProvider>
          <StorefrontChrome
            settings={settings}
            categories={categories}
            userName={user?.name ?? null}
            userRole={user?.role ?? null}
          >
            {children}
          </StorefrontChrome>
        </StoreProvider>
      </body>
    </html>
  );
}
