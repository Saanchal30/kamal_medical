import fs from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";

type SqlValue = string | number | boolean | null;

export interface DbQueryRunner {
  dialect: "postgres" | "sqlite";
  query<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T | null>;
  execute(sql: string, params?: SqlValue[]): Promise<void>;
}

export interface DbAdapter extends DbQueryRunner {
  transaction<T>(fn: (tx: DbQueryRunner) => Promise<T>): Promise<T>;
}

const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CUSTOMER',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  reset_token TEXT,
  reset_token_expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon_name TEXT NOT NULL DEFAULT 'Pill',
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  gstin TEXT,
  notes TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  generic_name TEXT,
  slug TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL,
  manufacturer TEXT,
  category_id TEXT NOT NULL REFERENCES categories(id),
  description TEXT NOT NULL,
  composition TEXT,
  strength TEXT,
  dosage_form TEXT,
  pack_size TEXT,
  usage_info TEXT,
  purchase_price REAL,
  mrp REAL NOT NULL,
  price REAL NOT NULL,
  discount_percent REAL NOT NULL DEFAULT 0,
  gst_percent REAL NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  min_stock_alert INTEGER NOT NULL DEFAULT 10,
  requires_prescription INTEGER NOT NULL DEFAULT 0,
  is_popular INTEGER NOT NULL DEFAULT 0,
  is_bestseller INTEGER NOT NULL DEFAULT 0,
  is_featured INTEGER NOT NULL DEFAULT 0,
  show_on_homepage INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  image_url TEXT NOT NULL,
  gallery_urls TEXT NOT NULL DEFAULT '[]',
  is_sample_data INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS product_batches (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  batch_number TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  purchase_price REAL,
  quantity_received INTEGER NOT NULL DEFAULT 0,
  quantity_available INTEGER NOT NULL DEFAULT 0,
  received_at TEXT NOT NULL,
  notes TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_id TEXT REFERENCES product_batches(id) ON DELETE SET NULL,
  transaction_type TEXT NOT NULL,
  previous_quantity INTEGER NOT NULL,
  quantity_delta INTEGER NOT NULL,
  new_quantity INTEGER NOT NULL,
  reason TEXT NOT NULL,
  reference_id TEXT,
  admin_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  admin_user_name TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS banners (
  id TEXT PRIMARY KEY,
  slot TEXT NOT NULL,
  badge TEXT,
  title TEXT NOT NULL,
  subtitle TEXT,
  cta_label TEXT NOT NULL,
  cta_href TEXT NOT NULL,
  image_url TEXT NOT NULL,
  bg_tone TEXT NOT NULL DEFAULT 'blue',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'PENDING',
  order_status TEXT NOT NULL DEFAULT 'PENDING',
  requires_prescription INTEGER NOT NULL DEFAULT 0,
  prescription_status TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
  prescription_notes TEXT,
  subtotal REAL NOT NULL,
  discount_total REAL NOT NULL DEFAULT 0,
  tax_total REAL NOT NULL DEFAULT 0,
  delivery_fee REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL,
  notes TEXT,
  internal_notes TEXT,
  stock_deducted INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_sku TEXT NOT NULL,
  mrp REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL,
  gst_percent REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  cost_price REAL,
  quantity INTEGER NOT NULL,
  requires_prescription INTEGER NOT NULL DEFAULT 0,
  batch_allocations TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  changed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  changed_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  transaction_ref TEXT,
  notes TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
  amount REAL NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PROCESSED',
  processed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  processed_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  user_id TEXT REFERENCES users(id),
  patient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  fulfillment_type TEXT NOT NULL DEFAULT 'DELIVERY',
  delivery_address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  customer_notes TEXT,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
  reviewer_notes TEXT,
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_name TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prescription_history (
  id TEXT PRIMARY KEY,
  prescription_id TEXT NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS store_settings (
  id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  logo_url TEXT NOT NULL DEFAULT '/images/logo/kamal-logo.svg',
  announcement_text TEXT NOT NULL,
  hero_badge TEXT NOT NULL DEFAULT 'YOUR TRUSTED HEALTHCARE PARTNER',
  hero_heading TEXT NOT NULL DEFAULT 'Your Health, Our Priority.',
  hero_description TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL,
  owner_role TEXT NOT NULL,
  owner_bio TEXT NOT NULL,
  owner_image_url TEXT NOT NULL,
  store_image_url TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city_state_pin TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  email TEXT NOT NULL,
  business_hours TEXT NOT NULL,
  map_embed_url TEXT NOT NULL,
  gstin TEXT NOT NULL DEFAULT '',
  min_order_value REAL NOT NULL DEFAULT 0,
  cod_enabled INTEGER NOT NULL DEFAULT 1,
  store_pickup_enabled INTEGER NOT NULL DEFAULT 1,
  online_payment_enabled INTEGER NOT NULL DEFAULT 0,
  online_payment_label TEXT NOT NULL,
  delivery_fee REAL NOT NULL DEFAULT 0,
  free_delivery_threshold REAL NOT NULL DEFAULT 0,
  social_links TEXT NOT NULL DEFAULT '{}',
  homepage_sections TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NEW',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_url TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  admin_user_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  created_at TEXT NOT NULL
);
`;

function convertPgPlaceholdersToSqlite(
  sql: string,
  params: SqlValue[] = []
): { sql: string; params: Array<string | number | null> } {
  const expanded: Array<string | number | null> = [];
  const convertedSql = sql.replace(/\$(\d+)/g, (_, idxStr: string) => {
    const idx = Number(idxStr) - 1;
    const raw = params[idx];
    if (typeof raw === "boolean") {
      expanded.push(raw ? 1 : 0);
    } else if (raw === undefined) {
      expanded.push(null);
    } else {
      expanded.push(raw);
    }
    return "?";
  });
  return { sql: convertedSql, params: expanded };
}

function makePgRunner(client: Pool | PoolClient): DbQueryRunner {
  return {
    dialect: "postgres",
    async query<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []) {
      const result = await client.query(sql, params);
      return result.rows as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []) {
      const result = await client.query(sql, params);
      return (result.rows[0] as T | undefined) ?? null;
    },
    async execute(sql: string, params: SqlValue[] = []) {
      await client.query(sql, params);
    },
  };
}

const SQLITE_MIGRATIONS: Array<{ table: string; column: string; ddl: string }> = [
  { table: "users", column: "status", ddl: "TEXT NOT NULL DEFAULT 'ACTIVE'" },
  { table: "users", column: "reset_token", ddl: "TEXT" },
  { table: "users", column: "reset_token_expires_at", ddl: "TEXT" },
  { table: "products", column: "generic_name", ddl: "TEXT" },
  { table: "products", column: "manufacturer", ddl: "TEXT" },
  { table: "products", column: "strength", ddl: "TEXT" },
  { table: "products", column: "usage_info", ddl: "TEXT" },
  { table: "products", column: "purchase_price", ddl: "REAL" },
  { table: "products", column: "discount_percent", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "products", column: "gst_percent", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "products", column: "min_stock_alert", ddl: "INTEGER NOT NULL DEFAULT 10" },
  { table: "products", column: "show_on_homepage", ddl: "INTEGER NOT NULL DEFAULT 1" },
  { table: "products", column: "updated_at", ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: "orders", column: "discount_total", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "orders", column: "tax_total", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "orders", column: "internal_notes", ddl: "TEXT" },
  { table: "orders", column: "stock_deducted", ddl: "INTEGER NOT NULL DEFAULT 1" },
  { table: "order_items", column: "mrp", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "order_items", column: "gst_percent", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "order_items", column: "tax_amount", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "order_items", column: "cost_price", ddl: "REAL" },
  { table: "order_items", column: "batch_allocations", ddl: "TEXT NOT NULL DEFAULT '[]'" },
  { table: "prescriptions", column: "email", ddl: "TEXT" },
  { table: "prescriptions", column: "fulfillment_type", ddl: "TEXT NOT NULL DEFAULT 'DELIVERY'" },
  { table: "prescriptions", column: "delivery_address", ddl: "TEXT" },
  { table: "prescriptions", column: "city", ddl: "TEXT" },
  { table: "prescriptions", column: "state", ddl: "TEXT" },
  { table: "prescriptions", column: "pincode", ddl: "TEXT" },
  { table: "prescriptions", column: "customer_notes", ddl: "TEXT" },
  { table: "prescriptions", column: "storage_path", ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: "prescriptions", column: "reviewed_by_user_id", ddl: "TEXT" },
  { table: "prescriptions", column: "reviewed_by_name", ddl: "TEXT" },
  { table: "prescriptions", column: "reviewed_at", ddl: "TEXT" },
  { table: "store_settings", column: "logo_url", ddl: "TEXT NOT NULL DEFAULT '/images/logo/kamal-logo.svg'" },
  { table: "store_settings", column: "hero_badge", ddl: "TEXT NOT NULL DEFAULT 'YOUR TRUSTED HEALTHCARE PARTNER'" },
  { table: "store_settings", column: "hero_heading", ddl: "TEXT NOT NULL DEFAULT 'Your Health, Our Priority.'" },
  { table: "store_settings", column: "hero_description", ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: "store_settings", column: "gstin", ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: "store_settings", column: "min_order_value", ddl: "REAL NOT NULL DEFAULT 0" },
  { table: "store_settings", column: "social_links", ddl: "TEXT NOT NULL DEFAULT '{}'" },
  { table: "store_settings", column: "homepage_sections", ddl: "TEXT NOT NULL DEFAULT '{}'" },
];

let cachedAdapter: DbAdapter | null = null;
let initPromise: Promise<DbAdapter> | null = null;

async function createAdapter(): Promise<DbAdapter> {
  const dbUrl = process.env.DATABASE_URL?.trim() ?? "";

  if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
    const pool = new Pool({ connectionString: dbUrl });
    const schemaPath = path.join(process.cwd(), "db", "schema.postgresql.sql");
    if (fs.existsSync(schemaPath)) {
      const ddl = fs.readFileSync(schemaPath, "utf8");
      await pool.query(ddl);
    }
    const baseRunner = makePgRunner(pool);
    return {
      ...baseRunner,
      async transaction<T>(fn: (tx: DbQueryRunner) => Promise<T>): Promise<T> {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await fn(makePgRunner(client));
          await client.query("COMMIT");
          return result;
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }
      },
    };
  }

  const { DatabaseSync } = await import("node:sqlite");
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "kamal.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SQLITE_SCHEMA);

  // Idempotent column migrations for existing local SQLite databases
  const tableCols = new Map<string, Set<string>>();
  for (const mig of SQLITE_MIGRATIONS) {
    let cols = tableCols.get(mig.table);
    if (!cols) {
      const info = db.prepare(`PRAGMA table_info(${mig.table})`).all() as Array<{
        name: string;
      }>;
      cols = new Set(info.map((c) => c.name));
      tableCols.set(mig.table, cols);
    }
    if (!cols.has(mig.column)) {
      db.exec(`ALTER TABLE ${mig.table} ADD COLUMN ${mig.column} ${mig.ddl}`);
      cols.add(mig.column);
    }
  }

  const sqliteRunner: DbQueryRunner = {
    dialect: "sqlite",
    async query<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []) {
      const normalized = convertPgPlaceholdersToSqlite(sql, params);
      const stmt = db.prepare(normalized.sql);
      return stmt.all(...normalized.params) as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []) {
      const normalized = convertPgPlaceholdersToSqlite(sql, params);
      const stmt = db.prepare(normalized.sql);
      return (stmt.get(...normalized.params) as T | undefined) ?? null;
    },
    async execute(sql: string, params: SqlValue[] = []) {
      const normalized = convertPgPlaceholdersToSqlite(sql, params);
      const stmt = db.prepare(normalized.sql);
      stmt.run(...normalized.params);
    },
  };

  return {
    ...sqliteRunner,
    async transaction<T>(fn: (tx: DbQueryRunner) => Promise<T>): Promise<T> {
      db.exec("BEGIN IMMEDIATE");
      try {
        const res = await fn(sqliteRunner);
        db.exec("COMMIT");
        return res;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
}

export async function getDb(): Promise<DbAdapter> {
  if (cachedAdapter) return cachedAdapter;
  if (!initPromise) {
    initPromise = createAdapter().then((adapter) => {
      cachedAdapter = adapter;
      return adapter;
    });
  }
  return initPromise;
}
