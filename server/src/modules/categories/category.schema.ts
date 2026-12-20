import { z } from "zod";

const safeImageUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) =>
      val.startsWith("/") ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    "Image URL must be a relative path or http(s) URL."
  );

const optionalNullableImageUrl = z
  .union([
    z
      .string()
      .trim()
      .max(300)
      .transform((val) => (val.length > 0 ? val : null))
      .refine(
        (val) =>
          val === null ||
          val.startsWith("/") ||
          val.startsWith("https://") ||
          val.startsWith("http://"),
        "Image URL must be a relative path or http(s) URL."
      ),
    z.null(),
  ])
  .optional();

const optionalNullableText = (max: number) =>
  z
    .union([
      z.string().trim().max(max).transform((val) => (val.length > 0 ? val : null)),
      z.null(),
    ])
    .optional();

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(80),
    description: optionalNullableText(300),
    iconName: z.string().trim().min(1).max(40).default("Pill"),
    imageUrl: optionalNullableImageUrl,
    displayOrder: z.coerce.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(80).optional(),
    description: optionalNullableText(300),
    iconName: z.string().trim().min(1).max(40).optional(),
    imageUrl: optionalNullableImageUrl,
    displayOrder: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one category field must be provided."
  );

export { safeImageUrl };
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
