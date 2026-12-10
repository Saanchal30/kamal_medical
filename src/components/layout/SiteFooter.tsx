import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/format";
import type { StoreSettingsRecord } from "@/lib/types";

export function SiteFooter({ settings }: { settings: StoreSettingsRecord }) {
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber);

  return (
    <footer className="border-t border-[#E3ECF2] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Logo & Store Info */}
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src={settings.logoUrl || "/images/logo/kamal-logo.svg"}
                alt={settings.storeName}
                className="h-9 w-9 rounded-lg object-contain"
              />
              <span className="font-heading text-lg font-extrabold text-[#173B56]">
                {settings.storeName}
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-[#4F6779]">
              Your trusted neighbourhood and online medical store for genuine
              medicines, healthcare essentials, and personal care products.
            </p>
            <div className="space-y-1.5 text-xs text-[#4F6779]">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#159ED1]" />
                <span>
                  {settings.addressLine}, {settings.cityStatePin}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#159ED1]" />
                <span>{settings.phone}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#159ED1]" />
                <span>{settings.email}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DCE8F0] text-[#36B879] hover:bg-[#36B879] hover:text-white"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
              <a
                href={`tel:${settings.phone}`}
                aria-label="Call Store"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DCE8F0] text-[#159ED1] hover:bg-[#159ED1] hover:text-white"
              >
                <Phone className="h-4 w-4" />
              </a>
              <a
                href={`mailto:${settings.email}`}
                aria-label="Email Store"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DCE8F0] text-[#173B56] hover:bg-[#173B56] hover:text-white"
              >
                <Mail className="h-4 w-4" />
              </a>
              {settings.socialLinks?.facebook && (
                <a
                  href={settings.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center justify-center rounded-md border border-[#DCE8F0] px-2 text-[11px] font-semibold text-[#173B56] hover:bg-[#159ED1] hover:text-white"
                >
                  FB
                </a>
              )}
              {settings.socialLinks?.instagram && (
                <a
                  href={settings.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center justify-center rounded-md border border-[#DCE8F0] px-2 text-[11px] font-semibold text-[#173B56] hover:bg-[#159ED1] hover:text-white"
                >
                  IG
                </a>
              )}
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="mb-4 font-heading text-sm font-bold uppercase tracking-wider text-[#173B56]">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm text-[#4F6779]">
              <li>
                <Link href="/" className="hover:text-[#159ED1]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/shop" className="hover:text-[#159ED1]">
                  Shop
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#159ED1]">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#159ED1]">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Categories */}
          <div>
            <h3 className="mb-4 font-heading text-sm font-bold uppercase tracking-wider text-[#173B56]">
              Categories
            </h3>
            <ul className="space-y-2.5 text-sm text-[#4F6779]">
              <li>
                <Link
                  href="/shop?category=medicines"
                  className="hover:text-[#159ED1]"
                >
                  Medicines
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=personal-care"
                  className="hover:text-[#159ED1]"
                >
                  Personal Care
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=vitamins-supplements"
                  className="hover:text-[#159ED1]"
                >
                  Supplements
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=healthcare"
                  className="hover:text-[#159ED1]"
                >
                  Healthcare
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Customer Support */}
          <div>
            <h3 className="mb-4 font-heading text-sm font-bold uppercase tracking-wider text-[#173B56]">
              Customer Support
            </h3>
            <ul className="space-y-2.5 text-sm text-[#4F6779]">
              <li>
                <Link
                  href="/upload-prescription"
                  className="hover:text-[#159ED1]"
                >
                  Upload Prescription
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#159ED1]">
                  My Account
                </Link>
              </li>
              <li>
                <Link href="/account#orders" className="hover:text-[#159ED1]">
                  My Orders
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-[#159ED1]">
                  Cart
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#159ED1]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#159ED1]">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/return-policy" className="hover:text-[#159ED1]">
                  Return Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="border-t border-[#E8F0F5] bg-[#F4F8FA]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-[#5E7688] sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} {settings.storeName}. All rights
            reserved.
          </p>
          <div className="flex items-center gap-4">
            <span>{settings.businessHours}</span>
            <Link
              href="/admin/login"
              className="font-semibold text-[#173B56] hover:text-[#159ED1]"
            >
              Store Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
