import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionCookie, hashPassword } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { createNotification } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(8).max(20).optional().or(z.literal("")),
  password: z.string().min(6).max(100),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide valid name, email, and a password (min 6 chars)." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.queryOne<{ id: string }>(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(parsed.data.password);
    const now = new Date().toISOString();

    await db.execute(
      `INSERT INTO users (id, name, email, phone, password_hash, role, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        parsed.data.name.trim(),
        email,
        parsed.data.phone?.trim() || null,
        passwordHash,
        "CUSTOMER",
        "ACTIVE",
        now,
      ]
    );

    await createNotification(db, {
      type: "NEW_CUSTOMER",
      title: "New Customer Registered",
      message: `${parsed.data.name.trim()} (${email}) created a customer account.`,
      linkUrl: `/admin/customers`,
    });

    await createSessionCookie({
      id,
      email,
      name: parsed.data.name.trim(),
      role: "CUSTOMER",
    });

    return NextResponse.json(
      {
        user: {
          id,
          name: parsed.data.name.trim(),
          email,
          role: "CUSTOMER",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unable to create account." },
      { status: 500 }
    );
  }
}
