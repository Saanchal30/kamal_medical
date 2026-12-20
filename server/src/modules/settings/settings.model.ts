import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface StoreSettingsDto {
  key: "default";
  codEnabled: boolean;
  storePickupEnabled: boolean;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  minOrderValue: number;
  updatedAt: string | null;
}

export const DEFAULT_STORE_SETTINGS: StoreSettingsDto = {
  key: "default",
  codEnabled: true,
  storePickupEnabled: true,
  deliveryFee: 40,
  freeDeliveryThreshold: 500,
  minOrderValue: 0,
  updatedAt: null,
};

export interface StoreSettingsDocument extends Document {
  _id: mongoose.Types.ObjectId;
  key: "default";
  codEnabled: boolean;
  storePickupEnabled: boolean;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  minOrderValue: number;
  createdAt: Date;
  updatedAt: Date;
}

const storeSettingsSchema = new Schema<StoreSettingsDocument>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: ["default"],
      default: "default",
    },
    codEnabled: {
      type: Boolean,
      default: DEFAULT_STORE_SETTINGS.codEnabled,
      required: true,
    },
    storePickupEnabled: {
      type: Boolean,
      default: DEFAULT_STORE_SETTINGS.storePickupEnabled,
      required: true,
    },
    deliveryFee: {
      type: Number,
      default: DEFAULT_STORE_SETTINGS.deliveryFee,
      min: 0,
      required: true,
    },
    freeDeliveryThreshold: {
      type: Number,
      default: DEFAULT_STORE_SETTINGS.freeDeliveryThreshold,
      min: 0,
      required: true,
    },
    minOrderValue: {
      type: Number,
      default: DEFAULT_STORE_SETTINGS.minOrderValue,
      min: 0,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const StoreSettingsModel: Model<StoreSettingsDocument> =
  (mongoose.models.StoreSettings as Model<StoreSettingsDocument> | undefined) ??
  mongoose.model<StoreSettingsDocument>("StoreSettings", storeSettingsSchema);

export function toStoreSettingsDto(doc: StoreSettingsDocument): StoreSettingsDto {
  return {
    key: doc.key,
    codEnabled: doc.codEnabled,
    storePickupEnabled: doc.storePickupEnabled,
    deliveryFee: doc.deliveryFee,
    freeDeliveryThreshold: doc.freeDeliveryThreshold,
    minOrderValue: doc.minOrderValue,
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
}
