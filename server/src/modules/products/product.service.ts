import mongoose from "mongoose";
import { AppError } from "../../utils/appError.js";
import { parseCsvLine } from "../../utils/csv.js";
import { escapeRegex, slugify } from "../../utils/slug.js";
import { CategoryModel } from "../categories/category.model.js";
import {
  ProductModel,
  toAdminProduct,
  toPublicProduct,
} from "./product.model.js";
import {
  csvProductRowSchema,
  type CreateProductInput,
  type ListProductsQuery,
  type UpdateProductInput,
} from "./product.schema.js";
import type {
  AdminProductDto,
  CsvImportRowError,
  PublicProductDto,
} from "./product.types.js";

function computeDiscountPercent(mrp: number, price: number): number {
  if (mrp <= price || mrp <= 0) return 0;
  return Math.round(((mrp - price) / mrp) * 10000) / 100;
}

async function generateUniqueProductSlug(name: string): Promise<string> {
  const base = slugify(name) || "product";
  let candidate = base;
  let counter = 2;

  while (await ProductModel.exists({ slug: candidate })) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

async function ensureCategoryExists(categoryId: string): Promise<void> {
  if (!mongoose.isValidObjectId(categoryId)) {
    throw AppError.badRequest("Invalid category ID.");
  }
  const exists = await CategoryModel.exists({ _id: categoryId });
  if (!exists) {
    throw AppError.badRequest("Referenced category does not exist.");
  }
}

export async function listProducts(
  query: ListProductsQuery,
  isAdmin: boolean
): Promise<{
  products: Array<PublicProductDto | AdminProductDto>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  brands: string[];
}> {
  const filter: Record<string, unknown> = {};

  if (!query.includeInactive) {
    filter.isActive = true;
  }

  if (query.category && query.category !== "all") {
    if (query.category === "healthcare") {
      const groupCats = await CategoryModel.find({
        slug: { $in: ["health-devices", "first-aid", "nutrition"] },
      })
        .select("_id")
        .lean();
      filter.categoryId = { $in: groupCats.map((c) => c._id) };
    } else {
      const cat = await CategoryModel.findOne({
        slug: query.category.toLowerCase(),
      })
        .select("_id")
        .lean();
      if (!cat) {
        return {
          products: [],
          total: 0,
          page: query.page,
          limit: query.limit,
          totalPages: 0,
          brands: [],
        };
      }
      filter.categoryId = cat._id;
    }
  }

  if (query.brand && query.brand !== "all") {
    filter.brand = {
      $regex: `^${escapeRegex(query.brand)}$`,
      $options: "i",
    };
  }

  if (query.search) {
    const pattern = escapeRegex(query.search);
    filter.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { genericName: { $regex: pattern, $options: "i" } },
      { brand: { $regex: pattern, $options: "i" } },
      { sku: { $regex: pattern, $options: "i" } },
    ];
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceRange: Record<string, number> = {};
    if (query.minPrice !== undefined) priceRange.$gte = query.minPrice;
    if (query.maxPrice !== undefined) priceRange.$lte = query.maxPrice;
    filter.price = priceRange;
  }

  let sortSpec: Record<string, 1 | -1> = {
    isPopular: -1,
    isBestseller: -1,
    createdAt: -1,
  };
  if (query.sort === "price-asc") sortSpec = { price: 1 };
  else if (query.sort === "price-desc") sortSpec = { price: -1 };
  else if (query.sort === "newest") sortSpec = { createdAt: -1 };

  const skip = (query.page - 1) * query.limit;
  const brandFilter = query.includeInactive ? {} : { isActive: true };

  const [total, docs, rawBrands] = await Promise.all([
    ProductModel.countDocuments(filter),
    ProductModel.find(filter)
      .populate("categoryId", "name slug")
      .sort(sortSpec)
      .skip(skip)
      .limit(query.limit),
    ProductModel.distinct("brand", brandFilter),
  ]);

  const brands = (rawBrands as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b));
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  const serialize = isAdmin && query.includeInactive ? toAdminProduct : toPublicProduct;

  return {
    products: docs.map(serialize),
    total,
    page: query.page,
    limit: query.limit,
    totalPages,
    brands,
  };
}

