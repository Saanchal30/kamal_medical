import mongoose from "mongoose";
import { AppError } from "../../utils/appError.js";
import { slugify } from "../../utils/slug.js";
import { ProductModel } from "../products/product.model.js";
import { CategoryModel, toCategoryDto } from "./category.model.js";
import type { CreateCategoryInput, UpdateCategoryInput } from "./category.schema.js";
import type { CategoryDto } from "./category.types.js";

async function generateUniqueCategorySlug(name: string): Promise<string> {
  const base = slugify(name) || "category";
  let candidate = base;
  let counter = 2;

  while (await CategoryModel.exists({ slug: candidate })) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export async function listCategories(
  includeInactive = false
): Promise<CategoryDto[]> {
  const filter = includeInactive ? {} : { isActive: true };
  const docs = await CategoryModel.find(filter).sort({
    displayOrder: 1,
    name: 1,
  });
  return docs.map(toCategoryDto);
}

export async function createCategory(
  input: CreateCategoryInput
): Promise<CategoryDto> {
  const slug = await generateUniqueCategorySlug(input.name);
  const created = await CategoryModel.create({
    name: input.name,
    slug,
    description: input.description ?? null,
    iconName: input.iconName,
    imageUrl: input.imageUrl ?? null,
    displayOrder: input.displayOrder,
    isActive: input.isActive,
  });
  return toCategoryDto(created);
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput
): Promise<CategoryDto> {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest("Invalid category ID.");
  }

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.description !== undefined) updates.description = input.description;
  if (input.iconName !== undefined) updates.iconName = input.iconName;
  if (input.imageUrl !== undefined) updates.imageUrl = input.imageUrl;
  if (input.displayOrder !== undefined) updates.displayOrder = input.displayOrder;
  if (input.isActive !== undefined) updates.isActive = input.isActive;

  const updated = await CategoryModel.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw AppError.notFound("Category not found.");
  }
  return toCategoryDto(updated);
}

export async function deleteCategory(id: string): Promise<void> {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest("Invalid category ID.");
  }

  const existing = await CategoryModel.findById(id).lean();
  if (!existing) {
    throw AppError.notFound("Category not found.");
  }

  const hasProducts = await ProductModel.exists({ categoryId: id });
  if (hasProducts) {
    throw AppError.badRequest(
      "Cannot delete a category that still has products assigned."
    );
  }

  await CategoryModel.deleteOne({ _id: id });
}
