import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { logAudit } from "@/lib/db/repositories";

const reviewSchema = z.object({
  status: z
    .enum([
      "PENDING_VERIFICATION",
      "APPROVED",
      "REJECTED",
      "ADDITIONAL_INFO_REQUIRED",
    ])
    .optional(),
  reviewerNotes: z.string().max(500).optional().nullable(),
  orderId: z.string().optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const body = await req.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid prescription update fields" },
      { status: 400 }
    );
  }

  const db = await getDb();
  const existing = await db.queryOne<{
    id: string;
    order_id: string | null;
    status: string;
    reviewer_notes: string | null;
  }>(
    "SELECT id, order_id, status, reviewer_notes FROM prescriptions WHERE id = $1",
    [id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Prescription not found" }, { status: 404 });
  }

  const now = new Date().toISOString();
  const nextStatus = parsed.data.status ?? existing.status;
  const nextOrderId =
    parsed.data.orderId !== undefined
      ? parsed.data.orderId || null
      : existing.order_id;
  const nextNotes =
    parsed.data.reviewerNotes !== undefined
      ? parsed.data.reviewerNotes?.trim() || null
      : existing.reviewer_notes;

  await db.transaction(async (tx) => {
    await tx.execute(
      `UPDATE prescriptions SET
        status = $1, reviewer_notes = $2, order_id = $3,
        reviewed_by_user_id = $4, reviewed_by_name = $5, reviewed_at = $6
       WHERE id = $7`,
      [nextStatus, nextNotes, nextOrderId, admin.id, admin.name, now, id]
    );

    if (parsed.data.status && parsed.data.status !== existing.status) {
      await tx.execute(
        `INSERT INTO prescription_history (
          id, prescription_id, from_status, to_status, note, reviewed_by_user_id, reviewed_by_name, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          `rxh-${crypto.randomUUID().slice(0, 10)}`,
          id,
          existing.status,
          nextStatus,
          nextNotes,
          admin.id,
          admin.name,
          now,
        ]
      );
    }

    if (nextOrderId) {
      await tx.execute(
        "UPDATE orders SET prescription_status = $1, prescription_notes = $2, updated_at = $3 WHERE id = $4",
        [nextStatus, nextNotes, now, nextOrderId]
      );
    }

    await logAudit(
      tx,
      admin,
      "PRESCRIPTION_REVIEWED",
      "PRESCRIPTION",
      id,
      `Status: ${nextStatus}${nextNotes ? ` | Notes: ${nextNotes}` : ""}`
    );
  });

  return NextResponse.json({ ok: true });
}
