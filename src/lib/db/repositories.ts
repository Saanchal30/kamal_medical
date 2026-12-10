import crypto from "node:crypto";
import { getDb, type DbQueryRunner } from "./client";
import { ensureSeeded } from "./seed";
import type {
  AccountStatus,
  AuditLogRecord,
  BannerRecord,
  BatchAllocation,
  CategoryRecord,
  ContactMessageRecord,
  CustomerSummaryRecord,
  HomepageSectionsConfig,
  InventoryTransactionRecord,
  NotificationRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PrescriptionHistoryRecord,
  PrescriptionRecord,
  PrescriptionStatus,
  ProductBatchRecord,
  ProductRecord,
  RefundRecord,
  SocialLinksConfig,
  StoreSettingsRecord,
  SupplierRecord,
  UserRecord,
} from "../types";

export function toBool(v: unknown): boolean {
  return v === true || v === 1 || v === "1" || v === "true";
}

export function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

function mapCategory(row: Record<string, unknown>): CategoryRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: row.description ? String(row.description) : null,
    iconName: String(row.icon_name || "Pill"),
    imageUrl: row.image_url ? String(row.image_url) : null,
    displayOrder: Number(row.display_order ?? 0),
    isActive: toBool(row.is_active),
  };
}

function mapProduct(row: Record<string, unknown>): ProductRecord {
  let gallery: string[] = [];
  try {
    const parsed = JSON.parse(String(row.gallery_urls || "[]"));
    if (Array.isArray(parsed)) gallery = parsed.map(String);
  } catch {
    gallery = [];
  }
  const imageUrl = String(
    row.image_url || "/images/products/medicine-strip.svg"
  );
  if (gallery.length === 0) gallery = [imageUrl];

  return {
    id: String(row.id),
    sku: String(row.sku),
    name: String(row.name),
    genericName: row.generic_name ? String(row.generic_name) : null,
    slug: String(row.slug),
    brand: String(row.brand),
    manufacturer: row.manufacturer ? String(row.manufacturer) : null,
    categoryId: String(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    categorySlug: row.category_slug ? String(row.category_slug) : undefined,
    description: String(row.description),
    composition: row.composition ? String(row.composition) : null,
    strength: row.strength ? String(row.strength) : null,
    dosageForm: row.dosage_form ? String(row.dosage_form) : null,
    packSize: row.pack_size ? String(row.pack_size) : null,
    usageInfo: row.usage_info ? String(row.usage_info) : null,
    purchasePrice:
      row.purchase_price !== null && row.purchase_price !== undefined
        ? Number(row.purchase_price)
        : null,
    mrp: Number(row.mrp),
    price: Number(row.price),
    discountPercent: Number(row.discount_percent ?? 0),
    gstPercent: Number(row.gst_percent ?? 0),
    stock: Number(row.stock ?? 0),
    minStockAlert: Number(row.min_stock_alert ?? 10),
    requiresPrescription: toBool(row.requires_prescription),
    isPopular: toBool(row.is_popular),
    isBestseller: toBool(row.is_bestseller),
    isFeatured: toBool(row.is_featured),
    showOnHomepage:
      row.show_on_homepage === undefined ? true : toBool(row.show_on_homepage),
    isActive: toBool(row.is_active),
    imageUrl,
    galleryUrls: gallery,
    isSampleData: toBool(row.is_sample_data),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at || row.created_at),
  };
}

function mapBanner(row: Record<string, unknown>): BannerRecord {
  return {
    id: String(row.id),
    slot: String(row.slot),
    badge: row.badge ? String(row.badge) : null,
    title: String(row.title),
    subtitle: row.subtitle ? String(row.subtitle) : null,
    ctaLabel: String(row.cta_label),
    ctaHref: String(row.cta_href),
    imageUrl: String(row.image_url),
    bgTone: String(row.bg_tone || "blue"),
    displayOrder: Number(row.display_order ?? 0),
    isActive: toBool(row.is_active),
  };
}

