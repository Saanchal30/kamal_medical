"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { CategoryRecord } from "@/lib/types";

export function QuickFinderBar({
  categories,
  brands,
}: {
  categories: CategoryRecord[];
  brands: string[];
}) {
  const router = useRouter();
  const [category, setCategory] = useState("all");
  const [brand, setBrand] = useState("all");
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (category !== "all") params.set("category", category);
    if (brand !== "all") params.set("brand", brand);
    if (query.trim()) params.set("search", query.trim());
    router.push(`/shop${params.toString() ? `?${params.toString()}` : ""}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto -mt-7 relative z-10 max-w-5xl rounded-xl border border-[#DCE8F0] bg-white p-3.5 shadow-md sm:px-5 sm:py-4"
    >
      <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[auto_1fr_1fr_auto_1fr_auto]">
        <span className="text-xs font-bold uppercase tracking-wide text-[#173B56]">
          Select a product
        </span>

        <select
          aria-label="Select category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-full border border-[#DCE8F0] bg-[#F4F8FA] px-3.5 text-xs font-medium text-[#173B56] focus:border-[#159ED1] focus:outline-none"
        >
          <option value="all">Category (All)</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Select brand"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="h-10 rounded-full border border-[#DCE8F0] bg-[#F4F8FA] px-3.5 text-xs font-medium text-[#173B56] focus:border-[#159ED1] focus:outline-none"
        >
          <option value="all">Brand (All)</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <span className="hidden text-center text-[11px] font-bold text-[#738A9B] md:block">
          OR
        </span>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter Medicine / SKU"
          className="h-10 rounded-full border border-[#DCE8F0] bg-[#F4F8FA] px-4 text-xs text-[#263746] placeholder:text-[#738A9B] focus:border-[#159ED1] focus:outline-none"
        />

        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#159ED1] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#1189B6]"
        >
          <span>Shop Now</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}
