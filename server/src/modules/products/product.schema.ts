import mongoose from "mongoose";
import { z } from "zod";
import { safeImageUrl } from "../categories/category.schema.js";

const optionalNullableText = (max: number) =>
  z
    .union([
      z.string().trim().max(max).transform((val) => (val.length > 0 ? val : null)),
      z.null(),
    ])
    .optional();

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.isValidObjectId(val), "Invalid category ID.");

export const createProductSchema = z
  .object({
    sku: z.string().trim().min(2, "SKU must be at least 2 characters.").max(40),
    name: z.string().trim().min(2, "Product name must be at least 2 characters.").max(160),
    genericName: optionalNullableText(160),
    brand: z.string().trim().min(1, "Brand is required.").max(100),
    manufacturer: optionalNullableText(140),
    categoryId: objectIdSchema,
    description: z
      .string()
      .trim()
      .min(5, "Description must be at least 5 characters.")
      .max(3000),
    composition: optionalNullableText(400),
    strength: optionalNullableText(80),
    dosageForm: optionalNullableText(80),
    packSize: optionalNullableText(80),
    usageInfo: optionalNullableText(1000),
    purchasePrice: z.number().min(0, "Purchase price cannot be negative.").nullable().optional(),
    mrp: z.number().positive("MRP must be greater than 0."),
    price: z.number().positive("Selling price must be greater than 0."),
    gstPercent: z.number().min(0).max(28, "GST must be between 0 and 28.").default(0),
    stock: z.number().int("Stock must be an integer.").min(0, "Stock cannot be negative.").default(0),
    minStockAlert: z.number().int().min(0).default(10),
    requiresPrescription: z.boolean().default(false),
    isPopular: z.boolean().default(false),
    isBestseller: z.boolean().default(false),
    isFeatured: z.boolean().default(false),
    showOnHomepage: z.boolean().default(true),
    isActive: z.boolean().default(true),
    imageUrl: safeImageUrl,
    galleryUrls: z.array(safeImageUrl).max(10).optional(),
  })
  .strict()
  .refine((data) => data.price <= data.mrp, {
    message: "Selling price cannot exceed MRP.",
    path: ["price"],
  });

export const updateProductSchema = z
  .object({
    sku: z.string().trim().min(2).max(40).optional(),
    name: z.string().trim().min(2).max(160).optional(),
    genericName: optionalNullableText(160),
    brand: z.string().trim().min(1).max(100).optional(),
    manufacturer: optionalNullableText(140),
    categoryId: objectIdSchema.optional(),
    description: z.string().trim().min(5).max(3000).optional(),
    composition: optionalNullableText(400),
    strength: optionalNullableText(80),
    dosageForm: optionalNullableText(80),
    packSize: optionalNullableText(80),
    usageInfo: optionalNullableText(1000),
    purchasePrice: z.number().min(0).nullable().optional(),
    mrp: z.number().positive().optional(),
    price: z.number().positive().optional(),
    gstPercent: z.number().min(0).max(28).optional(),
    minStockAlert: z.number().int().min(0).optional(),
    requiresPrescription: z.boolean().optional(),
    isPopular: z.boolean().optional(),
    isBestseller: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    showOnHomepage: z.boolean().optional(),
    isActive: z.boolean().optional(),
    imageUrl: safeImageUrl.optional(),
    galleryUrls: z.array(safeImageUrl).max(10).optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one product field must be provided."
  );

export const listProductsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(["popular", "price-asc", "price-desc", "newest"]).default("popular"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const csvImportBodySchema = z
  .object({
    csv: z.string().trim().min(1, "CSV content cannot be empty.").max(1024 * 1024),
  })
  .strict();

export const csvProductRowSchema = z
  .object({
    sku: z.string().trim().min(2, "SKU must be at least 2 characters.").max(40),
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(160),
    genericName: optionalNullableText(160),
    brand: z.string().trim().min(1, "Brand is required.").max(100),
    manufacturer: optionalNullableText(140),
    category: z.string().trim().min(1, "Category is required.").max(80),
    description: z.string().trim().min(5, "Description must be at least 5 characters.").max(3000),
    composition: optionalNullableText(400),
    strength: optionalNullableText(80),
    dosageForm: optionalNullableText(80),
    packSize: optionalNullableText(80),
    usageInfo: optionalNullableText(1000),
    purchasePrice: z.number().min(0, "Purchase price cannot be negative.").nullable().optional(),
    mrp: z.number().positive("MRP must be greater than 0."),
    price: z.number().positive("Selling price must be greater than 0."),
    gstPercent: z.number().min(0).max(28, "GST must be between 0 and 28.").default(0),
    minStockAlert: z.number().int().min(0).default(10),
    requiresPrescription: z.boolean().default(false),
    imageUrl: safeImageUrl.default("/images/products/medicine-strip.svg"),
  })
  .refine((data) => data.price <= data.mrp, {
    message: "Selling price cannot exceed MRP.",
    path: ["price"],
  });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
