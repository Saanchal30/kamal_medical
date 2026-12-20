import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .refine(
    (val) => Buffer.byteLength(val, "utf8") <= 72,
    "Password must not exceed 72 UTF-8 bytes."
  );

const optionalNullableTrimmedString = (max: number) =>
  z
    .union([
      z.string().trim().max(max).transform((val) => (val.length > 0 ? val : null)),
      z.null(),
    ])
    .optional();

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
    email: z.string().trim().email("Please enter a valid email address.").max(254).toLowerCase(),
    phone: optionalNullableTrimmedString(20),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email("Please enter a valid email address.").max(254).toLowerCase(),
    password: z.string().min(1, "Password is required.").max(256),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100).optional(),
    phone: optionalNullableTrimmedString(20),
    address: optionalNullableTrimmedString(300),
    city: optionalNullableTrimmedString(100),
    state: optionalNullableTrimmedString(100),
    pincode: optionalNullableTrimmedString(12),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one profile field must be provided."
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required.").max(256),
    newPassword: passwordSchema,
  })
  .strict()
  .refine(
    (data) => data.currentPassword !== data.newPassword,
    "New password must be different from your current password."
  );

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