const DEFAULT_SECTIONS: HomepageSectionsConfig = {
  hero: true,
  categories: true,
  banners: true,
  showcase: true,
  bestSellers: true,
  medicines: true,
  recent: true,
  aboutStore: true,
  trustStrip: true,
  ownerIntro: true,
};

function mapStoreSettings(row: Record<string, unknown>): StoreSettingsRecord {
  let socialLinks: SocialLinksConfig = {};
  try {
    socialLinks = JSON.parse(String(row.social_links || "{}")) as SocialLinksConfig;
  } catch {
    socialLinks = {};
  }
  let homepageSections: HomepageSectionsConfig = { ...DEFAULT_SECTIONS };
  try {
    const parsed = JSON.parse(String(row.homepage_sections || "{}"));
    homepageSections = { ...DEFAULT_SECTIONS, ...parsed };
  } catch {
    homepageSections = { ...DEFAULT_SECTIONS };
  }

  return {
    id: String(row.id),
    storeName: String(row.store_name),
    tagline: String(row.tagline),
    logoUrl: String(row.logo_url || "/images/logo/kamal-logo.svg"),
    announcementText: String(row.announcement_text),
    heroBadge: String(row.hero_badge || "YOUR TRUSTED HEALTHCARE PARTNER"),
    heroHeading: String(row.hero_heading || "Your Health, Our Priority."),
    heroDescription: String(
      row.hero_description ||
        "Kamal Medical Store brings genuine medicines, daily healthcare essentials, vitamins, and personal care products together with dependable neighbourhood service and attentive customer assistance."
    ),
    ownerName: String(row.owner_name),
    ownerRole: String(row.owner_role),
    ownerBio: String(row.owner_bio),
    ownerImageUrl: String(row.owner_image_url),
    storeImageUrl: String(row.store_image_url),
    addressLine: String(row.address_line),
    cityStatePin: String(row.city_state_pin),
    phone: String(row.phone),
    whatsappNumber: String(row.whatsapp_number),
    email: String(row.email),
    businessHours: String(row.business_hours),
    mapEmbedUrl: String(row.map_embed_url || ""),
    gstin: String(row.gstin || ""),
    minOrderValue: Number(row.min_order_value ?? 0),
    codEnabled: toBool(row.cod_enabled),
    storePickupEnabled: toBool(row.store_pickup_enabled),
    onlinePaymentEnabled: toBool(row.online_payment_enabled),
    onlinePaymentLabel: String(row.online_payment_label),
    deliveryFee: Number(row.delivery_fee ?? 0),
    freeDeliveryThreshold: Number(row.free_delivery_threshold ?? 0),
    socialLinks,
    homepageSections,
    updatedAt: String(row.updated_at),
  };
}

export function normalizeOrderStatus(raw: string): OrderStatus {
  if (raw === "PENDING_VERIFICATION") return "PRESCRIPTION_VERIFICATION";
  const valid: OrderStatus[] = [
    "PENDING",
    "CONFIRMED",
    "PRESCRIPTION_VERIFICATION",
    "PROCESSING",
    "READY_FOR_DISPATCH",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
  ];
  return valid.includes(raw as OrderStatus) ? (raw as OrderStatus) : "PENDING";
}

export function normalizeRxStatus(
  raw: string
): Exclude<PrescriptionStatus, "NOT_REQUIRED"> {
  if (raw === "PENDING_REVIEW") return "PENDING_VERIFICATION";
  const valid = [
    "PENDING_VERIFICATION",
    "APPROVED",
    "REJECTED",
    "ADDITIONAL_INFO_REQUIRED",
  ];
  return valid.includes(raw)
    ? (raw as Exclude<PrescriptionStatus, "NOT_REQUIRED">)
    : "PENDING_VERIFICATION";
}

