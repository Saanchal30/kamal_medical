"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/products/ProductCard";
import type { ProductRecord } from "@/lib/types";

interface TabDef {
  id: string;
  label: string;
  href: string;
}

const TABS: TabDef[] = [
  { id: "popular", label: "Popular Products", href: "/shop?sort=popular" },
  { id: "bestsellers", label: "Best Sellers", href: "/shop?sort=popular" },
  { id: "medicines", label: "Medicines", href: "/shop?category=medicines" },
  {
    id: "vitamins-supplements",
    label: "Vitamins & Supplements",
    href: "/shop?category=vitamins-supplements",
  },
  {
    id: "personal-care",
    label: "Personal Care",
    href: "/shop?category=personal-care",
  },
  {
    id: "healthcare",
    label: "Healthcare Essentials",
    href: "/shop?category=healthcare",
  },
  { id: "recent", label: "Recently Added", href: "/shop?sort=newest" },
];

export function ProductShowcaseTabs({
  products,
}: {
  products: ProductRecord[];
}) {
  const [activeTab, setActiveTab] = useState("popular");

  const filtered = useMemo(() => {
    switch (activeTab) {
      case "popular":
        return products.filter((p) => p.isPopular).slice(0, 5);
      case "bestsellers":
        return products.filter((p) => p.isBestseller).slice(0, 5);
      case "medicines":
        return products
          .filter((p) => p.categorySlug === "medicines")
          .slice(0, 5);
      case "vitamins-supplements":
        return products
          .filter((p) => p.categorySlug === "vitamins-supplements")
          .slice(0, 5);
      case "personal-care":
        return products
          .filter((p) => p.categorySlug === "personal-care")
          .slice(0, 5);
      case "healthcare":
        return products
          .filter((p) =>
            ["health-devices", "first-aid", "nutrition"].includes(
              p.categorySlug || ""
            )
          )
          .slice(0, 5);
      case "recent":
        return [...products]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 5);
      default:
        return products.slice(0, 5);
    }
  }, [activeTab, products]);

  const currentTab = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-6 text-center">
        <h2 className="font-heading text-2xl font-bold text-[#173B56] sm:text-[26px]">
          Explore Our Pharmacy Catalogue
        </h2>
        <p className="mt-1 text-sm text-[#5E7688]">
          Sample pharmacy product listings — browse by collection
        </p>
      </div>

      {/* Pill Filter Tabs (Propharm style) */}
      <div className="mb-7 flex flex-wrap items-center justify-center gap-2">
        {TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                active
                  ? "bg-[#173B56] text-white"
                  : "bg-[#F4F8FA] text-[#263746] hover:bg-[#E4EFF6]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {filtered.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <div className="mt-6 text-center">
        <Link
          href={currentTab.href}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#159ED1] hover:underline"
        >
          <span>View All {currentTab.label}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
