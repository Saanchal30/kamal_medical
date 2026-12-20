import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { extractApiErrorMessage } from "../../services/api";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "../../services/categories";
import { uploadImageFile } from "../../services/uploads";
import type { Category } from "../../types/catalog";
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from "../ui/CategoryIcon";

export function CategoryManager({
  categories,
  onCategoriesChange,
}: {
  categories: Category[];
  onCategoriesChange: (next: Category[]) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [iconName, setIconName] = useState<string>("Pill");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUploadIcon = async (file: File) => {
    setError(null);
    try {
      const uploaded = await uploadImageFile(file, "categories");
      setImageUrl(uploaded.url);
      setFeedback("Category image uploaded.");
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const created = await createCategory({
        name: name.trim(),
        description: description.trim() || null,
        iconName,
        imageUrl: imageUrl.trim() || null,
        displayOrder: categories.length + 1,
        isActive: true,
      });
      onCategoriesChange([...categories, created]);
      setName("");
      setDescription("");
      setImageUrl("");
      setFeedback(`Created category "${created.name}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRow = async (cat: Category) => {
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateCategory(cat.id, {
        name: cat.name,
        description: cat.description,
        iconName: cat.iconName,
        imageUrl: cat.imageUrl,
        displayOrder: cat.displayOrder,
        isActive: cat.isActive,
      });
      onCategoriesChange(
        categories.map((c) => (c.id === updated.id ? updated : c))
      );
      setFeedback(`Updated "${updated.name}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  const handleDeleteRow = async (cat: Category) => {
    setError(null);
    setFeedback(null);
    try {
      await deleteCategory(cat.id);
      onCategoriesChange(categories.filter((c) => c.id !== cat.id));
      setFeedback(`Deleted "${cat.name}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-[#36B879]/30 bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#237A50]">
          {feedback}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[#DCE8F0] bg-white p-5 shadow-sm space-y-4"
      >
        <h2 className="text-base font-bold text-[#173B56]">Add Category</h2>
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
          <input
            required
            minLength={2}
            placeholder="Category Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
          />
          <input
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
          />
          <select
            aria-label="Category icon"
            value={iconName}
            onChange={(e) => setIconName(e.target.value)}
            className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
          >
            {CATEGORY_ICON_OPTIONS.map((icon) => (
              <option key={icon} value={icon}>
                {icon}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <input
              placeholder="Image URL (optional)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
            />
            <label className="cursor-pointer rounded-lg border border-[#159ED1] px-2.5 py-2 font-semibold text-[#159ED1] hover:bg-[#EDF6FB]">
              Upload
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadIcon(file);
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#159ED1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          <span>{saving ? "Creating..." : "Create Category"}</span>
        </button>
      </form>

      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-[#173B56]">
          Categories ({categories.length})
        </h2>

        {categories.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#5E7688]">
            No categories created yet. Add one above to organize medicines.
          </p>
        ) : (
          <div className="space-y-2.5">
            {categories.map((cat, idx) => (
              <div
                key={cat.id}
                className="grid grid-cols-1 items-center gap-3 rounded-xl border border-[#E5EEF4] p-3 text-xs sm:grid-cols-12"
              >
                <div className="flex items-center gap-2 sm:col-span-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDF6FB] text-[#159ED1]">
                    <CategoryIcon name={cat.iconName} className="h-4 w-4" />
                  </div>
                  <input
                    value={cat.name}
                    onChange={(e) => {
                      const next = [...categories];
                      next[idx] = { ...cat, name: e.target.value };
                      onCategoriesChange(next);
                    }}
                    className="w-full rounded border border-[#DCE8F0] px-2.5 py-1.5 font-semibold"
                  />
                </div>

                <input
                  value={cat.description || ""}
                  placeholder="Description"
                  onChange={(e) => {
                    const next = [...categories];
                    next[idx] = { ...cat, description: e.target.value };
                    onCategoriesChange(next);
                  }}
                  className="rounded border border-[#DCE8F0] px-2.5 py-1.5 sm:col-span-3"
                />

                <span className="truncate font-mono text-[11px] text-[#5E7688] sm:col-span-2">
                  /{cat.slug}
                </span>

                <input
                  type="number"
                  min={0}
                  aria-label={`Display order for ${cat.name}`}
                  value={cat.displayOrder}
                  onChange={(e) => {
                    const next = [...categories];
                    next[idx] = {
                      ...cat,
                      displayOrder: Number(e.target.value || 0),
                    };
                    onCategoriesChange(next);
                  }}
                  className="rounded border border-[#DCE8F0] px-2 py-1.5 sm:col-span-1"
                />

                <label className="flex items-center gap-1.5 sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={cat.isActive}
                    onChange={(e) => {
                      const next = [...categories];
                      next[idx] = { ...cat, isActive: e.target.checked };
                      onCategoriesChange(next);
                    }}
                  />
                  <span>Active</span>
                </label>

                <div className="flex items-center justify-end gap-2 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveRow(cat)}
                    className="rounded-lg bg-[#159ED1] px-3 py-1.5 font-semibold text-white hover:bg-[#1189B6]"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRow(cat)}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
