"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type {
  BannerRecord,
  ProductRecord,
  StoreSettingsRecord,
} from "@/lib/types";

export function HomepageAdminClient({
  initialSettings,
  initialBanners,
  initialProducts,
}: {
  initialSettings: StoreSettingsRecord;
  initialBanners: BannerRecord[];
  initialProducts: ProductRecord[];
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [banners, setBanners] = useState(initialBanners);
  const [products, setProducts] = useState(initialProducts);
  const [feedback, setFeedback] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((v) => (v === msg ? null : v)), 3000);
  };

  const uploadMedia = async (
    file: File,
    folder: "owner" | "store" | "banners"
  ): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", folder);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) return data.url;
    notify(data.error || "Image upload failed.");
    return null;
  };

  const handleSaveHeroAndSections = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        announcementText: settings.announcementText,
        heroBadge: settings.heroBadge,
        heroHeading: settings.heroHeading,
        heroDescription: settings.heroDescription,
        ownerName: settings.ownerName,
        ownerRole: settings.ownerRole,
        ownerBio: settings.ownerBio,
        ownerImageUrl: settings.ownerImageUrl,
        storeImageUrl: settings.storeImageUrl,
        homepageSections: settings.homepageSections,
      }),
    });
    if (res.ok) {
      notify("Homepage hero, photos, and section toggles saved.");
      router.refresh();
    } else {
      notify("Failed to save homepage settings.");
    }
  };

  const handleSaveBanner = async (b: BannerRecord) => {
    const res = await fetch(`/api/banners/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(b),
    });
    if (res.ok) {
      notify(`Saved banner "${b.title}".`);
      router.refresh();
    }
  };

  const toggleProductFlag = async (
    p: ProductRecord,
    field: "isFeatured" | "isBestseller" | "showOnHomepage"
  ) => {
    const nextVal = !p[field];
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: nextVal }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, [field]: nextVal } : item
        )
      );
      notify(`Updated "${p.name}".`);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-lg border border-[#36B879]/40 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#258958]">
          {feedback}
        </div>
      )}

      {/* Hero, Owner Photo, Store Photo & Sections Visibility */}
      <form
        onSubmit={handleSaveHeroAndSections}
        className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5"
      >
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Hero Section, Photos &amp; Promotional Text
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Top Announcement Banner Text
            </label>
            <input
              value={settings.announcementText}
              onChange={(e) =>
                setSettings({ ...settings, announcementText: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Hero Small Label
            </label>
            <input
              value={settings.heroBadge}
              onChange={(e) =>
                setSettings({ ...settings, heroBadge: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-[#173B56]">
              Hero Main Heading
            </label>
            <input
              value={settings.heroHeading}
              onChange={(e) =>
                setSettings({ ...settings, heroHeading: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-[#173B56]">
              Hero Description
            </label>
            <textarea
              rows={2}
              value={settings.heroDescription}
              onChange={(e) =>
                setSettings({ ...settings, heroDescription: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Owner Photograph
            </label>
            <div className="flex items-center gap-2">
              <input
                value={settings.ownerImageUrl}
                onChange={(e) =>
                  setSettings({ ...settings, ownerImageUrl: e.target.value })
                }
                className="flex-1 rounded border border-[#DCE8F0] px-3 py-2"
              />
              <label className="cursor-pointer rounded border border-[#159ED1] px-3 py-2 font-semibold text-[#159ED1]">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await uploadMedia(file, "owner");
                    if (url) {
                      setSettings((s) => ({ ...s, ownerImageUrl: url }));
                      notify("Owner portrait uploaded. Click Save to apply.");
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Physical Store Photograph
            </label>
            <div className="flex items-center gap-2">
              <input
                value={settings.storeImageUrl}
                onChange={(e) =>
                  setSettings({ ...settings, storeImageUrl: e.target.value })
                }
                className="flex-1 rounded border border-[#DCE8F0] px-3 py-2"
              />
              <label className="cursor-pointer rounded border border-[#159ED1] px-3 py-2 font-semibold text-[#159ED1]">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await uploadMedia(file, "store");
                    if (url) {
                      setSettings((s) => ({ ...s, storeImageUrl: url }));
                      notify("Store photo uploaded. Click Save to apply.");
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Owner Name
            </label>
            <input
              value={settings.ownerName}
              onChange={(e) =>
                setSettings({ ...settings, ownerName: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Owner Role / Title
            </label>
            <input
              value={settings.ownerRole}
              onChange={(e) =>
                setSettings({ ...settings, ownerRole: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-[#173B56]">
              Owner Introduction Bio
            </label>
            <textarea
              rows={2}
              value={settings.ownerBio}
              onChange={(e) =>
                setSettings({ ...settings, ownerBio: e.target.value })
              }
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
        </div>

        <div className="border-t border-[#EDF2F7] pt-4">
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#159ED1]">
            Enable / Disable Homepage Sections
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 text-xs">
            {(
              [
                ["hero", "Hero Banner"],
                ["categories", "Categories Row"],
                ["banners", "Promotional Banners"],
                ["showcase", "Catalogue Tabs"],
                ["bestSellers", "Best Sellers"],
                ["medicines", "Medicines Row"],
                ["recent", "Recently Added"],
                ["aboutStore", "Store Photo & About"],
                ["trustStrip", "Trust Services"],
                ["ownerIntro", "Owner Intro"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 rounded border border-[#E2E8F0] px-3 py-2"
              >
                <input
                  type="checkbox"
                  checked={settings.homepageSections[key]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      homepageSections: {
                        ...settings.homepageSections,
                        [key]: e.target.checked,
                      },
                    })
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="rounded-md bg-[#159ED1] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6]"
        >
          Save Homepage Configuration
        </button>
      </form>

      {/* Promotional Banners */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Promotional Banners ({banners.length})
        </h2>
        {banners.map((b, idx) => (
          <div
            key={b.id}
            className="rounded-lg border border-[#EDF2F7] p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase text-[#159ED1]">
                Slot: {b.slot}
              </span>
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={b.isActive}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...b, isActive: e.target.checked };
                    setBanners(next);
                  }}
                />
                <span>Active</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                value={b.title}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, title: e.target.value };
                  setBanners(next);
                }}
                placeholder="Title"
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                value={b.subtitle || ""}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, subtitle: e.target.value };
                  setBanners(next);
                }}
                placeholder="Subtitle"
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                value={b.ctaLabel}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, ctaLabel: e.target.value };
                  setBanners(next);
                }}
                placeholder="CTA Button Label"
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <input
                value={b.ctaHref}
                onChange={(e) => {
                  const next = [...banners];
                  next[idx] = { ...b, ctaHref: e.target.value };
                  setBanners(next);
                }}
                placeholder="CTA Target URL"
                className="rounded border border-[#DCE8F0] px-3 py-2"
              />
              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  value={b.imageUrl}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...b, imageUrl: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Banner Image URL"
                  className="flex-1 rounded border border-[#DCE8F0] px-3 py-2"
                />
                <label className="cursor-pointer rounded border border-[#159ED1] px-3 py-2 font-semibold text-[#159ED1]">
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await uploadMedia(file, "banners");
                      if (url) {
                        const next = [...banners];
                        next[idx] = { ...b, imageUrl: url };
                        setBanners(next);
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSaveBanner(b)}
              className="rounded bg-[#173B56] px-4 py-1.5 font-semibold text-white"
            >
              Save Banner
            </button>
          </div>
        ))}
      </div>

      {/* Featured & Best Seller Quick Selector */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="mb-3 font-heading text-base font-bold text-[#173B56]">
          Select Featured &amp; Best-Seller Homepage Products
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
              <tr>
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Featured</th>
                <th className="py-2 pr-3">Best Seller</th>
                <th className="py-2">Homepage Display</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-3 font-medium text-[#173B56]">
                    {p.name}
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="checkbox"
                      checked={p.isFeatured}
                      onChange={() => toggleProductFlag(p, "isFeatured")}
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="checkbox"
                      checked={p.isBestseller}
                      onChange={() => toggleProductFlag(p, "isBestseller")}
                    />
                  </td>
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={p.showOnHomepage}
                      onChange={() => toggleProductFlag(p, "showOnHomepage")}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
