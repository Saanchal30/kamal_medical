import mongoose from "mongoose";
import { z } from "zod";
import {
  INVENTORY_ALERT_TYPES,
  INVENTORY_TRANSACTION_TYPES,
} from "./inventory.types.js";

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.isValidObjectId(val), "Invalid ObjectId.");

const optionalNullableText = (max: number) =>
  z
    .union([
      z.string().trim().max(max).transform((val) => (val.length > 0 ? val : null)),
      z.null(),
    ])
    .optional();

const validDateSchema = z
  .union([z.date(), z.string().trim().min(1)])
  .transform((val, ctx) => {
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid date value.",
      });
      return z.NEVER;
    }
    return parsed;
  });

export const createProductBatchSchema = z
  .object({
    productId: objectIdSchema,
    batchNumber: z
      .string()
      .trim()
      .min(1, "Batch number is required.")
      .max(60),
    expiryDate: validDateSchema,
    purchasePrice: z
      .number()
      .min(0, "Purchase price must be non-negative.")
      .nullable()
      .optional(),
    quantityReceived: z
      .number()
      .int("quantityReceived must be a whole number.")
      .min(0, "quantityReceived cannot be negative."),
    quantityAvailable: z
      .number()
      .int("quantityAvailable must be a whole number.")
      .min(0, "quantityAvailable cannot be negative.")
      .optional(),
    isActive: z.boolean().default(true),
    receivedAt: validDateSchema.optional(),
    notes: optionalNullableText(400),
  })
  .strict()
  .refine(
    (data) =>
      data.quantityAvailable === undefined ||
      data.quantityAvailable <= data.quantityReceived,
    {
      message: "quantityAvailable cannot exceed quantityReceived.",
      path: ["quantityAvailable"],
    }
  );

export const adjustProductBatchSchema = z
  .object({
    batchId: objectIdSchema,
    newQuantity: z
      .number()
      .int("newQuantity must be a whole number.")
      .min(0, "newQuantity cannot be negative."),
    expectedPreviousQuantity: z
      .number()
      .int("expectedPreviousQuantity must be a whole number.")
      .min(0, "expectedPreviousQuantity cannot be negative.")
      .optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Adjustment reason must be at least 3 characters.")
      .max(400),
  })
  .strict();

export const stockInSchema = z
  .object({
    productId: objectIdSchema,
    batchNumber: z
      .string()
      .trim()
      .min(1, "Batch number is required.")
      .max(60),
    expiryDate: validDateSchema,
    quantityReceived: z
      .number()
      .int("quantityReceived must be a whole number.")
      .min(1, "quantityReceived must be at least 1."),
    purchasePrice: z
      .number()
      .min(0, "Purchase price must be non-negative.")
      .nullable()
      .optional(),
    notes: optionalNullableText(400),
  })
  .strict();

export const fefoAllocationSchema = z
  .object({
    productId: objectIdSchema,
    requestedQuantity: z
      .number()
      .int("requestedQuantity must be a whole number.")
      .min(1, "requestedQuantity must be at least 1."),
  })
  .strict();

export const createInventoryTransactionSchema = z
  .object({
    productId: objectIdSchema,
    batchId: objectIdSchema.nullable().optional(),
    transactionType: z.enum(INVENTORY_TRANSACTION_TYPES),
    previousQuantity: z
      .number()
      .int("previousQuantity must be a whole number.")
      .min(0, "previousQuantity cannot be negative."),
    quantityDelta: z.number().int("quantityDelta must be a signed integer."),
    newQuantity: z
      .number()
      .int("newQuantity must be a whole number.")
      .min(0, "newQuantity cannot be negative."),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters.")
      .max(400),
    referenceId: optionalNullableText(120),
    adminUserId: objectIdSchema.nullable().optional(),
    adminUserName: optionalNullableText(120),
  })
  .strict()
  .refine((data) => data.newQuantity === data.previousQuantity + data.quantityDelta, {
    message: "newQuantity must equal previousQuantity + quantityDelta.",
    path: ["newQuantity"],
  });

export const listBatchesQuerySchema = z.object({
  productId: objectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  expiryStatus: z
    .enum(["all", "expired", "expiring30", "expiring60", "healthy"])
    .default("all"),
  sort: z
    .enum(["expiry-asc", "expiry-desc", "received-desc", "received-asc"])
    .default("expiry-asc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listTransactionsQuerySchema = z.object({
  productId: objectIdSchema.optional(),
  batchId: objectIdSchema.optional(),
  transactionType: z.enum(INVENTORY_TRANSACTION_TYPES).optional(),
  startDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "startDate must be YYYY-MM-DD.")
    .optional(),
  endDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "endDate must be YYYY-MM-DD.")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listAlertsQuerySchema = z.object({
  type: z.enum(INVENTORY_ALERT_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const orderStockDeductionSchema = z
  .object({
    productId: objectIdSchema,
    quantity: z
      .number()
      .int("quantity must be a whole number.")
      .min(1, "quantity must be at least 1."),
    orderReference: z
      .string()
      .trim()
      .min(1, "orderReference is required.")
      .max(120),
    orderNumber: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export const orderStockRestoreAllocationSchema = z
  .object({
    batchId: objectIdSchema,
    batchNumber: z.string().trim().min(1).max(60).optional(),
    quantity: z
      .number()
      .int("quantity must be a whole number.")
      .min(1, "quantity must be at least 1."),
  })
  .strict();

export const orderStockRestoreSchema = z
  .object({
    productId: objectIdSchema,
    orderReference: z
      .string()
      .trim()
      .min(1, "orderReference is required.")
      .max(120),
    reason: z.string().trim().min(3).max(400).optional(),
    allocations: z
      .array(orderStockRestoreAllocationSchema)
      .min(1, "At least one batch allocation is required."),
  })
  .strict();

export type CreateProductBatchInput = z.infer<typeof createProductBatchSchema>;
export type AdjustProductBatchInput = z.infer<typeof adjustProductBatchSchema>;
export type StockInInput = z.infer<typeof stockInSchema>;
export type FefoAllocationInput = z.infer<typeof fefoAllocationSchema>;
export type ListBatchesQuery = z.infer<typeof listBatchesQuerySchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type ListAlertsQuery = z.infer<typeof listAlertsQuerySchema>;
export type OrderStockDeductionInput = z.infer<typeof orderStockDeductionSchema>;
export type OrderStockRestoreInput = z.infer<typeof orderStockRestoreSchema>;
export type CreateInventoryTransactionInput = z.infer<
  typeof createInventoryTransactionSchema
>;
