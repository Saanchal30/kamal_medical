"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { CategoryRecord } from "@/lib/types";

export function CategoriesAdminClient({
  initialCategories,
}: {
  initialCategories: CategoryRecord[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [iconName, setIconName] = useState("Pill");
  const [imageUrl, setImageUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage((v) => (v === msg ? null : v)), 3000);
  };

  const handleUploadIcon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "categories");
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) setImageUrl(data.url);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        iconName,
        imageUrl: imageUrl || null,
        displayOrder: categories.length + 1,
        isActive: true,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCategories(data.categories);
      setName("");
      setDescription("");
      setImageUrl("");
      notify("Category created.");
    } else {
      notify(data.error || "Failed to create category.");
    }
  };

  const handleUpdate = async (cat: CategoryRecord) => {
    const res = await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cat.name,
        description: cat.description,
        iconName: cat.iconName,
        imageUrl: cat.imageUrl,
        displayOrder: cat.displayOrder,
        isActive: cat.isActive,
      }),
    });
    if (res.ok) notify(`Updated "${cat.name}".`);
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Cannot delete category.");
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== id));
    notify("Category deleted.");
  };

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-lg border border-[#36B879]/40 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#258958]">
          {message}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
      >
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Add Category
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
          <input
            required
            placeholder="Category Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-[#DCE8F0] px-3 py-2"
          />
          <input
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-md border border-[#DCE8F0] px-3 py-2"
          />
          <select
            value={iconName}
            onChange={(e) => setIconName(e.target.value)}
            className="rounded-md border border-[#DCE8F0] px-3 py-2"
          >
            <option value="Pill">Pill</option>
            <option value="Baby">Baby</option>
            <option value="Sparkles">Sparkles</option>
            <option value="HeartPulse">HeartPulse</option>
            <option value="Activity">Activity</option>
            <option value="Apple">Apple</option>
            <option value="Droplets">Droplets</option>
            <option value="Cross">Cross</option>
          </select>
          <div className="flex items-center gap-2">
            <input
              placeholder="Image URL (optional)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 rounded-md border border-[#DCE8F0] px-3 py-2"
            />
            <label className="cursor-pointer rounded border border-[#159ED1] px-2.5 py-2 font-semibold text-[#159ED1]">
              Upload
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadIcon}
                className="hidden"
              />
            </label>
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Create Category</span>
        </button>
      </form>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#173B56]">
          Manage Categories ({categories.length})
        </h2>
        <div className="space-y-3">
          {categories.map((cat, idx) => (
            <div
              key={cat.id}
              className="grid grid-cols-1 items-center gap-3 rounded-lg border border-[#EDF2F7] p-3 text-xs sm:grid-cols-12"
            >
              <input
                value={cat.name}
                onChange={(e) => {
                  const next = [...categories];
                  next[idx] = { ...cat, name: e.target.value };
                  setCategories(next);
                }}
                className="rounded border border-[#DCE8F0] px-2.5 py-1.5 font-semibold sm:col-span-3"
              />
              <input
                value={cat.description || ""}
                onChange={(e) => {
                  const next = [...categories];
                  next[idx] = { ...cat, description: e.target.value };
                  setCategories(next);
                }}
                placeholder="Description"
                className="rounded border border-[#DCE8F0] px-2.5 py-1.5 sm:col-span-4"
              />
              <select
                value={cat.iconName}
                onChange={(e) => {
                  const next = [...categories];
                  next[idx] = { ...cat, iconName: e.target.value };
                  setCategories(next);
                }}
                className="rounded border border-[#DCE8F0] px-2.5 py-1.5 sm:col-span-2"
              >
                <option value="Pill">Pill</option>
                <option value="Baby">Baby</option>
                <option value="Sparkles">Sparkles</option>
                <option value="HeartPulse">HeartPulse</option>
                <option value="Activity">Activity</option>
                <option value="Apple">Apple</option>
                <option value="Droplets">Droplets</option>
                <option value="Cross">Cross</option>
              </select>
              <label className="flex items-center gap-1.5 sm:col-span-1">
                <input
                  type="checkbox"
                  checked={cat.isActive}
                  onChange={(e) => {
                    const next = [...categories];
                    next[idx] = { ...cat, isActive: e.target.checked };
                    setCategories(next);
                  }}
                />
                <span>Visible</span>
              </label>
              <div className="flex items-center justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => handleUpdate(cat)}
                  className="rounded bg-[#159ED1] px-3 py-1.5 font-semibold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat.id)}
                  aria-label={`Delete ${cat.name}`}
                  className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
