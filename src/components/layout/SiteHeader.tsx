"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  FileUp,
  Heart,
  LayoutGrid,
  Menu,
  MessageCircle,
  PhoneCall,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreContext";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";
import type { CategoryRecord, StoreSettingsRecord } from "@/lib/types";

interface SiteHeaderProps {
  settings: StoreSettingsRecord;
  categories: CategoryRecord[];
  userName?: string | null;
  userRole?: string | null;
}

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Medicines", href: "/shop?category=medicines" },
  { label: "Healthcare", href: "/shop?category=healthcare" },
  { label: "Personal Care", href: "/shop?category=personal-care" },
  {
    label: "Vitamins & Supplements",
    href: "/shop?category=vitamins-supplements",
  },
  { label: "Baby Care", href: "/shop?category=baby-care" },
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
];

export function SiteHeader({
  settings,
  categories,
  userName,
  userRole,
}: SiteHeaderProps) {
  const router = useRouter();
  const { cartCount, cartSubtotal, wishlistIds, openCartDrawer } = useStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    router.push(`/shop${params.toString() ? `?${params.toString()}` : ""}`);
    setMobileMenuOpen(false);
  };

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName}, I would like assistance.`
  );

  return (
    <header className="sticky top-0 z-40 w-full bg-white shadow-[0_1px_0_#E3ECF2]">
      {/* Top Announcement Bar */}
      <div className="bg-[#159ED1] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
          <p className="truncate font-medium">
            {settings.announcementText}
          </p>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="hidden sm:inline-flex items-center gap-1 text-white/95">
              Pharmacy Assistance: {settings.phone}
            </span>
            <span className="rounded bg-white/15 px-2 py-0.5 font-semibold">
              INR (₹)
            </span>
            <Link
              href={userRole === "ADMIN" ? "/admin/dashboard" : "/account"}
              className="inline-flex items-center gap-1 hover:underline"
            >
              <User className="h-3.5 w-3.5" />
              <span>{userName ? userName : "My Account"}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Left: Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="inline-flex items-center justify-center rounded-md border border-[#DCE8F0] p-2 text-[#173B56] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={settings.logoUrl || "/images/logo/kamal-logo.svg"}
              alt={`${settings.storeName} logo`}
              className="h-10 w-10 rounded-lg object-contain"
            />
            <div className="leading-tight">
              <span className="block font-heading text-lg font-extrabold tracking-tight text-[#173B56] sm:text-xl">
                {settings.storeName}
              </span>
              <span className="hidden text-[11px] font-medium text-[#5A7285] sm:block">
                Online Pharmacy &amp; Healthcare
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Large Search Bar (Desktop & Tablet) */}
        <form
          onSubmit={handleSearch}
          className="hidden flex-1 max-w-2xl items-center overflow-hidden rounded-full border border-[#DCE8F0] bg-[#F4F8FA] focus-within:border-[#159ED1] focus-within:bg-white md:flex"
        >
          <select
            aria-label="Filter search by category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-11 border-r border-[#DCE8F0] bg-transparent pl-4 pr-2 text-xs font-semibold text-[#173B56] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search medicines, healthcare products..."
            className="h-11 flex-1 bg-transparent px-4 text-sm text-[#263746] placeholder:text-[#738A9B] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search products"
            className="flex h-11 w-12 items-center justify-center bg-[#159ED1] text-white transition-colors hover:bg-[#1189B6]"
          >
            <Search className="h-4.5 w-4.5" />
          </button>
        </form>

        {/* Right: Support & Action Icons */}
        <div className="flex items-center gap-3 sm:gap-4">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden xl:flex items-center gap-2.5 rounded-lg border border-[#E3ECF2] bg-[#F4F8FA] px-3 py-1.5 text-left transition-colors hover:border-[#36B879]"
          >
            <PhoneCall className="h-4.5 w-4.5 text-[#159ED1]" />
            <div className="leading-tight">
              <span className="block text-[11px] font-medium text-[#5E7688]">
                Pharmacy Desk
              </span>
              <span className="block text-xs font-bold text-[#173B56]">
                {settings.phone}
              </span>
            </div>
          </a>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/upload-prescription"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#36B879] bg-[#EBF7F0] px-3 py-1.5 text-xs font-semibold text-[#173B56] transition-colors hover:bg-[#36B879] hover:text-white"
            >
              <FileUp className="h-3.5 w-3.5 text-[#36B879]" />
              <span>Upload Rx</span>
            </Link>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp Enquiry"
              title="WhatsApp Enquiry"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E3ECF2] text-[#36B879] transition-colors hover:bg-[#36B879] hover:text-white"
            >
              <MessageCircle className="h-4.5 w-4.5" />
            </a>

            <Link
              href="/account"
              aria-label="My Account"
              title="My Account"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E3ECF2] text-[#173B56] transition-colors hover:border-[#159ED1] hover:text-[#159ED1]"
            >
              <User className="h-4.5 w-4.5" />
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              title="Wishlist"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E3ECF2] text-[#173B56] transition-colors hover:border-[#159ED1] hover:text-[#159ED1]"
            >
              <Heart className="h-4.5 w-4.5" />
              {wishlistIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#36B879] px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openCartDrawer}
              aria-label="Shopping Cart"
              className="relative inline-flex items-center gap-2 rounded-full border border-[#E3ECF2] bg-[#F4F8FA] px-3 py-1.5 text-sm font-semibold text-[#173B56] transition-colors hover:border-[#159ED1]"
            >
              <ShoppingCart className="h-4.5 w-4.5 text-[#159ED1]" />
              <span className="hidden sm:inline text-xs font-bold">
                {formatINR(cartSubtotal)}
              </span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#159ED1] px-1 text-[11px] font-bold text-white">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="border-t border-[#EEF4F8] px-4 py-2.5 md:hidden">
        <form
          onSubmit={handleSearch}
          className="flex items-center overflow-hidden rounded-full border border-[#DCE8F0] bg-[#F4F8FA]"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search medicines, healthcare products..."
            className="h-10 flex-1 bg-transparent px-4 text-sm text-[#263746] placeholder:text-[#738A9B] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="flex h-10 w-11 items-center justify-center bg-[#159ED1] text-white"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Desktop Navigation Menu */}
      <nav
        aria-label="Primary Navigation"
        className="hidden border-t border-[#E8F0F5] bg-white lg:block"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            {/* All Categories Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                onBlur={() => setTimeout(() => setCatDropdownOpen(false), 180)}
                className="my-2 inline-flex items-center gap-2 rounded-full bg-[#F4F8FA] px-4 py-2 text-xs font-semibold text-[#173B56] transition-colors hover:bg-[#E7F3FA]"
              >
                <LayoutGrid className="h-4 w-4 text-[#159ED1]" />
                <span>All Categories</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#5D7587]" />
              </button>

              {catDropdownOpen && (
                <div className="absolute left-0 top-full z-50 mt-1 w-64 rounded-lg border border-[#DCE8F0] bg-white py-2 shadow-lg">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/shop?category=${cat.slug}`}
                      className="block px-4 py-2 text-sm font-medium text-[#263746] hover:bg-[#F4F8FA] hover:text-[#159ED1]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <ul className="flex items-center gap-5 xl:gap-6">
              {NAV_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="whitespace-nowrap py-3 text-[13px] font-semibold text-[#173B56] transition-colors hover:text-[#159ED1]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {userRole === "ADMIN" && (
            <Link
              href="/admin"
              className="rounded-md bg-[#173B56] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#159ED1]"
            >
              Admin Dashboard
            </Link>
          )}
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#173B56]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E8F0F5] px-4 py-3.5">
              <span className="font-heading text-base font-bold text-[#173B56]">
                {settings.storeName}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-1.5 text-[#173B56]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <ul className="space-y-1">
                {NAV_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block rounded-md px-3 py-2.5 text-sm font-semibold text-[#173B56] hover:bg-[#F4F8FA] hover:text-[#159ED1]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-[#E8F0F5] pt-4">
                <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-[#647B8C]">
                  Categories
                </p>
                <ul className="space-y-1">
                  {categories.map((cat) => (
                    <li key={cat.id}>
                      <Link
                        href={`/shop?category=${cat.slug}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block rounded-md px-3 py-2 text-sm text-[#263746] hover:bg-[#F4F8FA]"
                      >
                        {cat.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="border-t border-[#E8F0F5] p-4 space-y-2">
              <Link
                href="/upload-prescription"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#159ED1] py-2 text-sm font-semibold text-white"
              >
                <FileUp className="h-4 w-4" />
                <span>Upload Doctor Prescription</span>
              </Link>
              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full rounded-md border border-[#DCE8F0] py-2 text-center text-sm font-semibold text-[#173B56]"
              >
                {userName ? `Account (${userName})` : "Sign In / My Account"}
              </Link>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#36B879] py-2 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Pharmacy</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
