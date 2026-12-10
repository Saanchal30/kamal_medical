import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  Headset,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import {
  getStoreSettings,
  listBanners,
  listCategories,
  listProducts,
} from "@/lib/db/repositories";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProductCard } from "@/components/products/ProductCard";
import { QuickFinderBar } from "@/components/home/QuickFinderBar";
import { ProductShowcaseTabs } from "@/components/home/ProductShowcaseTabs";

export const dynamic = "force-dynamic";

function getBannerBg(tone: string): string {
  switch (tone) {
    case "amber":
      return "bg-[#FAF2E8] border-[#EFE0CE]";
    case "green":
      return "bg-[#EBF7F0] border-[#D3EADC]";
    case "lavender":
      return "bg-[#F1EFF8] border-[#E1DDF0]";
    case "blue":
    default:
      return "bg-[#EAF5FB] border-[#D3E8F4]";
  }
}

export default async function HomePage() {
  const [settings, categories, banners, productResult] = await Promise.all([
    getStoreSettings(),
    listCategories(),
    listBanners(),
    listProducts({ limit: 100 }),
  ]);

  const products = productResult.products;
  const homepageProducts = products.filter((p) => p.showOnHomepage);
  const bestSellers = homepageProducts.filter((p) => p.isBestseller).slice(0, 5);
  const medicines = homepageProducts
    .filter((p) => p.categorySlug === "medicines")
    .slice(0, 5);
  const recentlyAdded = [...homepageProducts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const sec = settings.homepageSections;
  const gridBanners = banners.filter((b) => b.slot.startsWith("grid_"));
  const b1 = gridBanners[0];
  const b2 = gridBanners[1];
  const b3 = gridBanners[2];
  const b4 = gridBanners[3];
  const midStrip = banners.find((b) => b.slot === "mid_strip");

  return (
    <div className="bg-white">
      {/* 1. HERO SECTION */}
      {sec.hero && (
      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
        <div className="relative overflow-hidden rounded-xl border border-[#DCE9F2] bg-[#F4F8FA]">
          {/* Subtle healthcare geometric accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 h-full w-1/2 bg-[#EAF4FA]/70"
          />
          <div className="relative grid grid-cols-1 items-center gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-12 lg:px-12 lg:py-12">
            {/* Left Side */}
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-block rounded-full border border-[#CBE2F0] bg-white px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#159ED1]">
                {settings.heroBadge}
              </span>
              <h1 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-[#173B56] sm:text-4xl lg:text-[44px]">
                {settings.heroHeading}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#4B6478] sm:text-base">
                {settings.heroDescription}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/shop?category=medicines"
                  className="inline-flex items-center gap-2 rounded-full bg-[#159ED1] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6]"
                >
                  <span>Shop Medicines</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/upload-prescription"
                  className="inline-flex items-center gap-2 rounded-full border border-[#36B879] bg-[#EBF7F0] px-5 py-3 text-sm font-semibold text-[#173B56] transition-colors hover:bg-[#36B879] hover:text-white"
                >
                  <FileUp className="h-4 w-4" />
                  <span>Upload Prescription</span>
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-full border border-[#173B56] bg-white px-6 py-3 text-sm font-semibold text-[#173B56] transition-colors hover:bg-[#173B56] hover:text-white"
                >
                  <span>Contact Us</span>
                </Link>
              </div>
            </div>

            {/* Right Side: Owner Portrait */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full max-w-[300px] overflow-hidden rounded-xl border border-[#D4E4EE] bg-white p-2.5 shadow-sm">
                <div className="aspect-[6/7] w-full overflow-hidden rounded-lg bg-[#F4F8FA]">
                  <img
                    src={settings.ownerImageUrl}
                    alt={`${settings.ownerName} - ${settings.storeName}`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="px-1.5 pt-2.5 pb-1 text-center">
                  <p className="font-heading text-sm font-bold text-[#173B56]">
                    {settings.ownerName}
                  </p>
                  <p className="text-xs text-[#5E7688]">{settings.ownerRole}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Propharm-style overlapping Quick Finder Bar */}
        <QuickFinderBar categories={categories} brands={productResult.brands} />
      </section>
      )}

      {/* 2. PHARMACY CATEGORY SECTION (8 horizontal categories) */}
      {sec.categories && (
      <section className="mx-auto max-w-7xl px-4 pt-10 pb-6 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {categories.slice(0, 8).map((cat) => (
            <Link
              key={cat.id}
              href={`/shop?category=${cat.slug}`}
              className="group flex flex-col items-center rounded-lg border border-transparent px-2 py-3 text-center transition-colors hover:border-[#DCE8F0] hover:bg-[#F4F8FA]"
            >
              <div className="mb-2.5 flex h-13 w-13 items-center justify-center rounded-full border border-[#DCE8F0] bg-[#F4F8FA] text-[#159ED1] transition-colors group-hover:border-[#159ED1] group-hover:bg-white">
                <CategoryIcon name={cat.iconName} className="h-6 w-6" />
              </div>
              <span className="text-xs font-semibold leading-tight text-[#173B56] group-hover:text-[#159ED1]">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>
      )}

      {/* 3. PROMOTIONAL BANNER GRID (Propharm asymmetric layout) */}
      {sec.banners && (
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left 8 cols split into top row + bottom row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
            {b1 && (
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border p-5 sm:col-span-1 ${getBannerBg(b1.bgTone)}`}
              >
                <div className="space-y-2.5 max-w-[58%]">
                  {b1.badge && (
                    <span className="inline-block rounded-full bg-[#36B879] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {b1.badge}
                    </span>
                  )}
                  <h3 className="font-heading text-lg font-bold leading-snug text-[#173B56]">
                    {b1.title}
                  </h3>
                  {b1.subtitle && (
                    <p className="text-xs text-[#4F6779]">{b1.subtitle}</p>
                  )}
                  <Link
                    href={b1.ctaHref}
                    className="inline-flex items-center gap-1 rounded-full bg-[#173B56] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#159ED1]"
                  >
                    <span>{b1.ctaLabel}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <img
                  src={b1.imageUrl}
                  alt={b1.title}
                  className="h-32 w-32 shrink-0 object-contain"
                />
              </div>
            )}

            {b2 && (
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border p-5 sm:col-span-1 ${getBannerBg(b2.bgTone)}`}
              >
                <div className="space-y-2.5 max-w-[58%]">
                  {b2.badge && (
                    <span className="inline-block rounded-full bg-[#159ED1] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {b2.badge}
                    </span>
                  )}
                  <h3 className="font-heading text-lg font-bold leading-snug text-[#173B56]">
                    {b2.title}
                  </h3>
                  {b2.subtitle && (
                    <p className="text-xs text-[#4F6779]">{b2.subtitle}</p>
                  )}
                  <Link
                    href={b2.ctaHref}
                    className="inline-flex items-center gap-1 rounded-full bg-[#159ED1] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#173B56]"
                  >
                    <span>{b2.ctaLabel}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <img
                  src={b2.imageUrl}
                  alt={b2.title}
                  className="h-32 w-32 shrink-0 object-contain"
                />
              </div>
            )}

            {b3 && (
              <div
                className={`flex flex-col justify-between gap-4 rounded-xl border p-5 sm:col-span-2 sm:flex-row sm:items-center ${getBannerBg(b3.bgTone)}`}
              >
                <div className="space-y-2 max-w-sm">
                  {b3.badge && (
                    <span className="inline-block rounded-full bg-[#36B879] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {b3.badge}
                    </span>
                  )}
                  <h3 className="font-heading text-xl font-bold text-[#173B56]">
                    {b3.title}
                  </h3>
                  {b3.subtitle && (
                    <p className="text-xs text-[#4F6779]">{b3.subtitle}</p>
                  )}
                  <Link
                    href={b3.ctaHref}
                    className="inline-flex items-center gap-1 rounded-full bg-[#36B879] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2CA168]"
                  >
                    <span>{b3.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <img
                  src={b3.imageUrl}
                  alt={b3.title}
                  className="h-36 w-48 shrink-0 object-contain self-center"
                />
              </div>
            )}
          </div>

          {/* Right tall banner */}
          {b4 && (
            <div
              className={`flex flex-col justify-between rounded-xl border p-6 lg:col-span-4 ${getBannerBg(b4.bgTone)}`}
            >
              <div className="space-y-2.5">
                {b4.badge && (
                  <span className="inline-block rounded-full bg-[#173B56] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    {b4.badge}
                  </span>
                )}
                <h3 className="font-heading text-xl font-bold leading-snug text-[#173B56]">
                  {b4.title}
                </h3>
                {b4.subtitle && (
                  <p className="text-xs text-[#4F6779]">{b4.subtitle}</p>
                )}
                <div className="pt-1">
                  <Link
                    href={b4.ctaHref}
                    className="inline-flex items-center gap-1 rounded-full bg-[#36B879] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2CA168]"
                  >
                    <span>{b4.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
              <img
                src={b4.imageUrl}
                alt={b4.title}
                className="mx-auto mt-4 h-52 w-52 object-contain"
              />
            </div>
          )}
        </div>
      </section>
      )}

      {/* Sample catalog transparency strip */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="rounded-md border border-[#D8E8F2] bg-[#F4F8FA] px-4 py-2 text-center text-xs text-[#4F6779]">
          <strong className="text-[#173B56]">Catalogue Notice:</strong> Sample
          product entries and prices shown below are demonstration placeholders
          until actual store inventory is updated in the Admin Dashboard.
        </div>
      </div>

      {/* 4. PRODUCT CATALOGUE SHOWCASE TABS (Popular, Best Sellers, Medicines, Vitamins, Personal Care, Healthcare, Recent) */}
      {sec.showcase && <ProductShowcaseTabs products={homepageProducts} />}

      {/* 5. MID-PAGE PROMOTIONAL STRIP */}
      {midStrip && (
        <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 rounded-xl border border-[#CBE2F0] bg-[#EAF5FB] px-6 py-6 sm:flex-row sm:px-10">
            <img
              src={midStrip.imageUrl}
              alt={midStrip.title}
              className="h-28 w-44 shrink-0 object-contain"
            />
            <div className="flex-1 text-center sm:text-left">
              {midStrip.badge && (
                <span className="inline-block rounded bg-[#36B879] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {midStrip.badge}
                </span>
              )}
              <h3 className="mt-2 font-heading text-lg font-bold text-[#173B56] sm:text-xl">
                {midStrip.title}
              </h3>
              {midStrip.subtitle && (
                <p className="mt-1 text-sm text-[#4F6779]">
                  {midStrip.subtitle}
                </p>
              )}
            </div>
            <Link
              href={midStrip.ctaHref}
              className="shrink-0 rounded-full bg-[#173B56] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#159ED1]"
            >
              {midStrip.ctaLabel}
            </Link>
          </div>
        </section>
      )}

      {/* 6. BEST SELLERS & MEDICINES ROWS */}
      {sec.bestSellers && (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#E8F0F5] pb-3">
          <h2 className="font-heading text-xl font-bold text-[#173B56]">
            Best Sellers
          </h2>
          <Link
            href="/shop?sort=popular"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#159ED1] hover:underline"
          >
            <span>Shop All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
      )}

      {sec.medicines && (
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#E8F0F5] pb-3">
          <h2 className="font-heading text-xl font-bold text-[#173B56]">
            Medicines &amp; Prescription Essentials
          </h2>
          <Link
            href="/shop?category=medicines"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#159ED1] hover:underline"
          >
            <span>Browse Medicines</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {medicines.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
      )}

      {sec.recent && (
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#E8F0F5] pb-3">
          <h2 className="font-heading text-xl font-bold text-[#173B56]">
            Recently Added Products
          </h2>
          <Link
            href="/shop?sort=newest"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#159ED1] hover:underline"
          >
            <span>View Newest</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {recentlyAdded.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
      )}

      {/* 7. STORE PHOTOGRAPH & ABOUT US SECTION */}
      {sec.aboutStore && (
      <section className="border-y border-[#E6EEF4] bg-[#F4F8FA] py-12">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          {/* Left: Actual Store Photograph Placeholder */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-[#D4E4EE] bg-white p-2 shadow-sm">
              <img
                src={settings.storeImageUrl}
                alt={`${settings.storeName} physical store`}
                className="aspect-[3/2] w-full rounded-lg object-cover"
              />
            </div>
          </div>

          {/* Right: About Text */}
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#159ED1]">
              Visit Our Pharmacy
            </span>
            <h2 className="font-heading text-2xl font-bold text-[#173B56] sm:text-3xl">
              Welcome to Kamal Medical Store
            </h2>
            <p className="text-sm leading-relaxed text-[#263746] sm:text-base">
              At Kamal Medical Store, we believe that healthcare should be
              accessible, reliable, and convenient. We are committed to helping
              our customers find their healthcare essentials with personal
              attention and dependable service.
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
                  className="flex items-center gap-2.5 rounded-md border border-[#DCE8F0] bg-white px-3.5 py-2.5 text-sm font-medium text-[#173B56]"
                >
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#36B879]" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="pt-1">
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-md bg-[#173B56] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#159ED1]"
              >
                <span>Know More About Us</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 8. ADDITIONAL TRUST & SERVICE SECTION */}
      {sec.trustStrip && (
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              icon: ShieldCheck,
              title: "Genuine Products",
              desc: "Sourced from reliable pharmacy distributors",
            },
            {
              icon: ShoppingBag,
              title: "Convenient Ordering",
              desc: "Simple search, cart, and prescription upload",
            },
            {
              icon: Headset,
              title: "Personal Customer Assistance",
              desc: "Direct phone & WhatsApp support from our desk",
            },
            {
              icon: ClipboardCheck,
              title: "Secure Checkout",
              desc: "Prescription verification for Rx medicines",
            },
            {
              icon: PackageCheck,
              title: "Reliable Service",
              desc: "Attentive order handling and status updates",
            },
          ].map((service) => {
            const Icon = service.icon;
            return (
              <div
                key={service.title}
                className="flex items-start gap-3.5 rounded-lg border border-[#E5EEF4] bg-white p-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EDF6FB] text-[#159ED1]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-sm font-bold text-[#173B56]">
                    {service.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5E7688]">
                    {service.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* 9. OWNER INTRODUCTION SECTION */}
      {sec.ownerIntro && (
      <section className="border-t border-[#E6EEF4] bg-[#F4F8FA] py-12">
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
              <span className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
                Store Leadership
              </span>
              <h2 className="font-heading text-2xl font-bold text-[#173B56]">
                Meet the People Behind Kamal Medical Store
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
            </div>
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
