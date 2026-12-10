import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { listContactMessages } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

const contactSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal("")),
  subject: z.string().min(2).max(150),
  message: z.string().min(5).max(2000),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const messages = await listContactMessages();
  return NextResponse.json({ messages });
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please complete all required contact fields." },
        { status: 400 }
      );
    }
    const db = await getDb();
    const id = `msg-${crypto.randomUUID().slice(0, 10)}`;
    await db.execute(
      `INSERT INTO contact_messages (id, name, phone, email, subject, message, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        parsed.data.name.trim(),
        parsed.data.phone.trim(),
        parsed.data.email?.trim() || null,
        parsed.data.subject.trim(),
        parsed.data.message.trim(),
        "NEW",
        new Date().toISOString(),
      ]
    );
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    console.error("Contact submit error:", err);
    return NextResponse.json(
      { error: "Unable to send your message." },
      { status: 500 }
    );
  }
}