export async function getPublicProductBySlug(slug: string): Promise<{
  product: PublicProductDto;
  related: PublicProductDto[];
}> {
  const doc = await ProductModel.findOne({
    slug: slug.toLowerCase(),
    isActive: true,
  }).populate("categoryId", "name slug");

  if (!doc) {
    throw AppError.notFound("Product not found.");
  }

  const product = toPublicProduct(doc);
  const relatedDocs = await ProductModel.find({
    isActive: true,
    categoryId: product.categoryId,
    _id: { $ne: doc._id },
  })
    .populate("categoryId", "name slug")
    .sort({ isPopular: -1, createdAt: -1 })
    .limit(4);

  return {
    product,
    related: relatedDocs.map(toPublicProduct),
  };
}

export async function getAdminProductById(id: string): Promise<AdminProductDto> {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest("Invalid product ID.");
  }

  const doc = await ProductModel.findById(id).populate("categoryId", "name slug");
  if (!doc) {
    throw AppError.notFound("Product not found.");
  }
  return toAdminProduct(doc);
}

export async function createProduct(
  input: CreateProductInput
): Promise<AdminProductDto> {
  await ensureCategoryExists(input.categoryId);

  const existingSku = await ProductModel.exists({ sku: input.sku });
  if (existingSku) {
    throw AppError.conflict(`A product with SKU "${input.sku}" already exists.`);
  }

  const slug = await generateUniqueProductSlug(input.name);
  const discountPercent = computeDiscountPercent(input.mrp, input.price);
  const galleryUrls =
    input.galleryUrls && input.galleryUrls.length > 0
      ? input.galleryUrls
      : [input.imageUrl];

  // Stock is initialized to 0 in Milestone 3 (batch/stock management belongs to Milestone 4).
  const created = await ProductModel.create({
    sku: input.sku,
    name: input.name,
    genericName: input.genericName ?? null,
    slug,
    brand: input.brand,
    manufacturer: input.manufacturer ?? null,
    categoryId: input.categoryId,
    description: input.description,
    composition: input.composition ?? null,
    strength: input.strength ?? null,
    dosageForm: input.dosageForm ?? null,
    packSize: input.packSize ?? null,
    usageInfo: input.usageInfo ?? null,
    purchasePrice: input.purchasePrice ?? null,
    mrp: input.mrp,
    price: input.price,
    discountPercent,
    gstPercent: input.gstPercent,
    stock: 0,
    minStockAlert: input.minStockAlert,
    requiresPrescription: input.requiresPrescription,
    isPopular: input.isPopular,
    isBestseller: input.isBestseller,
    isFeatured: input.isFeatured,
    showOnHomepage: input.showOnHomepage,
    isActive: input.isActive,
    imageUrl: input.imageUrl,
    galleryUrls,
  });

  const populated = await ProductModel.findById(created._id).populate(
    "categoryId",
    "name slug"
  );
  return toAdminProduct(populated!);
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput
): Promise<AdminProductDto> {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest("Invalid product ID.");
  }

  const existing = await ProductModel.findById(id);
  if (!existing) {
    throw AppError.notFound("Product not found.");
  }

  if (input.categoryId !== undefined) {
    await ensureCategoryExists(input.categoryId);
  }

  if (input.sku !== undefined && input.sku !== existing.sku) {
    const dupSku = await ProductModel.exists({
      sku: input.sku,
      _id: { $ne: existing._id },
    });
    if (dupSku) {
      throw AppError.conflict(`A product with SKU "${input.sku}" already exists.`);
    }
  }

  const nextMrp = input.mrp ?? existing.mrp;
  const nextPrice = input.price ?? existing.price;
  if (nextPrice > nextMrp) {
    throw AppError.badRequest("Selling price cannot exceed MRP.");
  }

  const nextDiscount = computeDiscountPercent(nextMrp, nextPrice);

  if (input.sku !== undefined) existing.sku = input.sku;
  if (input.name !== undefined) existing.name = input.name;
  if (input.genericName !== undefined) existing.genericName = input.genericName;
  if (input.brand !== undefined) existing.brand = input.brand;
  if (input.manufacturer !== undefined) existing.manufacturer = input.manufacturer;
  if (input.categoryId !== undefined) {
    existing.categoryId = new mongoose.Types.ObjectId(input.categoryId);
  }
  if (input.description !== undefined) existing.description = input.description;
  if (input.composition !== undefined) existing.composition = input.composition;
  if (input.strength !== undefined) existing.strength = input.strength;
  if (input.dosageForm !== undefined) existing.dosageForm = input.dosageForm;
  if (input.packSize !== undefined) existing.packSize = input.packSize;
  if (input.usageInfo !== undefined) existing.usageInfo = input.usageInfo;
  if (input.purchasePrice !== undefined) existing.purchasePrice = input.purchasePrice;
  existing.mrp = nextMrp;
  existing.price = nextPrice;
  existing.discountPercent = nextDiscount;
  if (input.gstPercent !== undefined) existing.gstPercent = input.gstPercent;
  if (input.minStockAlert !== undefined) existing.minStockAlert = input.minStockAlert;
  if (input.requiresPrescription !== undefined) {
    existing.requiresPrescription = input.requiresPrescription;
  }
  if (input.isPopular !== undefined) existing.isPopular = input.isPopular;
  if (input.isBestseller !== undefined) existing.isBestseller = input.isBestseller;
  if (input.isFeatured !== undefined) existing.isFeatured = input.isFeatured;
  if (input.showOnHomepage !== undefined) {
    existing.showOnHomepage = input.showOnHomepage;
  }
  if (input.isActive !== undefined) existing.isActive = input.isActive;
  if (input.imageUrl !== undefined) existing.imageUrl = input.imageUrl;
  if (input.galleryUrls !== undefined) {
    existing.galleryUrls =
      input.galleryUrls.length > 0 ? input.galleryUrls : [existing.imageUrl];
  } else if (input.imageUrl !== undefined && existing.galleryUrls.length === 0) {
    existing.galleryUrls = [input.imageUrl];
  }

  await existing.save();

  const populated = await ProductModel.findById(existing._id).populate(
    "categoryId",
    "name slug"
  );
  return toAdminProduct(populated!);
}