function mapOrder(row: Record<string, unknown>): OrderRecord {
  const rxRaw = String(row.prescription_status || "NOT_REQUIRED");
  const rxStatus: PrescriptionStatus =
    rxRaw === "NOT_REQUIRED" ? "NOT_REQUIRED" : normalizeRxStatus(rxRaw);

  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    userId: row.user_id ? String(row.user_id) : null,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email),
    address: String(row.address),
    city: String(row.city),
    state: String(row.state),
    pincode: String(row.pincode),
    paymentMethod: String(row.payment_method) as PaymentMethod,
    paymentStatus: String(row.payment_status) as PaymentStatus,
    orderStatus: normalizeOrderStatus(String(row.order_status)),
    requiresPrescription: toBool(row.requires_prescription),
    prescriptionStatus: rxStatus,
    prescriptionNotes: row.prescription_notes
      ? String(row.prescription_notes)
      : null,
    subtotal: Number(row.subtotal),
    discountTotal: Number(row.discount_total ?? 0),
    taxTotal: Number(row.tax_total ?? 0),
    deliveryFee: Number(row.delivery_fee ?? 0),
    totalAmount: Number(row.total_amount),
    notes: row.notes ? String(row.notes) : null,
    internalNotes: row.internal_notes ? String(row.internal_notes) : null,
    stockDeducted:
      row.stock_deducted === undefined ? true : toBool(row.stock_deducted),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapOrderItem(row: Record<string, unknown>): OrderItemRecord {
  let allocations: BatchAllocation[] = [];
  try {
    const parsed = JSON.parse(String(row.batch_allocations || "[]"));
    if (Array.isArray(parsed)) allocations = parsed;
  } catch {
    allocations = [];
  }
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    productId: String(row.product_id),
    productName: String(row.product_name),
    productSku: String(row.product_sku),
    mrp: Number(row.mrp ?? row.unit_price),
    unitPrice: Number(row.unit_price),
    gstPercent: Number(row.gst_percent ?? 0),
    taxAmount: Number(row.tax_amount ?? 0),
    costPrice:
      row.cost_price !== null && row.cost_price !== undefined
        ? Number(row.cost_price)
        : null,
    quantity: Number(row.quantity),
    requiresPrescription: toBool(row.requires_prescription),
    batchAllocations: allocations,
  };
}

