import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const DURATION_REGEX = /^(\d+)([smhd])?$/;

export function parseDurationToMs(raw: string): number | null {
  const trimmed = raw.trim();
  const match = DURATION_REGEX.exec(trimmed);
  if (!match) return null;

  const amount = Number(match[1]);
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;

  const unit = match[2] ?? "s";
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  const ms = amount * multipliers[unit];
  if (!Number.isSafeInteger(ms) || ms <= 0) return null;
  return ms;
}

function parseTrustProxy(raw: string): boolean | number | string {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false" || trimmed === "") return false;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z
      .string()
      .trim()
      .min(1, "MONGODB_URI is required")
      .refine(
        (val) =>
          val.startsWith("mongodb://") || val.startsWith("mongodb+srv://"),
        "MONGODB_URI must start with mongodb:// or mongodb+srv://"
      ),
    CLIENT_ORIGIN: z
      .string()
      .trim()
      .min(1, "CLIENT_ORIGIN is required")
      .default("http://localhost:5173"),
    COOKIE_SECRET: z.string().trim().optional(),
    JWT_SECRET: z
      .string()
      .trim()
      .min(16, "JWT_SECRET must be at least 16 characters"),
    JWT_EXPIRES_IN: z
      .string()
      .trim()
      .default("7d")
      .refine(
        (val) => parseDurationToMs(val) !== null,
        "JWT_EXPIRES_IN must be a positive duration like 3600, 15m, 12h, or 7d"
      ),
    JWT_COOKIE_NAME: z
      .string()
      .trim()
      .min(1)
      .regex(/^[a-zA-Z0-9_-]+$/, "JWT_COOKIE_NAME must be alphanumeric/_/-")
      .default("kamal_auth_token"),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(10),
    TRUST_PROXY: z.string().trim().default("false"),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production") {
      if (data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_SECRET"],
          message: "JWT_SECRET must be at least 32 characters in production",
        });
      }
      if (!data.COOKIE_SECRET || data.COOKIE_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["COOKIE_SECRET"],
          message: "COOKIE_SECRET must be at least 32 characters in production",
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  console.error(`Invalid environment configuration:\n${formatted}`);
  process.exit(1);
}

const allowedOrigins = parsed.data.CLIENT_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const jwtExpiresInMs = parseDurationToMs(parsed.data.JWT_EXPIRES_IN)!;
const jwtExpiresInSeconds = Math.floor(jwtExpiresInMs / 1000);

export const env = {
  ...parsed.data,
  allowedOrigins,
  isProduction: parsed.data.NODE_ENV === "production",
  jwtExpiresInMs,
  jwtExpiresInSeconds,
  trustProxy: parseTrustProxy(parsed.data.TRUST_PROXY),
} as const;