export async function softArchiveProduct(id: string): Promise<AdminProductDto> {
  if (!mongoose.isValidObjectId(id)) {
    throw AppError.badRequest("Invalid product ID.");
  }

  const archived = await ProductModel.findByIdAndUpdate(
    id,
    { $set: { isActive: false } },
    { new: true }
  ).populate("categoryId", "name slug");

  if (!archived) {
    throw AppError.notFound("Product not found.");
  }
  return toAdminProduct(archived);
}

export async function importProductsFromCsv(csvText: string): Promise<{
  importedCount: number;
  failedCount: number;
  errors: CsvImportRowError[];
}> {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw AppError.badRequest(
      "CSV must include a header row and at least one product row."
    );
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const colIndex = (name: string) => headers.indexOf(name);

  const categories = await CategoryModel.find().select("_id name slug").lean();
  const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c._id]));
  const catBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c._id]));

  const existingSkus = new Set(
    (await ProductModel.find().select("sku").lean()).map((p) => p.sku)
  );
  const existingSlugs = new Set(
    (await ProductModel.find().select("slug").lean()).map((p) => p.slug)
  );

  const errors: CsvImportRowError[] = [];
  let importedCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const rowNumber = i + 1;
    const cols = parseCsvLine(lines[i]);
    const get = (field: string): string => {
      const idx = colIndex(field);
      return idx >= 0 ? cols[idx] ?? "" : "";
    };

    const rawSku = get("sku");
    const rawMrp = get("mrp");
    const rawPrice = get("price");
    const rawPurchasePrice = get("purchase_price");
    const rawGst = get("gst_percent");
    const rawMinStock = get("min_stock_alert");
    const rawRx = get("requires_prescription").toLowerCase();

    const mrpNum = rawMrp ? Number(rawMrp) : NaN;
    const priceNum = rawPrice ? Number(rawPrice) : NaN;
    const purchaseNum = rawPurchasePrice ? Number(rawPurchasePrice) : null;
    const gstNum = rawGst ? Number(rawGst) : 0;
    const minStockNum = rawMinStock ? Number(rawMinStock) : 10;

    if (
      Number.isNaN(mrpNum) ||
      Number.isNaN(priceNum) ||
      (purchaseNum !== null && Number.isNaN(purchaseNum)) ||
      Number.isNaN(gstNum) ||
      Number.isNaN(minStockNum)
    ) {
      errors.push({
        row: rowNumber,
        ...(rawSku ? { sku: rawSku } : {}),
        message: "Numeric fields (mrp, price, purchase_price, gst_percent, min_stock_alert) must be valid numbers.",
      });
      continue;
    }

    const parsed = csvProductRowSchema.safeParse({
      sku: rawSku,
      name: get("name"),
      genericName: get("generic_name") || null,
      brand: get("brand"),
      manufacturer: get("manufacturer") || null,
      category: get("category"),
      description: get("description") || `${get("name")} by ${get("brand")}`.trim(),
      composition: get("composition") || null,
      strength: get("strength") || null,
      dosageForm: get("dosage_form") || null,
      packSize: get("pack_size") || null,
      usageInfo: get("usage_info") || null,
      purchasePrice: purchaseNum,
      mrp: mrpNum,
      price: priceNum,
      gstPercent: gstNum,
      minStockAlert: minStockNum,
      requiresPrescription: ["true", "yes", "1"].includes(rawRx),
      imageUrl: get("image_url") || "/images/products/medicine-strip.svg",
    });

    if (!parsed.success) {
      const msg = parsed.error.issues.map((issue) => issue.message).join(" ");
      errors.push({
        row: rowNumber,
        ...(rawSku ? { sku: rawSku } : {}),
        message: msg,
      });
      continue;
    }

    const row = parsed.data;
    if (existingSkus.has(row.sku)) {
      errors.push({
        row: rowNumber,
        sku: row.sku,
        message: `Duplicate SKU "${row.sku}".`,
      });
      continue;
    }

    const catKey = row.category.toLowerCase();
    const categoryId = catBySlug.get(catKey) ?? catByName.get(catKey);
    if (!categoryId) {
      errors.push({
        row: rowNumber,
        sku: row.sku,
        message: `Category "${row.category}" was not found.`,
      });
      continue;
    }

    const baseSlug = slugify(row.name) || "product";
    let slug = baseSlug;
    let counter = 2;
    while (existingSlugs.has(slug)) {
      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    await ProductModel.create({
      sku: row.sku,
      name: row.name,
      genericName: row.genericName ?? null,
      slug,
      brand: row.brand,
      manufacturer: row.manufacturer ?? null,
      categoryId,
      description: row.description,
      composition: row.composition ?? null,
      strength: row.strength ?? null,
      dosageForm: row.dosageForm ?? null,
      packSize: row.packSize ?? null,
      usageInfo: row.usageInfo ?? null,
      purchasePrice: row.purchasePrice ?? null,
      mrp: row.mrp,
      price: row.price,
      discountPercent: computeDiscountPercent(row.mrp, row.price),
      gstPercent: row.gstPercent,
      stock: 0,
      minStockAlert: row.minStockAlert,
      requiresPrescription: row.requiresPrescription,
      isPopular: false,
      isBestseller: false,
      isFeatured: false,
      showOnHomepage: true,
      isActive: true,
      imageUrl: row.imageUrl,
      galleryUrls: [row.imageUrl],
    });

    existingSkus.add(row.sku);
    existingSlugs.add(slug);
    importedCount += 1;
  }

  return {
    importedCount,
    failedCount: errors.length,
    errors,
  };
}
