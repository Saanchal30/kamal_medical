import crypto from "node:crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { getDb } from "./db/client";
import type { AccountStatus, UserRecord, UserRole } from "./types";

const SESSION_COOKIE = "kamal_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    "kamal-medical-dev-secret-change-in-production"
  );
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): SessionPayload | null {
  try {
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expected = crypto
      .createHmac("sha256", getAuthSecret())
      .update(encoded)
      .digest("base64url");
    if (
      sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ) {
      return null;
    }
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!payload.exp || Date.now() / 1000 > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function createSessionCookie(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): Promise<void> {
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const token = signToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function getCurrentUser(): Promise<UserRecord | null> {
  const session = await getCurrentSession();
  if (!session) return null;
  const db = await getDb();
  const row = await db.queryOne<{
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    status: AccountStatus | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    created_at: string;
  }>(
    "SELECT id, name, email, phone, role, status, address, city, state, pincode, created_at FROM users WHERE id = $1",
    [session.userId]
  );
  if (!row || row.status === "SUSPENDED") return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    status: row.status || "ACTIVE",
    address: row.address,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    createdAt: String(row.created_at),
  };
}

export async function requireAdmin(): Promise<UserRecord | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN" || user.status === "SUSPENDED") return null;
  return user;
}