function mapPrescription(row: Record<string, unknown>): PrescriptionRecord {
  return {
    id: String(row.id),
    orderId: row.order_id ? String(row.order_id) : null,
    orderNumber: row.order_number ? String(row.order_number) : null,
    userId: row.user_id ? String(row.user_id) : null,
    patientName: String(row.patient_name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : null,
    fulfillmentType:
      row.fulfillment_type === "STORE_PICKUP" ? "STORE_PICKUP" : "DELIVERY",
    deliveryAddress: row.delivery_address ? String(row.delivery_address) : null,
    city: row.city ? String(row.city) : null,
    state: row.state ? String(row.state) : null,
    pincode: row.pincode ? String(row.pincode) : null,
    customerNotes: row.customer_notes ? String(row.customer_notes) : null,
    fileName: String(row.file_name),
    fileUrl: `/api/prescriptions/${String(row.id)}/file`,
    mimeType: String(row.mime_type),
    status: normalizeRxStatus(String(row.status)),
    reviewerNotes: row.reviewer_notes ? String(row.reviewer_notes) : null,
    reviewedByUserId: row.reviewed_by_user_id
      ? String(row.reviewed_by_user_id)
      : null,
    reviewedByName: row.reviewed_by_name ? String(row.reviewed_by_name) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    createdAt: String(row.created_at),
  };
}

export async function syncProductSellableStock(
  runner: DbQueryRunner,
  productId: string
): Promise<number> {
  const today = todayISODate();
  const row = await runner.queryOne<{ total: number | string | null }>(
    `SELECT COALESCE(SUM(quantity_available), 0) as total
     FROM product_batches
     WHERE product_id = $1 AND is_active = $2 AND expiry_date > $3`,
    [productId, true, today]
  );
  const sellableStock = Math.max(0, Number(row?.total ?? 0));
  await runner.execute(
    "UPDATE products SET stock = $1, updated_at = $2 WHERE id = $3",
    [sellableStock, new Date().toISOString(), productId]
  );
  return sellableStock;
}

export async function createNotification(
  runner: DbQueryRunner,
  input: {
    type: string;
    title: string;
    message: string;
    linkUrl?: string | null;
  }
): Promise<void> {
  await runner.execute(
    `INSERT INTO notifications (id, type, title, message, link_url, is_read, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      `notif-${crypto.randomUUID().slice(0, 10)}`,
      input.type,
      input.title,
      input.message,
      input.linkUrl ?? null,
      false,
      new Date().toISOString(),
    ]
  );
}

export async function logAudit(
  runner: DbQueryRunner,
  admin: UserRecord,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: string
): Promise<void> {
  await runner.execute(
    `INSERT INTO audit_logs (id, admin_user_id, admin_user_name, action, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      `audit-${crypto.randomUUID().slice(0, 10)}`,
      admin.id,
      admin.name,
      action,
      entityType,
      entityId,
      details ?? null,
      new Date().toISOString(),
    ]
  );
}

export async function getStoreSettings(): Promise<StoreSettingsRecord> {
  await ensureSeeded();
  const db = await getDb();
  const row = await db.queryOne(
    "SELECT * FROM store_settings WHERE id = 'default'"
  );
  if (!row) throw new Error("Store settings missing");
  return mapStoreSettings(row);
}

export async function updateStoreSettings(
  input: Partial<Omit<StoreSettingsRecord, "id" | "updatedAt">>
): Promise<StoreSettingsRecord> {
  const current = await getStoreSettings();
  const merged = {
    ...current,
    ...input,
    socialLinks: { ...current.socialLinks, ...(input.socialLinks || {}) },
    homepageSections: {
      ...current.homepageSections,
      ...(input.homepageSections || {}),
    },
    updatedAt: new Date().toISOString(),
  };
  const db = await getDb();
  await db.execute(
    `UPDATE store_settings SET
      store_name = $1, tagline = $2, logo_url = $3, announcement_text = $4,
      hero_badge = $5, hero_heading = $6, hero_description = $7,
      owner_name = $8, owner_role = $9, owner_bio = $10, owner_image_url = $11, store_image_url = $12,
      address_line = $13, city_state_pin = $14, phone = $15, whatsapp_number = $16, email = $17,
      business_hours = $18, map_embed_url = $19, gstin = $20, min_order_value = $21,
      cod_enabled = $22, store_pickup_enabled = $23, online_payment_enabled = $24, online_payment_label = $25,
      delivery_fee = $26, free_delivery_threshold = $27, social_links = $28, homepage_sections = $29,
      updated_at = $30
     WHERE id = 'default'`,
    [
      merged.storeName,
      merged.tagline,
      merged.logoUrl,
      merged.announcementText,
      merged.heroBadge,
      merged.heroHeading,
      merged.heroDescription,
      merged.ownerName,
      merged.ownerRole,
      merged.ownerBio,
      merged.ownerImageUrl,
      merged.storeImageUrl,
      merged.addressLine,
      merged.cityStatePin,
      merged.phone,
      merged.whatsappNumber,
      merged.email,
      merged.businessHours,
      merged.mapEmbedUrl,
      merged.gstin,
      merged.minOrderValue,
      merged.codEnabled,
      merged.storePickupEnabled,
      merged.onlinePaymentEnabled,
      merged.onlinePaymentLabel,
      merged.deliveryFee,
      merged.freeDeliveryThreshold,
      JSON.stringify(merged.socialLinks),
      JSON.stringify(merged.homepageSections),
      merged.updatedAt,
    ]
  );
  return getStoreSettings();
}

export async function listCategories(
  includeInactive = false
): Promise<CategoryRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    includeInactive
      ? "SELECT * FROM categories ORDER BY display_order ASC, name ASC"
      : "SELECT * FROM categories WHERE is_active = $1 ORDER BY display_order ASC, name ASC",
    includeInactive ? [] : [true]
  );
  return rows.map(mapCategory);
}

