import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { ProductBatchDto } from "./inventory.types.js";

export interface ProductBatchDocument extends Document {
  _id: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  batchNumber: string;
  expiryDate: Date;
  purchasePrice: number | null;
  quantityReceived: number;
  quantityAvailable: number;
  isActive: boolean;
  receivedAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const nonNegativeIntegerValidator = {
  validator: (value: number) => Number.isInteger(value) && value >= 0,
  message: "Quantity must be a non-negative integer.",
};

const validDateValidator = {
  validator: (value: Date) => value instanceof Date && !Number.isNaN(value.getTime()),
  message: "Expiry date must be a valid date.",
};

const productBatchSchema = new Schema<ProductBatchDocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    expiryDate: {
      type: Date,
      required: true,
      validate: validDateValidator,
    },
    purchasePrice: {
      type: Number,
      default: null,
      min: 0,
    },
    quantityReceived: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntegerValidator,
    },
    quantityAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntegerValidator,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      default: null,
      trim: true,
      maxlength: 400,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productBatchSchema.index({ productId: 1, isActive: 1, expiryDate: 1 });
productBatchSchema.index({ expiryDate: 1, isActive: 1 });

export const ProductBatchModel: Model<ProductBatchDocument> =
  (mongoose.models.ProductBatch as Model<ProductBatchDocument> | undefined) ??
  mongoose.model<ProductBatchDocument>("ProductBatch", productBatchSchema);

export function toProductBatchDto(doc: ProductBatchDocument): ProductBatchDto {
  return {
    id: doc._id.toString(),
    productId: doc.productId.toString(),
    batchNumber: doc.batchNumber,
    expiryDate: doc.expiryDate.toISOString(),
    purchasePrice:
      doc.purchasePrice !== null && doc.purchasePrice !== undefined
        ? doc.purchasePrice
        : null,
    quantityReceived: doc.quantityReceived,
    quantityAvailable: doc.quantityAvailable,
    isActive: doc.isActive,
    receivedAt: doc.receivedAt.toISOString(),
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
