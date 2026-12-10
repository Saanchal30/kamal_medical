import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, Phone } from "lucide-react";
import { getStoreSettings } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const settings = await getStoreSettings();

  return (
    <div className="bg-white">
      <section className="border-b border-[#E5EEF4] bg-[#F4F8FA] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <span className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
            About Our Pharmacy
          </span>
          <h1 className="mt-2 font-heading text-3xl font-extrabold text-[#173B56] sm:text-4xl">
            Welcome to {settings.storeName}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4F6779] sm:text-base">
            At {settings.storeName}, we believe that healthcare should be
            accessible, reliable, and convenient. We are committed to helping
            our customers find their healthcare essentials with personal
            attention and dependable service.
          </p>
        </div>
      </section>

      {/* Physical Store Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-[#DCE8F0] bg-[#F4F8FA] p-2">
              <img
                src={settings.storeImageUrl}
                alt={`${settings.storeName} physical store`}
                className="aspect-[3/2] w-full rounded-lg object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-heading text-2xl font-bold text-[#173B56]">
              Dedicated Neighbourhood Care &amp; Modern Convenience
            </h2>
            <p className="text-sm leading-relaxed text-[#263746]">
              Whether you visit our medical store in person or order healthcare
              essentials online, our focus remains on genuine products, clear
              communication, and attentive customer support.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                "Customer-focused service",
                "Trusted healthcare products",
                "Personal assistance",
                "Convenient ordering",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 rounded-md border border-[#E5EEF4] bg-[#F4F8FA] px-3.5 py-2.5 text-sm font-medium text-[#173B56]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#36B879]" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-[#E5EEF4] p-4 text-sm text-[#4F6779] space-y-1.5">
              <p className="flex items-center gap-2 font-medium text-[#173B56]">
                <MapPin className="h-4 w-4 text-[#159ED1]" />
                <span>
                  {settings.addressLine}, {settings.cityStatePin}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#159ED1]" />
                <span>
                  {settings.phone} • {settings.businessHours}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Owner Introduction */}
      <section className="border-t border-[#E5EEF4] bg-[#F4F8FA] py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex flex-col items-center gap-8 rounded-xl border border-[#DCE8F0] bg-white p-6 sm:flex-row sm:p-8">
            <div className="w-48 shrink-0 overflow-hidden rounded-xl border border-[#DCE8F0] bg-[#F4F8FA]">
              <img
                src={settings.ownerImageUrl}
                alt={settings.ownerName}
                className="aspect-[6/7] w-full object-cover"
              />
            </div>
            <div className="space-y-3 text-center sm:text-left">
              <h2 className="font-heading text-2xl font-bold text-[#173B56]">
                Meet the People Behind {settings.storeName}
              </h2>
              <p className="text-sm font-semibold text-[#173B56]">
                {settings.ownerName}{" "}
                <span className="font-normal text-[#5E7688]">
                  — {settings.ownerRole}
                </span>
              </p>
              <p className="text-sm leading-relaxed text-[#4B6478]">
                {settings.ownerBio}
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3 sm:justify-start">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6]"
                >
                  <span>Browse Store</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#173B56] px-5 py-2.5 text-sm font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
                >
                  <span>Contact Us</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