export async function listBanners(
  includeInactive = false
): Promise<BannerRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    includeInactive
      ? "SELECT * FROM banners ORDER BY display_order ASC"
      : "SELECT * FROM banners WHERE is_active = $1 ORDER BY display_order ASC",
    includeInactive ? [] : [true]
  );
  return rows.map(mapBanner);
}

export interface ProductQueryOptions {
  search?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: "popular" | "price-asc" | "price-desc" | "newest";
  includeInactive?: boolean;
  page?: number;
  limit?: number;
}

export async function listProducts(opts: ProductQueryOptions = {}): Promise<{
  products: ProductRecord[];
  total: number;
  brands: string[];
}> {
  await ensureSeeded();
  const db = await getDb();

  const where: string[] = [];
  const params: Array<string | number | boolean> = [];

  const addParam = (val: string | number | boolean) => {
    params.push(val);
    return `$${params.length}`;
  };

  if (!opts.includeInactive) {
    where.push(`p.is_active = ${addParam(true)}`);
  }

  if (opts.category && opts.category !== "all") {
    if (opts.category === "healthcare") {
      where.push(
        `c.slug IN (${addParam("health-devices")}, ${addParam("first-aid")}, ${addParam("nutrition")})`
      );
    } else {
      where.push(`c.slug = ${addParam(opts.category)}`);
    }
  }

  if (opts.brand && opts.brand !== "all") {
    where.push(`LOWER(p.brand) = LOWER(${addParam(opts.brand)})`);
  }

  if (opts.search?.trim()) {
    const pattern = `%${opts.search.trim().toLowerCase()}%`;
    const p1 = addParam(pattern);
    const p2 = addParam(pattern);
    const p3 = addParam(pattern);
    const p4 = addParam(pattern);
    const p5 = addParam(pattern);
    where.push(
      `(LOWER(p.name) LIKE ${p1} OR LOWER(COALESCE(p.generic_name, '')) LIKE ${p2} OR LOWER(p.brand) LIKE ${p3} OR LOWER(p.sku) LIKE ${p4} OR LOWER(c.name) LIKE ${p5})`
    );
  }

  if (typeof opts.minPrice === "number" && !Number.isNaN(opts.minPrice)) {
    where.push(`p.price >= ${addParam(opts.minPrice)}`);
  }
  if (typeof opts.maxPrice === "number" && !Number.isNaN(opts.maxPrice)) {
    where.push(`p.price <= ${addParam(opts.maxPrice)}`);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  let orderBy = "p.is_popular DESC, p.is_bestseller DESC, p.created_at DESC";
  if (opts.sort === "price-asc") orderBy = "p.price ASC";
  else if (opts.sort === "price-desc") orderBy = "p.price DESC";
  else if (opts.sort === "newest") orderBy = "p.created_at DESC";

  const countRow = await db.queryOne<{ total: number | string }>(
    `SELECT COUNT(*) as total FROM products p JOIN categories c ON c.id = p.category_id ${whereClause}`,
    params
  );
  const total = Number(countRow?.total ?? 0);

  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.max(1, opts.limit ?? 100);
  const offset = (page - 1) * limit;

  const limitParam = addParam(limit);
  const offsetParam = addParam(offset);

  const rows = await db.query(
    `SELECT p.*, c.name as category_name, c.slug as category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     ${whereClause}
     ORDER BY ${orderBy}
     LIMIT ${limitParam} OFFSET ${offsetParam}`,
    params
  );

  const brandRows = await db.query<{ brand: string }>(
    "SELECT DISTINCT brand FROM products WHERE is_active = $1 ORDER BY brand ASC",
    [true]
  );

  return {
    products: rows.map(mapProduct),
    total,
    brands: brandRows.map((r) => String(r.brand)),
  };
}

export async function getProductBySlug(
  slug: string
): Promise<ProductRecord | null> {
  await ensureSeeded();
  const db = await getDb();
  const row = await db.queryOne(
    `SELECT p.*, c.name as category_name, c.slug as category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.slug = $1`,
    [slug]
  );
  return row ? mapProduct(row) : null;
}

export async function getProductById(
  id: string
): Promise<ProductRecord | null> {
  await ensureSeeded();
  const db = await getDb();
  const row = await db.queryOne(
    `SELECT p.*, c.name as category_name, c.slug as category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1`,
    [id]
  );
  if (!row) return null;
  const prod = mapProduct(row);
  prod.batches = await listProductBatches(id);
  return prod;
}

export async function getRelatedProducts(
  productId: string,
  categoryId: string,
  limit = 4
): Promise<ProductRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    `SELECT p.*, c.name as category_name, c.slug as category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.is_active = $1 AND p.category_id = $2 AND p.id != $3
     ORDER BY p.is_popular DESC, p.created_at DESC
     LIMIT $4`,
    [true, categoryId, productId, limit]
  );
  return rows.map(mapProduct);
}

