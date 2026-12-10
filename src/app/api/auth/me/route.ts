import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/client";

const profileSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().max(20).optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  pincode: z.string().max(12).optional().nullable(),
});

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile fields" }, { status: 400 });
  }

  const db = await getDb();
  await db.execute(
    `UPDATE users SET name = $1, phone = $2, address = $3, city = $4, state = $5, pincode = $6
     WHERE id = $7`,
    [
      parsed.data.name.trim(),
      parsed.data.phone?.trim() || null,
      parsed.data.address?.trim() || null,
      parsed.data.city?.trim() || null,
      parsed.data.state?.trim() || null,
      parsed.data.pincode?.trim() || null,
      user.id,
    ]
  );

  const updated = await getCurrentUser();
  return NextResponse.json({ user: updated });
}
