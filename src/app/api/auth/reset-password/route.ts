import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { logAudit } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

const changePasswordSchema = z.object({
  mode: z.literal("change"),
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8).max(100),
});

const requestResetSchema = z.object({
  mode: z.literal("request"),
  email: z.string().email(),
});

const confirmResetSchema = z.object({
  mode: z.literal("confirm"),
  email: z.string().email(),
  token: z.string().min(6),
  newPassword: z.string().min(8).max(100),
});

export async function POST(req: Request) {
  await ensureSeeded();
  const body = await req.json();
  const db = await getDb();

  if (body.mode === "change") {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }
    const row = await db.queryOne<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE id = $1",
      [user.id]
    );
    if (!row || !(await verifyPassword(parsed.data.currentPassword, row.password_hash))) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
    const nextHash = await hashPassword(parsed.data.newPassword);
    await db.execute("UPDATE users SET password_hash = $1 WHERE id = $2", [
      nextHash,
      user.id,
    ]);
    if (user.role === "ADMIN") {
      await logAudit(db, user, "PASSWORD_CHANGED", "USER", user.id, "Admin password updated");
    }
    return NextResponse.json({ ok: true, message: "Password updated successfully." });
  }

  if (body.mode === "request") {
    const parsed = requestResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    const user = await db.queryOne<{ id: string; email: string }>(
      "SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)",
      [parsed.data.email.trim()]
    );
    if (user) {
      const token = crypto.randomBytes(16).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      await db.execute(
        "UPDATE users SET reset_token = $1, reset_token_expires_at = $2 WHERE id = $3",
        [tokenHash, expiresAt, user.id]
      );
      // Never leak reset tokens in API response; log only for configured email/ops hook
      console.info(
        `[Password Reset] Token generated for ${user.email}. Configure SMTP/email transport to deliver reset tokens externally.`
      );
    }
    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email, a reset request has been logged. Contact your system administrator or configure email delivery to receive reset tokens.",
    });
  }

  if (body.mode === "confirm") {
    const parsed = confirmResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide email, valid reset token, and new password (min 8 chars)." },
        { status: 400 }
      );
    }
    const tokenHash = crypto
      .createHash("sha256")
      .update(parsed.data.token.trim())
      .digest("hex");
    const user = await db.queryOne<{
      id: string;
      reset_token: string | null;
      reset_token_expires_at: string | null;
    }>(
      "SELECT id, reset_token, reset_token_expires_at FROM users WHERE LOWER(email) = LOWER($1)",
      [parsed.data.email.trim()]
    );
    if (
      !user ||
      !user.reset_token ||
      user.reset_token !== tokenHash ||
      !user.reset_token_expires_at ||
      new Date(user.reset_token_expires_at).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: "Invalid or expired password reset token." },
        { status: 400 }
      );
    }
    const nextHash = await hashPassword(parsed.data.newPassword);
    await db.execute(
      "UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires_at = NULL WHERE id = $2",
      [nextHash, user.id]
    );
    return NextResponse.json({ ok: true, message: "Password has been reset." });
  }

  return NextResponse.json({ error: "Unsupported reset mode." }, { status: 400 });
}