export async function listSuppliers(): Promise<SupplierRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    "SELECT * FROM suppliers ORDER BY name ASC"
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    contactPerson: r.contact_person ? String(r.contact_person) : null,
    phone: r.phone ? String(r.phone) : null,
    email: r.email ? String(r.email) : null,
    address: r.address ? String(r.address) : null,
    gstin: r.gstin ? String(r.gstin) : null,
    notes: r.notes ? String(r.notes) : null,
    isActive: toBool(r.is_active),
    createdAt: String(r.created_at),
  }));
}

export async function listProductBatches(
  productId?: string
): Promise<ProductBatchRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    `SELECT pb.*, p.name as product_name, p.sku as product_sku, s.name as supplier_name
     FROM product_batches pb
     JOIN products p ON p.id = pb.product_id
     LEFT JOIN suppliers s ON s.id = pb.supplier_id
     ${productId ? "WHERE pb.product_id = $1" : ""}
     ORDER BY pb.expiry_date ASC`,
    productId ? [productId] : []
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    productName: r.product_name ? String(r.product_name) : undefined,
    productSku: r.product_sku ? String(r.product_sku) : undefined,
    supplierId: r.supplier_id ? String(r.supplier_id) : null,
    supplierName: r.supplier_name ? String(r.supplier_name) : null,
    batchNumber: String(r.batch_number),
    expiryDate: String(r.expiry_date).slice(0, 10),
    purchasePrice:
      r.purchase_price !== null && r.purchase_price !== undefined
        ? Number(r.purchase_price)
        : null,
    quantityReceived: Number(r.quantity_received),
    quantityAvailable: Number(r.quantity_available),
    receivedAt: String(r.received_at),
    notes: r.notes ? String(r.notes) : null,
    isActive: toBool(r.is_active),
  }));
}

