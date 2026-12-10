import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  createNotification,
  listNotifications,
  listProductBatches,
  listProducts,
  todayISODate,
} from "@/lib/db/repositories";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const db = await getDb();
  const todayStr = todayISODate();
  const in30 = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

  // Check for expired / expiring batches & generate daily deduplicated notifications
  const [batches, prodRes, existingToday] = await Promise.all([
    listProductBatches(),
    listProducts({ includeInactive: true, limit: 1000 }),
    db.query<{ title: string }>(
      "SELECT title FROM notifications WHERE created_at >= $1",
      [`${todayStr}T00:00:00`]
    ),
  ]);

  const seenTitles = new Set(existingToday.map((r) => r.title));

  for (const b of batches) {
    if (!b.isActive || b.quantityAvailable <= 0) continue;
    if (b.expiryDate <= todayStr) {
      const title = `Expired Batch: ${b.batchNumber}`;
      if (!seenTitles.has(title)) {
        await createNotification(db, {
          type: "EXPIRED",
          title,
          message: `${b.productName || b.productId} batch ${b.batchNumber} expired on ${b.expiryDate} and is blocked from sale.`,
          linkUrl: "/admin/inventory",
        });
        seenTitles.add(title);
      }
    } else if (b.expiryDate <= in30) {
      const title = `Expiring Soon (<30d): ${b.batchNumber}`;
      if (!seenTitles.has(title)) {
        await createNotification(db, {
          type: "EXPIRING_SOON",
          title,
          message: `${b.productName || b.productId} batch ${b.batchNumber} expires on ${b.expiryDate}.`,
          linkUrl: "/admin/inventory",
        });
        seenTitles.add(title);
      }
    }
  }

  for (const p of prodRes.products) {
    if (!p.isActive) continue;
    if (p.stock === 0) {
      const title = `Out of Stock: ${p.sku}`;
      if (!seenTitles.has(title)) {
        await createNotification(db, {
          type: "OUT_OF_STOCK",
          title,
          message: `${p.name} has 0 sellable units available.`,
          linkUrl: "/admin/inventory",
        });
        seenTitles.add(title);
      }
    } else if (p.stock <= p.minStockAlert) {
      const title = `Low Stock: ${p.sku}`;
      if (!seenTitles.has(title)) {
        await createNotification(db, {
          type: "LOW_STOCK",
          title,
          message: `${p.name} is low on stock (${p.stock} units left).`,
          linkUrl: "/admin/inventory",
        });
        seenTitles.add(title);
      }
    }
  }

  const notifications = await listNotifications(150);
  return NextResponse.json({ notifications });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const body = await req.json();
  const db = await getDb();

  if (body.markAllRead) {
    await db.execute("UPDATE notifications SET is_read = $1", [true]);
  } else if (body.id) {
    await db.execute("UPDATE notifications SET is_read = $1 WHERE id = $2", [
      Boolean(body.isRead ?? true),
      String(body.id),
    ]);
  }

  const notifications = await listNotifications(150);
  return NextResponse.json({ notifications });
}
