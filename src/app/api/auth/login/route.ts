import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionCookie, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { ensureSeeded } from "@/lib/db/seed";
import type { UserRole } from "@/lib/types";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const user = await db.queryOne<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: UserRole;
    }>("SELECT id, name, email, password_hash, role FROM users WHERE LOWER(email) = LOWER($1)", [
      parsed.data.email.trim(),
    ]);

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await createSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}
