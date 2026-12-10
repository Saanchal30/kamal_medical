import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { createNotification, listPrescriptions } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

const ALLOWED_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

const MAX_FILE_BYTES = 8 * 1024 * 1024;

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const prescriptions = await listPrescriptions();
  return NextResponse.json({ prescriptions });
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    const formData = await req.formData();

    const file = formData.get("file");
    const patientName = String(formData.get("patientName") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const email = String(formData.get("email") || "").trim() || null;
    const fulfillmentRaw = String(formData.get("fulfillmentType") || "DELIVERY");
    const fulfillmentType =
      fulfillmentRaw === "STORE_PICKUP" ? "STORE_PICKUP" : "DELIVERY";
    const deliveryAddress =
      String(formData.get("deliveryAddress") || "").trim() || null;
    const city = String(formData.get("city") || "").trim() || null;
    const state = String(formData.get("state") || "").trim() || null;
    const pincode = String(formData.get("pincode") || "").trim() || null;
    const customerNotes =
      String(formData.get("customerNotes") || "").trim() || null;
    const orderIdRaw = formData.get("orderId");
    const orderId = orderIdRaw ? String(orderIdRaw).trim() : null;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a valid photo or PDF of the doctor's prescription." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Prescription file must be under 8 MB." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_EXTENSIONS[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WEBP, or PDF prescription files are allowed." },
        { status: 400 }
      );
    }

    if (patientName.length < 2 || phone.length < 8) {
      return NextResponse.json(
        { error: "Please enter patient name and valid phone number." },
        { status: 400 }
      );
    }

    if (fulfillmentType === "DELIVERY" && !orderId && deliveryAddress && deliveryAddress.length < 4) {
      return NextResponse.json(
        { error: "Please enter a complete delivery address." },
        { status: 400 }
      );
    }

    // Store outside public/ so prescription documents have NO publicly accessible URLs
    const privateDir = path.join(process.cwd(), "storage", "prescriptions");
    fs.mkdirSync(privateDir, { recursive: true });

    const id = `rx-${crypto.randomUUID().slice(0, 10)}`;
    const storedName = `${id}${ext}`;
    const targetPath = path.join(privateDir, storedName);

    const bytes = new Uint8Array(await file.arrayBuffer());
    fs.writeFileSync(targetPath, bytes);

    const fileUrl = `/api/prescriptions/${id}/file`;
    const now = new Date().toISOString();

    const db = await getDb();
    await db.execute(
      `INSERT INTO prescriptions (
        id, order_id, user_id, patient_name, phone, email, fulfillment_type,
        delivery_address, city, state, pincode, customer_notes,
        file_name, storage_path, file_url, mime_type, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
      [
        id,
        orderId,
        user?.id ?? null,
        patientName,
        phone,
        email,
        fulfillmentType,
        deliveryAddress,
        city,
        state,
        pincode,
        customerNotes,
        file.name,
        storedName,
        fileUrl,
        file.type,
        "PENDING_VERIFICATION",
        now,
      ]
    );

    await db.execute(
      `INSERT INTO prescription_history (
        id, prescription_id, from_status, to_status, note, reviewed_by_user_id, reviewed_by_name, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        `rxh-${crypto.randomUUID().slice(0, 10)}`,
        id,
        null,
        "PENDING_VERIFICATION",
        orderId
          ? "Prescription uploaded with order"
          : `Doctor's receipt uploaded for packing (${fulfillmentType === "STORE_PICKUP" ? "Store Pickup" : "Delivery"})`,
        user?.id ?? null,
        user?.name ?? patientName,
        now,
      ]
    );

    await createNotification(db, {
      type: "NEW_PRESCRIPTION",
      title: "New Doctor Receipt / Prescription Uploaded",
      message: `${patientName} (${phone}) uploaded a prescription for ${fulfillmentType === "STORE_PICKUP" ? "Store Pickup" : "Delivery"}.`,
      linkUrl: "/admin/prescriptions",
    });

    return NextResponse.json(
      {
        prescription: {
          id,
          orderId,
          patientName,
          phone,
          email,
          fulfillmentType,
          deliveryAddress,
          city,
          state,
          pincode,
          customerNotes,
          fileName: file.name,
          fileUrl,
          mimeType: file.type,
          status: "PENDING_VERIFICATION",
          createdAt: now,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Prescription upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload prescription." },
      { status: 500 }
    );
  }
}
