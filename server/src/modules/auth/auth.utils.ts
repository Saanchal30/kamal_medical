import bcrypt from "bcryptjs";
import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import type { AuthTokenPayload } from "./auth.types.js";

const BCRYPT_SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(
    {
      sub: payload.sub,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.jwtExpiresInSeconds,
      algorithm: "HS256",
    }
  );
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string" ||
      typeof decoded.role !== "string" ||
      typeof decoded.tokenVersion !== "number"
    ) {
      return null;
    }
    return decoded as AuthTokenPayload;
  } catch {
    return null;
  }
}

export function getAuthCookieOptions(includeMaxAge = true): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    ...(includeMaxAge ? { maxAge: env.jwtExpiresInMs } : {}),
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.JWT_COOKIE_NAME, token, getAuthCookieOptions(true));
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.JWT_COOKIE_NAME, getAuthCookieOptions(false));
}
