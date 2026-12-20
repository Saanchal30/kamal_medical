import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { AdminProductDto, PublicProductDto } from "./product.types.js";

export interface ProductDocument extends Document {
  _id: mongoose.Types.ObjectId;
  sku: string;
  name: string;
  genericName: string | null;
  slug: string;
  brand: string;
  manufacturer: string | null;
  categoryId: mongoose.Types.ObjectId;
  description: string;
  composition: string | null;
  strength: string | null;
  dosageForm: string | null;
  packSize: string | null;
  usageInfo: string | null;
  purchasePrice: number | null;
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
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<ProductDocument>(
  {
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    genericName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 200,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    manufacturer: {
      type: String,
      default: null,
      trim: true,
      maxlength: 140,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 3000,
    },
    composition: {
      type: String,
      default: null,
      trim: true,
      maxlength: 400,
    },
    strength: {
      type: String,
      default: null,
      trim: true,
      maxlength: 80,
    },
    dosageForm: {
      type: String,
      default: null,
      trim: true,
      maxlength: 80,
    },
    packSize: {
      type: String,
      default: null,
      trim: true,
      maxlength: 80,
    },
    usageInfo: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
    purchasePrice: {
      type: Number,
      default: null,
      min: 0,
    },
    mrp: {
      type: Number,
      required: true,
      min: 0.01,
    },
    price: {
      type: Number,
      required: true,
      min: 0.01,
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    gstPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 28,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Stock must be an integer.",
      },
    },
    minStockAlert: {
      type: Number,
      default: 10,
      min: 0,
    },
    requiresPrescription: {
      type: Boolean,
      default: false,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isBestseller: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    showOnHomepage: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    galleryUrls: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productSchema.index({ isActive: 1, categoryId: 1, price: 1 });
productSchema.index({ isActive: 1, brand: 1 });
productSchema.index({ isActive: 1, isPopular: -1, isBestseller: -1, createdAt: -1 });

export const ProductModel: Model<ProductDocument> =
  (mongoose.models.Product as Model<ProductDocument> | undefined) ??
  mongoose.model<ProductDocument>("Product", productSchema);

export interface PopulatedCategoryMeta {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
}

function extractCategoryMeta(
  categoryField: mongoose.Types.ObjectId | PopulatedCategoryMeta
): { categoryId: string; categoryName?: string; categorySlug?: string } {
  if (
    categoryField &&
    typeof categoryField === "object" &&
    "name" in categoryField &&
    "slug" in categoryField
  ) {
    return {
      categoryId: categoryField._id.toString(),
      categoryName: categoryField.name,
      categorySlug: categoryField.slug,
    };
  }
  return { categoryId: categoryField.toString() };
}

export function toPublicProduct(
  doc: ProductDocument | (Omit<ProductDocument, "categoryId"> & { categoryId: mongoose.Types.ObjectId | PopulatedCategoryMeta })
): PublicProductDto {
  const cat = extractCategoryMeta(
    doc.categoryId as mongoose.Types.ObjectId | PopulatedCategoryMeta
  );
  const gallery =
    Array.isArray(doc.galleryUrls) && doc.galleryUrls.length > 0
      ? doc.galleryUrls
      : [doc.imageUrl];

  return {
    id: doc._id.toString(),
    sku: doc.sku,
    name: doc.name,
    genericName: doc.genericName ?? null,
    slug: doc.slug,
    brand: doc.brand,
    manufacturer: doc.manufacturer ?? null,
    categoryId: cat.categoryId,
    ...(cat.categoryName ? { categoryName: cat.categoryName } : {}),
    ...(cat.categorySlug ? { categorySlug: cat.categorySlug } : {}),
    description: doc.description,
    composition: doc.composition ?? null,
    strength: doc.strength ?? null,
    dosageForm: doc.dosageForm ?? null,
    packSize: doc.packSize ?? null,
    usageInfo: doc.usageInfo ?? null,
    mrp: doc.mrp,
    price: doc.price,
    discountPercent: doc.discountPercent,
    gstPercent: doc.gstPercent,
    stock: doc.stock,
    minStockAlert: doc.minStockAlert,
    requiresPrescription: doc.requiresPrescription,
    isPopular: doc.isPopular,
    isBestseller: doc.isBestseller,
    isFeatured: doc.isFeatured,
    showOnHomepage: doc.showOnHomepage,
    isActive: doc.isActive,
    imageUrl: doc.imageUrl,
    galleryUrls: gallery,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toAdminProduct(
  doc: ProductDocument | (Omit<ProductDocument, "categoryId"> & { categoryId: mongoose.Types.ObjectId | PopulatedCategoryMeta })
): AdminProductDto {
  return {
    ...toPublicProduct(doc),
    purchasePrice:
      doc.purchasePrice !== null && doc.purchasePrice !== undefined
        ? doc.purchasePrice
        : null,
  };
}
