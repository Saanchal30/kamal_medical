import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  ACCOUNT_STATUSES,
  USER_ROLES,
  type AccountStatus,
  type PublicUser,
  type UserRole,
} from "./auth.types.js";

export interface UserDocument extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      default: null,
      trim: true,
      maxlength: 20,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: "CUSTOMER",
      required: true,
    },
    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: "ACTIVE",
      required: true,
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
    tokenVersion: {
      type: Number,
      default: 0,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const UserModel: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>("User", userSchema);

export function toPublicUser(doc: UserDocument): PublicUser {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone ?? null,
    role: doc.role,
    status: doc.status,
    address: doc.address ?? null,
    city: doc.city ?? null,
    state: doc.state ?? null,
    pincode: doc.pincode ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
