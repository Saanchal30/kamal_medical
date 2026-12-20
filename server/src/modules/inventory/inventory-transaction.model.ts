import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  INVENTORY_TRANSACTION_TYPES,
  type InventoryTransactionDto,
  type InventoryTransactionType,
} from "./inventory.types.js";

export interface InventoryTransactionDocument extends Document {
  _id: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId | null;
  transactionType: InventoryTransactionType;
  previousQuantity: number;
  quantityDelta: number;
  newQuantity: number;
  reason: string;
  referenceId: string | null;
  adminUserId: mongoose.Types.ObjectId | null;
  adminUserName: string | null;
  createdAt: Date;
}

const nonNegativeIntegerValidator = {
  validator: (value: number) => Number.isInteger(value) && value >= 0,
  message: "Quantity must be a non-negative integer.",
};

const signedIntegerValidator = {
  validator: (value: number) => Number.isInteger(value),
  message: "quantityDelta must be an integer.",
};

const inventoryTransactionSchema = new Schema<InventoryTransactionDocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    batchId: {
      type: Schema.Types.ObjectId,
      ref: "ProductBatch",
      default: null,
    },
    transactionType: {
      type: String,
      enum: INVENTORY_TRANSACTION_TYPES,
      required: true,
    },
    previousQuantity: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntegerValidator,
    },
    quantityDelta: {
      type: Number,
      required: true,
      validate: signedIntegerValidator,
    },
    newQuantity: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntegerValidator,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 400,
    },
    referenceId: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },
    adminUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    adminUserName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

inventoryTransactionSchema.pre("validate", function (next) {
  if (
    typeof this.previousQuantity === "number" &&
    typeof this.quantityDelta === "number" &&
    typeof this.newQuantity === "number" &&
    this.newQuantity !== this.previousQuantity + this.quantityDelta
  ) {
    this.invalidate(
      "newQuantity",
      "newQuantity must equal previousQuantity + quantityDelta."
    );
  }
  next();
});

inventoryTransactionSchema.index({ productId: 1, createdAt: -1 });
inventoryTransactionSchema.index({ batchId: 1, createdAt: -1 });
inventoryTransactionSchema.index({ transactionType: 1, createdAt: -1 });
inventoryTransactionSchema.index(
  { transactionType: 1, referenceId: 1, batchId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      transactionType: "ORDER_RESTORE",
      referenceId: { $type: "string" },
    },
  }
);

export const InventoryTransactionModel: Model<InventoryTransactionDocument> =
  (mongoose.models.InventoryTransaction as
    | Model<InventoryTransactionDocument>
    | undefined) ??
  mongoose.model<InventoryTransactionDocument>(
    "InventoryTransaction",
    inventoryTransactionSchema
  );

export function toInventoryTransactionDto(
  doc: InventoryTransactionDocument
): InventoryTransactionDto {
  return {
    id: doc._id.toString(),
    productId: doc.productId.toString(),
    batchId: doc.batchId ? doc.batchId.toString() : null,
    transactionType: doc.transactionType,
    previousQuantity: doc.previousQuantity,
    quantityDelta: doc.quantityDelta,
    newQuantity: doc.newQuantity,
    reason: doc.reason,
    referenceId: doc.referenceId ?? null,
    adminUserId: doc.adminUserId ? doc.adminUserId.toString() : null,
    adminUserName: doc.adminUserName ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}
