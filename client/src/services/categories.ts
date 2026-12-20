import type { Category } from "../types/catalog";
import { api } from "./api";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const res = await api.get<ApiSuccess<{ categories: Category[] }>>("/categories", {
    params: includeInactive ? { includeInactive: "true" } : undefined,
  });
  return res.data.data.categories;
}

export async function createCategory(payload: {
  name: string;
  description?: string | null;
  iconName: string;
  imageUrl?: string | null;
  displayOrder: number;
  isActive: boolean;
}): Promise<Category> {
  const res = await api.post<ApiSuccess<{ category: Category }>>(
    "/categories",
    payload
  );
  return res.data.data.category;
}

export async function updateCategory(
  id: string,
  payload: Partial<{
    name: string;
    description: string | null;
    iconName: string;
    imageUrl: string | null;
    displayOrder: number;
    isActive: boolean;
  }>
): Promise<Category> {
  const res = await api.patch<ApiSuccess<{ category: Category }>>(
    `/categories/${id}`,
    payload
  );
  return res.data.data.category;
}

export async function deleteCategory(id: string): Promise<void> {
  await api.delete(`/categories/${id}`);
}
