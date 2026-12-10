export type UserRole = "CUSTOMER" | "ADMIN";
export type AccountStatus = "ACTIVE" | "SUSPENDED";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: AccountStatus;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  createdAt: string;
}

export interface CustomerSummaryRecord extends UserRecord {
  totalOrders: number;
  totalSpending: number;
  lastOrderDate: string | null;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface SupplierRecord {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  gstin: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ProductBatchRecord {
  id: string;
  productId: string;
  productName?: string;
  productSku?: string;
  supplierId: string | null;
  supplierName?: string | null;
  batchNumber: string;
  expiryDate: string;
  purchasePrice: number | null;
  quantityReceived: number;
  quantityAvailable: number;
  receivedAt: string;
  notes: string | null;
  isActive: boolean;
}

export interface InventoryTransactionRecord {
  id: string;
  productId: string;
  productName?: string;
  productSku?: string;
  batchId: string | null;
  batchNumber?: string | null;
  transactionType:
    | "STOCK_IN"
    | "STOCK_OUT"
    | "ADJUSTMENT"
    | "ORDER_DEDUCTION"
    | "ORDER_RESTORE";
  previousQuantity: number;
  quantityDelta: number;
  newQuantity: number;
  reason: string;
  referenceId: string | null;
  adminUserId: string | null;
  adminUserName: string | null;
  createdAt: string;
}

export interface ProductRecord {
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
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  batches?: ProductBatchRecord[];
}

export interface BannerRecord {
  id: string;
  slot: string;
  badge: string | null;
  title: string;
  subtitle: string | null;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  bgTone: string;
  displayOrder: number;
  isActive: boolean;
}

export type PaymentMethod = "COD" | "STORE_PICKUP" | "ONLINE_GATEWAY";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PRESCRIPTION_VERIFICATION"
  | "PROCESSING"
  | "READY_FOR_DISPATCH"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export type PrescriptionStatus =
  | "NOT_REQUIRED"
  | "PENDING_VERIFICATION"
  | "APPROVED"
  | "REJECTED"
  | "ADDITIONAL_INFO_REQUIRED";

export interface BatchAllocation {
  batchId: string;
  batchNumber: string;
  quantity: number;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productSku: string;
  mrp: number;
  unitPrice: number;
  gstPercent: number;
  taxAmount: number;
  costPrice: number | null;
  quantity: number;
  requiresPrescription: boolean;
  batchAllocations: BatchAllocation[];
}

export interface OrderStatusHistoryRecord {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  changedByUserId: string | null;
  changedByName: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  amount: number;
  method: string;
  status: PaymentStatus;
  transactionRef: string | null;
  notes: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  paymentId: string | null;
  amount: number;
  reason: string;
  status: string;
  processedByUserId: string | null;
  processedByName: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  requiresPrescription: boolean;
  prescriptionStatus: PrescriptionStatus;
  prescriptionNotes: string | null;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  deliveryFee: number;
  totalAmount: number;
  notes: string | null;
  internalNotes: string | null;
  stockDeducted: boolean;
  createdAt: string;
  updatedAt: string;
  items?: OrderItemRecord[];
  prescriptions?: PrescriptionRecord[];
  statusHistory?: OrderStatusHistoryRecord[];
  payments?: PaymentRecord[];
  refunds?: RefundRecord[];
}

export interface PrescriptionHistoryRecord {
  id: string;
  prescriptionId: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  reviewedByUserId: string | null;
  reviewedByName: string;
  createdAt: string;
}

export interface PrescriptionRecord {
  id: string;
  orderId: string | null;
  orderNumber?: string | null;
  userId: string | null;
  patientName: string;
  phone: string;
  email: string | null;
  fulfillmentType: "DELIVERY" | "STORE_PICKUP";
  deliveryAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  customerNotes: string | null;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  status: Exclude<PrescriptionStatus, "NOT_REQUIRED">;
  reviewerNotes: string | null;
  reviewedByUserId: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
  history?: PrescriptionHistoryRecord[];
}

export interface SocialLinksConfig {
  facebook?: string;
  instagram?: string;
  twitter?: string;
  youtube?: string;
}

export interface HomepageSectionsConfig {
  hero: boolean;
  categories: boolean;
  banners: boolean;
  showcase: boolean;
  bestSellers: boolean;
  medicines: boolean;
  recent: boolean;
  aboutStore: boolean;
  trustStrip: boolean;
  ownerIntro: boolean;
}

export interface StoreSettingsRecord {
  id: string;
  storeName: string;
  tagline: string;
  logoUrl: string;
  announcementText: string;
  heroBadge: string;
  heroHeading: string;
  heroDescription: string;
  ownerName: string;
  ownerRole: string;
  ownerBio: string;
  ownerImageUrl: string;
  storeImageUrl: string;
  addressLine: string;
  cityStatePin: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  businessHours: string;
  mapEmbedUrl: string;
  gstin: string;
  minOrderValue: number;
  codEnabled: boolean;
  storePickupEnabled: boolean;
  onlinePaymentEnabled: boolean;
  onlinePaymentLabel: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  socialLinks: SocialLinksConfig;
  homepageSections: HomepageSectionsConfig;
  updatedAt: string;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  adminUserId: string | null;
  adminUserName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  price: number;
  mrp: number;
  imageUrl: string;
  stock: number;
  requiresPrescription: boolean;
  quantity: number;
}
