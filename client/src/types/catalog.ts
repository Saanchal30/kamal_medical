export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  genericName: string | null;
  slug: string;
  brand: string;
  manufacturer: string | null;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  description: string;
  composition: string | null;
  strength: string | null;
  dosageForm: string | null;
  packSize: string | null;
  usageInfo: string | null;
  mrp: number;
  price: number;
  discountPercent: number;
  gstPercent: number;
  stock: number;
  minStockAlert: number;
  requiresPrescription: boolean;
  isPopular: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  showOnHomepage: boolean;
  isActive: boolean;
  imageUrl: string;
  galleryUrls: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminProduct extends Product {
  purchasePrice: number | null;
}

export type ProductSortOption = "popular" | "price-asc" | "price-desc" | "newest";

export interface ProductListResponse {
  products: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  brands: string[];
}

export interface AdminProductListResponse {
  products: AdminProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  brands: string[];
}

export interface CsvImportResult {
  importedCount: number;
  failedCount: number;
  errors: Array<{ row: number; sku?: string; message: string }>;
}
