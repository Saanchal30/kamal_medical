import { z } from "zod";

export const updateStoreSettingsSchema = z
  .object({
    codEnabled: z.boolean().optional(),
    storePickupEnabled: z.boolean().optional(),
    deliveryFee: z
      .number()
      .min(0, "Delivery fee cannot be negative.")
      .max(10000)
      .optional(),
    freeDeliveryThreshold: z
      .number()
      .min(0, "Free delivery threshold cannot be negative.")
      .max(1000000)
      .optional(),
    minOrderValue: z
      .number()
      .min(0, "Minimum order value cannot be negative.")
      .max(1000000)
      .optional(),
  })
  .strict();

export type UpdateStoreSettingsInput = z.infer<typeof updateStoreSettingsSchema>;
