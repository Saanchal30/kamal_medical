import type {
  AdminProduct,
  AdminProductListResponse,
  CsvImportResult,
  Product,
  ProductListResponse,
  ProductSortOption,
} from "../types/catalog";
import { api } from "./api";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ProductQueryParams {
  search?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSortOption;
  page?: number;
  limit?: number;
  includeInactive?: boolean;
}

export interface ProductInputPayload {
  sku: string;
  name: string;
  genericName?: string | null;
  brand: string;
  manufacturer?: string | null;
  categoryId: string;
  description: string;
  composition?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  packSize?: string | null;
  usageInfo?: string | null;
  purchasePrice?: number | null;
  mrp: number;
  price: number;
  gstPercent: number;
  minStockAlert: number;
  requiresPrescription: boolean;
  isPopular: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  showOnHomepage: boolean;
  isActive: boolean;
  imageUrl: string;
  galleryUrls?: string[];
}

export async function fetchPublicProducts(
  params: Omit<ProductQueryParams, "includeInactive">
): Promise<ProductListResponse> {
  const res = await api.get<ApiSuccess<ProductListResponse>>("/products", {
    params,
  });
  return res.data.data;
}

export async function fetchAdminProducts(
  params: ProductQueryParams
): Promise<AdminProductListResponse> {
  const res = await api.get<ApiSuccess<AdminProductListResponse>>("/products", {
    params: { ...params, includeInactive: true },
  });
  return res.data.data;
}

export async function fetchProductBySlug(slug: string): Promise<{
  product: Product;
  related: Product[];
}> {
  const res = await api.get<ApiSuccess<{ product: Product; related: Product[] }>>(
    `/products/slug/${encodeURIComponent(slug)}`
  );
  return res.data.data;
}

export async function fetchAdminProductById(id: string): Promise<AdminProduct> {
  const res = await api.get<ApiSuccess<{ product: AdminProduct }>>(
    `/products/${id}`
  );
  return res.data.data.product;
}

export async function createProduct(
  payload: ProductInputPayload
): Promise<AdminProduct> {
  const res = await api.post<ApiSuccess<{ product: AdminProduct }>>(
    "/products",
    payload
  );
  return res.data.data.product;
}

export async function updateProduct(
  id: string,
  payload: Partial<ProductInputPayload>
): Promise<AdminProduct> {
  const res = await api.patch<ApiSuccess<{ product: AdminProduct }>>(
    `/products/${id}`,
    payload
  );
  return res.data.data.product;
}

export async function archiveProduct(id: string): Promise<AdminProduct> {
  const res = await api.delete<ApiSuccess<{ archived: boolean; product: AdminProduct }>>(
    `/products/${id}`
  );
  return res.data.data.product;
}

export async function importProductsCsv(csv: string): Promise<CsvImportResult> {
  const res = await api.post<ApiSuccess<CsvImportResult>>("/products/import", {
    csv,
  });
  return res.data.data;
}
