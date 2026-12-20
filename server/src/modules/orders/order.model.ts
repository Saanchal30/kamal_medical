import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  ORDER_PAYMENT_METHODS,
  ORDER_PAYMENT_STATUSES,
  ORDER_STATUSES,
  type AdminOrderDto,
  type OrderBatchAllocationDto,
  type OrderItemDto,
  type OrderPaymentMethod,
  type OrderPaymentStatus,
  type OrderStatus,
  type OrderStatusHistoryDto,
  type PublicOrderDto,
} from "./order.types.js";

export interface OrderBatchAllocationSubdoc {
  batchId: mongoose.Types.ObjectId;
  batchNumber: string;
  quantity: number;
}

export interface OrderItemSubdoc {
  productId: mongoose.Types.ObjectId;
  productName: string;
  productSku: string;
  mrp: number;
  unitPrice: number;
  gstPercent: number;
  taxAmount: number;
  quantity: number;
  lineTotal: number;
  batchAllocations: OrderBatchAllocationSubdoc[];
}

export interface OrderStatusHistorySubdoc {
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedByUserId: mongoose.Types.ObjectId | null;
  changedByName: string;
  createdAt: Date;
}

export interface OrderDocument extends Document {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
  userId: mongoose.Types.ObjectId;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: OrderPaymentStatus;
  orderStatus: OrderStatus;
  items: OrderItemSubdoc[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  deliveryFee: number;
  totalAmount: number;
  stockDeducted: boolean;
  idempotencyKey: string | null;
  notes: string | null;
  statusHistory: OrderStatusHistorySubdoc[];
  createdAt: Date;
  updatedAt: Date;
}

const positiveIntegerValidator = {
  validator: (value: number) => Number.isInteger(value) && value >= 1,
  message: "Quantity must be a positive whole number.",
};

const batchAllocationSchema = new Schema<OrderBatchAllocationSubdoc>(
  {
    batchId: {
      type: Schema.Types.ObjectId,
      ref: "ProductBatch",
      required: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: positiveIntegerValidator,
    },
  },
  { _id: false }
);

const orderItemSchema = new Schema<OrderItemSubdoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    productSku: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    mrp: {
      type: Number,
      required: true,
      min: 0,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    gstPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 28,
    },
    taxAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: positiveIntegerValidator,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    batchAllocations: {
      type: [batchAllocationSchema],
      default: [],
    },
  },
  { _id: false }
);

const orderStatusHistorySchema = new Schema<OrderStatusHistorySubdoc>(
  {
    fromStatus: {
      type: String,
      enum: [...ORDER_STATUSES, null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
    },
    note: {
      type: String,
      default: null,
      trim: true,
      maxlength: 400,
    },
    changedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    changedByName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const orderSchema = new Schema<OrderDocument>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 40,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 20,
    },
    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    address: {
      type: String,
      default: null,
      trim: true,
      maxlength: 300,
    },
    city: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    state: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    pincode: {
      type: String,
      default: null,
      trim: true,
      maxlength: 12,
    },
    paymentMethod: {
      type: String,
      enum: ORDER_PAYMENT_METHODS,
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ORDER_PAYMENT_STATUSES,
      default: "PENDING",
      required: true,
    },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: "PENDING",
      required: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: OrderItemSubdoc[]) => Array.isArray(items) && items.length > 0,
        message: "Order must contain at least one item.",
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discountTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    taxTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryFee: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    stockDeducted: {
      type: Boolean,
      default: false,
      required: true,
    },
    idempotencyKey: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },
    notes: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    statusHistory: {
      type: [orderStatusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      idempotencyKey: { $type: "string" },
    },
  }
);

export const OrderModel: Model<OrderDocument> =
  (mongoose.models.Order as Model<OrderDocument> | undefined) ??
  mongoose.model<OrderDocument>("Order", orderSchema);

function mapStatusHistory(
  entries: OrderStatusHistorySubdoc[]
): OrderStatusHistoryDto[] {
  return entries.map((entry) => ({
    fromStatus: entry.fromStatus ?? null,
    toStatus: entry.toStatus,
    note: entry.note ?? null,
    changedByUserId: entry.changedByUserId
      ? entry.changedByUserId.toString()
      : null,
    changedByName: entry.changedByName,
    createdAt: entry.createdAt.toISOString(),
  }));
}

function mapAdminItems(items: OrderItemSubdoc[]): OrderItemDto[] {
  return items.map((item) => ({
    productId: item.productId.toString(),
    productName: item.productName,
    productSku: item.productSku,
    mrp: item.mrp,
    unitPrice: item.unitPrice,
    gstPercent: item.gstPercent,
    taxAmount: item.taxAmount,
    quantity: item.quantity,
    lineTotal: item.lineTotal,
    batchAllocations: (item.batchAllocations ?? []).map(
      (alloc): OrderBatchAllocationDto => ({
        batchId: alloc.batchId.toString(),
        batchNumber: alloc.batchNumber,
        quantity: alloc.quantity,
      })
    ),
  }));
}

export function toPublicOrderDto(doc: OrderDocument): PublicOrderDto {
  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    userId: doc.userId.toString(),
    customerName: doc.customerName,
    customerPhone: doc.customerPhone,
    customerEmail: doc.customerEmail,
    address: doc.address ?? null,
    city: doc.city ?? null,
    state: doc.state ?? null,
    pincode: doc.pincode ?? null,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    orderStatus: doc.orderStatus,
    items: mapAdminItems(doc.items).map(
      ({ batchAllocations: _hidden, ...publicItem }) => publicItem
    ),
    subtotal: doc.subtotal,
    discountTotal: doc.discountTotal,
    taxTotal: doc.taxTotal,
    deliveryFee: doc.deliveryFee,
    totalAmount: doc.totalAmount,
    notes: doc.notes ?? null,
    statusHistory: mapStatusHistory(doc.statusHistory ?? []),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toAdminOrderDto(doc: OrderDocument): AdminOrderDto {
  return {
    ...toPublicOrderDto(doc),
    items: mapAdminItems(doc.items),
    stockDeducted: doc.stockDeducted,
  };
}
