import mongoose from "mongoose";
import { z } from "zod";
import {
  ORDER_PAYMENT_METHODS,
  ORDER_PAYMENT_STATUSES,
  ORDER_STATUSES,
} from "./order.types.js";

export const orderObjectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.isValidObjectId(val), "Invalid ObjectId.");

const optionalNullableString = (max: number) =>
  z
    .union([
      z.string().trim().max(max).transform((val) => (val.length > 0 ? val : null)),
      z.null(),
    ])
    .optional();

export const createOrderItemSchema = z
  .object({
    productId: orderObjectIdSchema,
    quantity: z
      .number()
      .int("Quantity must be a whole number.")
      .min(1, "Quantity must be at least 1.")
      .max(100, "Quantity per item cannot exceed 100."),
  })
  .strict();

export const createOrderSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, "Customer name must be at least 2 characters.")
      .max(120),
    customerPhone: z
      .string()
      .trim()
      .min(8, "Customer phone must be at least 8 characters.")
      .max(20),
    customerEmail: z.string().trim().email("Invalid customer email.").max(254),
    address: optionalNullableString(300),
    city: optionalNullableString(100),
    state: optionalNullableString(100),
    pincode: optionalNullableString(12),
    paymentMethod: z.enum(ORDER_PAYMENT_METHODS),
    idempotencyKey: optionalNullableString(120),
    notes: optionalNullableString(500),
    items: z
      .array(createOrderItemSchema)
      .min(1, "Order must include at least one item.")
      .max(50, "Order cannot contain more than 50 line items."),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.paymentMethod === "COD") {
      if (!data.address || data.address.length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Delivery address (at least 5 characters) is required for COD.",
          path: ["address"],
        });
      }
      if (!data.city || data.city.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "City is required for COD.",
          path: ["city"],
        });
      }
      if (!data.state || data.state.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "State is required for COD.",
          path: ["state"],
        });
      }
      if (!data.pincode || data.pincode.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pincode is required for COD.",
          path: ["pincode"],
        });
      }
    }
  });

export const listOrdersQuerySchema = z.object({
  orderStatus: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(ORDER_PAYMENT_STATUSES).optional(),
  paymentMethod: z.enum(ORDER_PAYMENT_METHODS).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateOrderStatusSchema = z
  .object({
    orderStatus: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(ORDER_PAYMENT_STATUSES).optional(),
    note: optionalNullableString(400),
  })
  .strict()
  .refine(
    (data) => data.orderStatus !== undefined || data.paymentStatus !== undefined,
    {
      message: "At least one of orderStatus or paymentStatus must be provided.",
    }
  );

export const cancelOrderSchema = z
  .object({
    note: optionalNullableString(400),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