export async function listInventoryTransactions(
  limit = 100
): Promise<InventoryTransactionRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    `SELECT it.*, p.name as product_name, p.sku as product_sku, pb.batch_number
     FROM inventory_transactions it
     JOIN products p ON p.id = it.product_id
     LEFT JOIN product_batches pb ON pb.id = it.batch_id
     ORDER BY it.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    productName: r.product_name ? String(r.product_name) : undefined,
    productSku: r.product_sku ? String(r.product_sku) : undefined,
    batchId: r.batch_id ? String(r.batch_id) : null,
    batchNumber: r.batch_number ? String(r.batch_number) : null,
    transactionType: String(
      r.transaction_type
    ) as InventoryTransactionRecord["transactionType"],
    previousQuantity: Number(r.previous_quantity),
    quantityDelta: Number(r.quantity_delta),
    newQuantity: Number(r.new_quantity),
    reason: String(r.reason),
    referenceId: r.reference_id ? String(r.reference_id) : null,
    adminUserId: r.admin_user_id ? String(r.admin_user_id) : null,
    adminUserName: r.admin_user_name ? String(r.admin_user_name) : null,
    createdAt: String(r.created_at),
  }));
}

async function hydrateOrderRelations(order: OrderRecord): Promise<OrderRecord> {
  const db = await getDb();
  const [itemRows, rxRows, histRows, payRows, refundRows] = await Promise.all([
    db.query("SELECT * FROM order_items WHERE order_id = $1", [order.id]),
    db.query("SELECT * FROM prescriptions WHERE order_id = $1", [order.id]),
    db.query(
      "SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at DESC",
      [order.id]
    ),
    db.query(
      "SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC",
      [order.id]
    ),
    db.query(
      "SELECT * FROM refunds WHERE order_id = $1 ORDER BY created_at DESC",
      [order.id]
    ),
  ]);
  order.items = itemRows.map(mapOrderItem);
  order.prescriptions = rxRows.map(mapPrescription);
  order.statusHistory = histRows.map((h) => ({
    id: String(h.id),
    orderId: String(h.order_id),
    fromStatus: h.from_status ? String(h.from_status) : null,
    toStatus: String(h.to_status),
    note: h.note ? String(h.note) : null,
    changedByUserId: h.changed_by_user_id ? String(h.changed_by_user_id) : null,
    changedByName: String(h.changed_by_name),
    createdAt: String(h.created_at),
  }));
  order.payments = payRows.map((p) => ({
    id: String(p.id),
    orderId: String(p.order_id),
    amount: Number(p.amount),
    method: String(p.method),
    status: String(p.status) as PaymentStatus,
    transactionRef: p.transaction_ref ? String(p.transaction_ref) : null,
    notes: p.notes ? String(p.notes) : null,
    paidAt: p.paid_at ? String(p.paid_at) : null,
    createdAt: String(p.created_at),
  }));
  order.refunds = refundRows.map((rf) => ({
    id: String(rf.id),
    orderId: String(rf.order_id),
    paymentId: rf.payment_id ? String(rf.payment_id) : null,
    amount: Number(rf.amount),
    reason: String(rf.reason),
    status: String(rf.status),
    processedByUserId: rf.processed_by_user_id
      ? String(rf.processed_by_user_id)
      : null,
    processedByName: String(rf.processed_by_name),
    createdAt: String(rf.created_at),
  }));
  return order;
}

export async function getOrderById(id: string): Promise<OrderRecord | null> {
  await ensureSeeded();
  const db = await getDb();
  const row = await db.queryOne("SELECT * FROM orders WHERE id = $1", [id]);
  if (!row) return null;
  return hydrateOrderRelations(mapOrder(row));
}

export async function getOrderByNumber(
  orderNumber: string
): Promise<OrderRecord | null> {
  await ensureSeeded();
  const db = await getDb();
  const row = await db.queryOne("SELECT * FROM orders WHERE order_number = $1", [
    orderNumber,
  ]);
  if (!row) return null;
  return hydrateOrderRelations(mapOrder(row));
}

export async function listOrdersForUser(
  userId: string
): Promise<OrderRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );
  const orders = rows.map(mapOrder);
  for (const ord of orders) {
    const itemRows = await db.query(
      "SELECT * FROM order_items WHERE order_id = $1",
      [ord.id]
    );
    ord.items = itemRows.map(mapOrderItem);
  }
  return orders;
}

export async function listAllOrders(): Promise<OrderRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query("SELECT * FROM orders ORDER BY created_at DESC");
  const orders = rows.map(mapOrder);
  for (const ord of orders) {
    await hydrateOrderRelations(ord);
  }
  return orders;
}

export async function listPrescriptions(): Promise<PrescriptionRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    `SELECT pr.*, o.order_number
     FROM prescriptions pr
     LEFT JOIN orders o ON o.id = pr.order_id
     ORDER BY pr.created_at DESC`
  );
  const list = rows.map(mapPrescription);
  for (const rx of list) {
    const histRows = await db.query(
      "SELECT * FROM prescription_history WHERE prescription_id = $1 ORDER BY created_at DESC",
      [rx.id]
    );
    rx.history = histRows.map((h) => ({
      id: String(h.id),
      prescriptionId: String(h.prescription_id),
      fromStatus: h.from_status ? String(h.from_status) : null,
      toStatus: String(h.to_status),
      note: h.note ? String(h.note) : null,
      reviewedByUserId: h.reviewed_by_user_id
        ? String(h.reviewed_by_user_id)
        : null,
      reviewedByName: String(h.reviewed_by_name),
      createdAt: String(h.created_at),
    }));
  }
  return list;
}

export async function listCustomers(): Promise<UserRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    "SELECT id, name, email, phone, role, status, address, city, state, pincode, created_at FROM users ORDER BY created_at DESC"
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: r.phone ? String(r.phone) : null,
    role: String(r.role) as UserRecord["role"],
    status: (r.status ? String(r.status) : "ACTIVE") as AccountStatus,
    address: r.address ? String(r.address) : null,
    city: r.city ? String(r.city) : null,
    state: r.state ? String(r.state) : null,
    pincode: r.pincode ? String(r.pincode) : null,
    createdAt: String(r.created_at),
  }));
}

export async function listCustomerSummaries(): Promise<CustomerSummaryRecord[]> {
  const [users, orders] = await Promise.all([listCustomers(), listAllOrders()]);
  const customerUsers = users.filter((u) => u.role === "CUSTOMER");

  return customerUsers.map((u) => {
    const userOrders = orders.filter(
      (o) =>
        o.userId === u.id ||
        o.customerEmail.toLowerCase() === u.email.toLowerCase()
    );
    const totalSpending = userOrders
      .filter((o) => o.orderStatus !== "CANCELLED" && o.paymentStatus === "PAID")
      .reduce((s, o) => s + o.totalAmount, 0);
    const lastOrderDate =
      userOrders.length > 0 ? userOrders[0].createdAt : null;

    return {
      ...u,
      totalOrders: userOrders.length,
      totalSpending,
      lastOrderDate,
    };
  });
}

export async function listContactMessages(): Promise<ContactMessageRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    "SELECT * FROM contact_messages ORDER BY created_at DESC"
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    phone: String(r.phone),
    email: r.email ? String(r.email) : null,
    subject: String(r.subject),
    message: String(r.message),
    status: String(r.status),
    createdAt: String(r.created_at),
  }));
}

export async function listNotifications(
  limit = 100
): Promise<NotificationRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    "SELECT * FROM notifications ORDER BY created_at DESC LIMIT $1",
    [limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    type: String(r.type),
    title: String(r.title),
    message: String(r.message),
    linkUrl: r.link_url ? String(r.link_url) : null,
    isRead: toBool(r.is_read),
    createdAt: String(r.created_at),
  }));
}

export async function listAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
  await ensureSeeded();
  const db = await getDb();
  const rows = await db.query(
    "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1",
    [limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    adminUserId: r.admin_user_id ? String(r.admin_user_id) : null,
    adminUserName: String(r.admin_user_name),
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: r.entity_id ? String(r.entity_id) : null,
    details: r.details ? String(r.details) : null,
    createdAt: String(r.created_at),
  }));
}

export function createOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KMS-${datePart}-${rand}`;
}
