export interface PublicProductDto {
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

export interface AdminProductDto extends PublicProductDto {
  purchasePrice: number | null;
}

export type ProductSortOption = "popular" | "price-asc" | "price-desc" | "newest";

export interface CsvImportRowError {
  row: number;
  sku?: string;
  message: string;
}
