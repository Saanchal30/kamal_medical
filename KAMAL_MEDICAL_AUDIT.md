# Kamal Medical Store — Technical Audit Report

**Audit Date:** 2026-12-20  
**Target Repository:** `c:\Users\Lenovo\OneDrive\Desktop\kamal_medical`  
**Git Commit Audited:** `11d8831` (*Initial commit: Kamal Medical Store online pharmacy, admin dashboard, DrugSetu API, and prescription upload*)  
**Scope:** Read-only technical audit of existing codebase, schemas, APIs, security, code quality, testing/deployment setup, and MERN compatibility. No project source files were modified, deleted, or created outside this report.

> **Verification Note:** All findings below are traced to exact source code lines and verified via read-only inspection, `tsc --noEmit` (passed, exit `0`), installed `node_modules` inspection, and read-only SQLite inspection of `data/kamal.db`. Live end-to-end HTTP flows, `next build`, PostgreSQL runtime execution, and DrugSetu external API calls were **not executed** during this audit and are marked **Unverified (runtime)** where applicable. No `.env` or `.env.local` file exists in the workspace (only `.env.example`).

---

## 1. Executive Summary

Kamal Medical Store is a **full-stack Next.js 15 (App Router) + TypeScript + React 19 + Tailwind CSS v4** online pharmacy storefront and admin operations portal backed by a **dual SQL adapter** (`node:sqlite` for local development and `pg` for PostgreSQL in staging/production). The codebase comprises **108 source/schema files** totaling **20,221 lines** across `src/` and `db/` (`30` page files: `14` storefront + `16` admin; `33` API route handlers).

**Key Conclusions:**
- **Stack mismatch vs. MERN:** The project is **not** a MERN stack application. It uses **Next.js (App Router + Server Components + Route Handlers)** instead of a standalone React SPA + Express backend, and **SQLite / PostgreSQL** instead of MongoDB. Only **React** and **Node.js** directly satisfy MERN requirements.
- **Core commerce & pharmacy workflows are largely implemented** in code: catalog browsing, cart/wishlist (`localStorage`), checkout with FEFO (first-expiry-first-out) batch stock deduction, prescription upload/review/pack-to-order, order status workflow, batch inventory & stock adjustment ledger, supplier creation, printable HTML invoice view, customer directory, analytics aggregations, and CSV exports.
- **Noteworthy gaps & broken/partial features:** Password reset (`request`/`confirm`) has **no email/delivery transport** so tokens cannot reach users; online payment gateway (`ONLINE_GATEWAY`) has **no gateway SDK or webhook**; supplier edit/delete, purchase orders, and dedicated POS/counter billing do not exist; `format=xls` exports plain CSV disguised with an `.xls` extension; `npm run lint` references `next lint` while `eslint` is **not installed**; and **zero automated tests or CI/CD/deployment configs** exist.
- **Material security issues identified:** Unauthenticated PII disclosure on `/order-confirmation/[orderNumber]` (with low-entropy order numbers), unauthenticated exposure of `purchasePrice` and batch/supplier data on `GET /api/products` and `GET /api/products/[id]`, missing prescription ownership/reuse checks on `POST /api/orders`, hardcoded HMAC fallback secret when `AUTH_SECRET` is unset, client-MIME-only file uploads including **SVG** in `public/uploads/` (stored XSS risk), unauthenticated proxy to the DrugSetu API, missing rate limiting/CSRF checks/security headers, and `login` issuing session cookies to `SUSPENDED` users.
- **Type safety check:** `npm run typecheck` (`tsc --noEmit`) passed with exit code `0`.

### Summary of Prioritized Findings

| Severity | Count | Key Themes |
| --- | :---: | --- |
| **Critical / High** | 6 | PII exposure on order confirmation; Rx hijacking in checkout; SVG upload XSS; hardcoded auth secret fallback; cost/batch data leak on public product APIs; non-atomic batch update race on PostgreSQL |
| **Medium** | 11 | Unauthenticated DrugSetu proxy; unauthenticated prescription upload + unvalidated `orderId`; missing order state-machine guards & uncapped refunds; broken password reset delivery; `SUSPENDED` login cookie issuance; CSV formula injection & fake `.xls`; missing SQLite secondary indexes; missing security headers; no rate limiting; `Promise.all` executing admin DB queries before redirect; missing `eslint` despite `lint` script |
| **Low** | 7 | N+1 order/prescription queries; unused API endpoints (`/api/admin/audit`, `/api/admin/overview`); unused category `image_url` on homepage + missing seeded SVG files; `GET /api/admin/notifications` mutates DB; `DELETE /api/products/[id]` cascades stock ledger history; `next/image` unoptimized with raw `<img>`; zero automated tests & deployment configs |

---

## 2. Project Architecture & Application Flow

### 2.1 Folder Structure

```text
kamal_medical/
├── .env.example                 # Environment variable template (no .env/.env.local present)
├── .gitignore
├── next.config.ts               # Only sets images: { unoptimized: true }
├── package.json                 # Next 15, React 19, pg, zod, bcryptjs, lucide-react, Tailwind 4
├── postcss.config.mjs           # @tailwindcss/postcss plugin
├── tsconfig.json                # Strict TS, ES2022, path alias @/* -> ./src/*
├── data/
│   └── kamal.db                 # Local SQLite database (auto-created/seeded, gitignored)
├── db/
│   └── schema.postgresql.sql    # PostgreSQL DDL (18 tables, 10 secondary indexes)
├── public/images/               # SVG placeholder assets (banners, logo, owner, products, store)
│   └── categories/              # Contains only README.txt (no .svg files despite DB paths)
└── src/
    ├── app/
    │   ├── layout.tsx           # Root Server Component (loads settings, categories, user)
    │   ├── globals.css          # Tailwind v4 @import + @theme design tokens
    │   ├── page.tsx             # Storefront homepage (dynamic SSR)
    │   ├── shop/page.tsx        # Catalog + DrugSetu search
    │   ├── product/[slug]/page.tsx
    │   ├── cart/page.tsx
    │   ├── checkout/page.tsx
    │   ├── order-confirmation/[orderNumber]/page.tsx
    │   ├── upload-prescription/page.tsx
    │   ├── account/page.tsx     # Customer login/register/profile/orders
    │   ├── wishlist/page.tsx
    │   ├── about/page.tsx
    │   ├── contact/page.tsx
    │   ├── privacy-policy/page.tsx
    │   ├── return-policy/page.tsx
    │   ├── terms/page.tsx
    │   ├── admin/               # 16 pages (login, dashboard, orders, products, categories,
    │   │                        # inventory, prescriptions, customers, analytics, homepage,
    │   │                        # settings, notifications, profile + [id] detail routes)
    │   └── api/                 # 33 RESTful Next.js Route Handlers
    ├── components/
    │   ├── account/             # AccountClient
    │   ├── admin/               # 15 admin client components + AdminShell + SalesCharts
    │   ├── checkout/            # CheckoutClient
    │   ├── contact/             # ContactFormClient
    │   ├── home/                # QuickFinderBar, ProductShowcaseTabs
    │   ├── layout/              # StorefrontChrome, SiteHeader, SiteFooter, CartDrawer, FloatingWhatsApp
    │   ├── prescriptions/       # UploadPrescriptionClient
    │   ├── products/            # ProductCard, ProductDetailClient
    │   ├── providers/           # StoreContext (cart & wishlist in localStorage)
    │   ├── shop/                # ShopCatalogClient
    │   └── ui/                  # CategoryIcon
    └── lib/
        ├── auth.ts              # bcryptjs hashing, HMAC-SHA256 cookie token, session guards
        ├── admin-guard.ts       # requireAdminOrRedirect() for admin Server Components
        ├── drugsetu.ts          # External DrugSetu REST API client
        ├── format.ts            # INR formatting, discount %, WhatsApp URL, Indian date format
        ├── types.ts             # Shared TypeScript interfaces & union types
        └── db/
            ├── client.ts        # Dual DB adapter (pg / node:sqlite) + SQLite DDL & column migrations
            ├── repositories.ts  # Raw SQL data access & mappers
            ├── analytics.ts     # In-memory KPI, time-series, profit & category aggregations
            ├── seed.ts          # Auto-seed logic (idempotent, invoked via ensureSeeded())
            └── seed-cli.ts      # CLI wrapper for npm run db:seed
```

### 2.2 Architecture & Application Flow

- **Monolithic Full-Stack Next.js App Router:** There is no separate backend server or API service. Server Components read directly from `src/lib/db/repositories.ts` and `src/lib/db/analytics.ts`, while client components call `src/app/api/**/route.ts` via `fetch`.
- **Rendering Mode:** `src/app/layout.tsx`, `src/app/page.tsx`, and dynamic storefront/admin pages explicitly export `export const dynamic = "force-dynamic"`, opting out of static generation and querying the database per request.
- **No Global Middleware:** There is no `src/middleware.ts`. Authentication and authorization are performed inside individual Server Components (`requireAdminOrRedirect()`) and API route handlers (`requireAdmin()`, `getCurrentUser()`).
- **Client State:** Shopping cart (`kamal_medical_cart_v1`) and wishlist (`kamal_medical_wishlist_v1`) are persisted exclusively in browser `localStorage` via `StoreContext` (`src/components/providers/StoreContext.tsx`). Pending checkout prescription metadata (`kamal_pending_rx`) is stored in `sessionStorage` (`ProductDetailClient.tsx`, `CheckoutClient.tsx`).
- **Database Initialization:** `ensureSeeded()` (`src/lib/db/seed.ts`) runs lazily on first query in the Node process and seeds 1 admin user, `store_settings`, 1 supplier, 8 categories, 20 sample products, 20 product batches, and 5 banners.
- **File Storage:**
  - Uploaded prescription files are stored outside `public/` under `./storage/prescriptions/` and served via authenticated `GET /api/prescriptions/[id]/file`.
  - Admin media uploads (logo, products, categories, owner/store photos, banners) are written to `./public/uploads/<folder>/` (local filesystem, non-persistent on serverless/ephemeral hosts).
- **Largest Source Files:**
  - `src/lib/db/seed.ts` — 1,044 lines
  - `src/lib/db/repositories.ts` — 982 lines
  - `src/components/admin/ProductsAdminClient.tsx` — 978 lines
  - `src/components/admin/InventoryAdminClient.tsx` — 717 lines
  - `src/components/shop/ShopCatalogClient.tsx` — 705 lines
  - `src/app/page.tsx` — 564 lines
  - `src/components/admin/PrescriptionsAdminClient.tsx` — 545 lines
  - `src/components/checkout/CheckoutClient.tsx` — 537 lines

---

## 3. Complete Technology Stack

Verified from `package.json` and installed `node_modules/*/package.json`:

| Layer | Technology / Package | Declared Range (`package.json`) | Installed Version |
| --- | --- | --- | --- |
| Runtime | Node.js | (none specified) | `v24.13.0` (`npm 11.6.2`) |
| Framework | `next` (App Router) | `^15.3.0` | `15.5.29` |
| UI Library | `react` / `react-dom` | `^19.0.0` | `19.3.1` |
| Language | `typescript` | `^5.7.3` | `5.9.3` |
| Styling | `tailwindcss` / `@tailwindcss/postcss` | `^4.0.9` | `4.3.5` |
| Icons | `lucide-react` | `^0.475.0` | `0.475.0` |
| Validation | `zod` | `^3.24.2` | `3.25.76` |
| Password Hashing | `bcryptjs` | `^2.4.3` | `2.4.3` |
| Database (Dev) | `node:sqlite` (`DatabaseSync`, built-in) | Node built-in | Experimental in Node `24.13.0` |
| Database (Prod) | `pg` (PostgreSQL driver) | `^8.14.1` | `8.23.1` |
| External API | DrugSetu REST API (`fetch`) | Env-configured | Server-side HTTP client |
| Fonts | Google Fonts (`Inter`, `Plus Jakarta Sans`) | CDN `<link>` in `layout.tsx` | External |
| Dev Types | `@types/node`, `@types/pg`, `@types/react`, `@types/react-dom`, `@types/bcryptjs` | See `package.json` | Installed |
| Linting | `eslint` (referenced by `next lint`) | **Missing** | **Not installed** |
| Testing | Jest / Vitest / Playwright / Cypress | **Missing** | **None** |
| ORM / Migrations | Prisma / Drizzle / Knex / etc. | **Missing** | Raw SQL + ad-hoc `ALTER TABLE` |
| Charting Library | Recharts / Chart.js / etc. | **Missing** | Hand-built CSS flex bar chart (`SalesCharts.tsx`) |
| Payment Gateway | Razorpay / Stripe / PayU | **Missing** | None |
| Email / SMS / SMTP | Nodemailer / Resend / Twilio | **Missing** | None |

---

## 4. Existing Features & Actual Implementation Status

Every feature below is traced from UI through API to database persistence.

**Classification Key:** `Working` | `Partially Working` | `UI Only` | `Broken` | `Missing`  
*(All interactive flows marked **Unverified (runtime)** were verified statically in code only.)*

| Domain | Feature | Status | Evidence & Notes |
| --- | --- | --- | --- |
| **Dashboard** | KPI cards (Sales, Orders, Paid Revenue, Pending, Completed, Products, Low/Out of Stock, Customers) + date range filters | **Working** *(Unverified runtime)* | `src/app/admin/dashboard/page.tsx`, `DashboardOverviewClient.tsx`, `src/lib/db/analytics.ts`, `GET /api/admin/analytics`. Period comparisons calculated in JS from all orders. |
| **Dashboard** | Sales / Revenue / Orders bar charts (daily/weekly/monthly/yearly) | **Working** *(Unverified runtime)* | `SalesCharts.tsx` renders HTML/CSS div bars from `analytics.series`. No charting library; currently empty in `data/kamal.db` (0 orders). |
| **Dashboard** | Recent orders, best-selling products, popular categories, low-stock/expiry alerts, pending Rx, recent customers | **Working** *(Unverified runtime)* | Real DB queries in `admin/dashboard/page.tsx` and `analytics.ts`. |
| **Medicine Management** | Product CRUD (create, edit, soft-archive/delete, flags, gallery URLs, image upload) | **Working** *(Unverified runtime)* | `ProductsAdminClient.tsx`, `POST /api/products`, `PATCH/DELETE /api/products/[id]`, `POST /api/admin/upload`. Creates initial batch on product creation when `stock > 0`. Caveat: `DELETE` cascades `inventory_transactions` if unused in orders. |
| **Medicine Management** | Bulk CSV product import | **Partially Working** *(Unverified runtime)* | `POST /api/products/import`. Parses basic CSV and creates products + initial batch; skips duplicate SKUs silently; lacks validation for `price <= mrp`, `expiry_date` format, `gst_percent` bounds, negative `purchase_price`, and per-row error reporting. |
| **Medicine Management** | DrugSetu medicine lookup (admin auto-fill & storefront search) | **Partially Working** *(Unverified runtime)* | `src/lib/drugsetu.ts`, `/api/admin/drugsetu/*`, `/api/medicines/lookup/*`, `ShopCatalogClient.tsx`. Code wired end-to-end, but `DRUGSETU_PRIVATE_KEY` is unconfigured (no `.env.local`), and public endpoint has no auth or rate limit. |
| **Medicine Management** | Category CRUD & icon/image upload | **Partially Working** *(Unverified runtime)* | `CategoriesAdminClient.tsx`, `/api/categories`, `/api/categories/[id]`. Admin can upload/set `imageUrl`, but storefront homepage (`src/app/page.tsx:148-150`) always renders `<CategoryIcon>` and never displays `cat.imageUrl`. Duplicate slug creation throws unhandled 500. |
| **Inventory** | Batch tracking, expiry alerts (≤30d, 31–60d, expired), FEFO deduction & expired-batch exclusion | **Working** *(Unverified runtime)* | `InventoryAdminClient.tsx`, `src/app/api/admin/inventory/route.ts`, `syncProductSellableStock()` (`repositories.ts:319-336`), FEFO loop in `POST /api/orders` & `pack-order`. |
| **Inventory** | Manual stock-in (new batch) & audit-logged batch adjustments | **Working** *(Unverified runtime)* | `POST /api/admin/inventory` (`add_batch`, `adjust_batch`). Note: lacks validation that `productId`/`supplierId` exist (FK error returns 500); `inventory_transactions` logs batch-level quantities rather than total product stock. |
| **Inventory** | Low-stock / out-of-stock / expiry notifications | **Partially Working** *(Unverified runtime)* | Created on order/adjustment and on `GET /api/admin/notifications` (mutates DB during GET). No background scheduler/cron or email/WhatsApp push. |
| **Billing & Orders** | Storefront checkout (COD / Store Pickup), tax/GST extraction, delivery fee, order creation | **Working** *(Unverified runtime)* | `CheckoutClient.tsx`, `POST /api/orders`. Server recalculates subtotal, inclusive GST, delivery fee, min order value, and FEFO stock inside a transaction. |
| **Billing & Orders** | Online payment gateway (`ONLINE_GATEWAY`) | **Partially Working** | Toggleable in `settings` (`SettingsAdminClient.tsx`, `CheckoutClient.tsx:438-453`), accepted by `POST /api/orders`, creates `PENDING` payment row. **No Razorpay/Stripe SDK, checkout session, callback, or webhook verification exists.** |
| **Billing & Orders** | Admin order list, filters, status updates, payment marking, cancellation stock restore, refund record | **Partially Working** *(Unverified runtime)* | `OrdersListClient.tsx`, `OrderDetailClient.tsx`, `PATCH /api/orders/[id]`. Enforces Rx `APPROVED` gate before fulfillment. Weaknesses: no valid state-transition guard (e.g., `DELIVERED`→`CANCELLED` restores stock; `CANCELLED`→`CONFIRMED` does not re-deduct), uncapped `refundAmount`, no automatic refund on cancelling a `PAID` order. |
| **Billing & Orders** | Printable HTML invoice / Save as PDF (`window.print()`) | **Working** *(Unverified runtime)* | `OrderDetailClient.tsx:103-256`. Relies on browser print; no server-side PDF generator. |
| **Billing & Orders** | Walk-in POS / counter billing, manual invoice creation, coupons/discounts | **Missing** | No POS screen, manual order creation (except pack-from-prescription), or promo code tables/logic. |
| **Prescriptions** | Standalone prescription upload & checkout-linked Rx upload | **Working** *(Unverified runtime)* | `UploadPrescriptionClient.tsx`, `ProductDetailClient.tsx`, `CheckoutClient.tsx`, `POST /api/prescriptions`, private file serving via `GET /api/prescriptions/[id]/file`. Note: unauthenticated upload and missing ownership check on checkout linkage (see Security). |
| **Prescriptions** | Admin review workflow, history, link to order, & pack-medicines-into-order | **Working** *(Unverified runtime)* | `PrescriptionsAdminClient.tsx`, `PATCH /api/prescriptions/[id]`, `POST /api/admin/prescriptions/[id]/pack-order`. |
| **Customers** | Customer registration, profile/address update, order history | **Working** *(Unverified runtime)* | `AccountClient.tsx`, `POST /api/auth/register`, `GET/PATCH /api/auth/me`, `src/app/account/page.tsx`. |
| **Customers** | Admin customer directory, search, order history, spend total, suspend/reactivate | **Working** *(Unverified runtime)* | `CustomersAdminClient.tsx`, `CustomerDetailClient.tsx`, `GET /api/admin/customers`, `GET/PATCH /api/admin/customers/[id]`. Note: guest checkout orders are not shown as standalone customers; contact enquiries are read-only (no status update/delete endpoint). |
| **Suppliers** | Add & list suppliers | **Working** *(Unverified runtime)* | `InventoryAdminClient.tsx` Suppliers tab, `GET /api/admin/inventory`, `POST /api/admin/inventory` (`action: "add_supplier"`). |
| **Suppliers** | Edit / deactivate / delete suppliers; purchase orders; supplier ledger/payments | **Missing** | No `PATCH`/`DELETE` supplier API or UI; no purchase order tables or workflow. |
| **Authentication** | Login, logout, session verification, bcrypt password hashing | **Working** *(Unverified runtime)* | `src/lib/auth.ts`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`. Bug: `login` does not reject `SUSPENDED` users before setting the cookie. |
| **Authentication** | Authenticated password change (admin profile) | **Working** *(Unverified runtime)* | `AdminProfileClient.tsx`, `POST /api/auth/reset-password` (`mode: "change"`). No UI for customers to change password in `AccountClient.tsx`. |
| **Authentication** | Forgot / Reset password flow (`request` & `confirm`) | **Broken** | `POST /api/auth/reset-password` (`request`) generates a token hash, stores it in DB, and only calls `console.info(...)` without sending or returning the raw token. Without SMTP/email integration, no user can ever complete `mode: "confirm"`. |
| **Authentication** | Role-Based Access Control (multi-staff roles like Pharmacist, Cashier) | **Missing** | Only two roles exist: `CUSTOMER` and `ADMIN` (`CHECK (role IN ('CUSTOMER', 'ADMIN'))`). |
| **Authentication** | Customer email verification / OTP login / refresh tokens | **Missing** | None implemented. |
| **Reports** | Financial KPIs (gross/net collections, discounts, refunds, GST, AOV, cost-tracked gross profit), product/category revenue tables | **Working** *(Unverified runtime)* | `AnalyticsReportsClient.tsx`, `src/lib/db/analytics.ts`, `GET /api/admin/analytics`. Strictly filters realized collections by `PAID` non-cancelled orders. |
| **Reports** | CSV report downloads (`sales`, `orders`, `products`, `inventory`) | **Working** *(Unverified runtime)* | `GET /api/admin/analytics?format=csv&report=...`. Minor bug: `orders` export ignores selected date range; lacks CSV formula-injection escaping. |
| **Reports** | Excel (`.xls`) report export | **Partially Working / Misleading** | `GET /api/admin/analytics?format=xls` outputs **plain CSV text** with `Content-Type: application/vnd.ms-excel` and `.xls` extension — not a real `.xls`/`.xlsx` workbook. |
| **CMS & Settings** | Store settings, branding, delivery rules, payment toggles, homepage sections & banner editor | **Working** *(Unverified runtime)* | `SettingsAdminClient.tsx`, `HomepageAdminClient.tsx`, `/api/settings`, `/api/banners`, `/api/banners/[id]`. |
| **Contact & Policy** | Contact enquiry form + admin enquiries tab; About, Privacy, Return Policy, Terms pages | **Working** *(Unverified runtime)* | `ContactFormClient.tsx`, `POST/GET /api/contact`, static policy pages. Enquiries cannot be marked resolved/archived. |
| **Storefront UX** | Search, Quick Finder bar, category/brand/price filters, sorting, Cart Drawer, Wishlist | **Working** *(Unverified runtime)* | `SiteHeader.tsx`, `QuickFinderBar.tsx`, `ShopCatalogClient.tsx`, `CartDrawer.tsx`, `wishlist/page.tsx`. Cart & wishlist are device-local (`localStorage`), not synced to DB for logged-in users. |
| **Audit Logging** | Admin action audit trail displayed in `/admin/profile` | **Working** *(Unverified runtime)* | `logAudit()` writes to `audit_logs`; read in `src/app/admin/profile/page.tsx` and unused `GET /api/admin/audit`. Note: banner create/update/delete, notification read, and contact message reads are not audit-logged. |

---

## 5. Database Audit

### 5.1 Dual-Adapter Design
`src/lib/db/client.ts` switches between:
- **PostgreSQL (`pg.Pool`)** when `DATABASE_URL` starts with `postgres://` or `postgresql://`. Runs `db/schema.postgresql.sql` verbatim on initialization.
- **SQLite (`node:sqlite` `DatabaseSync`)** otherwise, creating `./data/kamal.db` with `PRAGMA foreign_keys = ON;`, inline `SQLITE_SCHEMA`, and idempotent column additions via `SQLITE_MIGRATIONS`.
- Parameter translation converts PostgreSQL `$1, $2...` placeholders to SQLite `?` and booleans to `1`/`0`.

### 5.2 Current SQLite Snapshot (`data/kamal.db`, inspected read-only)
18 tables exist; current seeded state:
- `users`: `1` (`admin@kamalmedical.local`, role `ADMIN`, status `ACTIVE`)
- `store_settings`: `1`
- `suppliers`: `1`
- `categories`: `8`
- `banners`: `5`
- `products`: `20`
- `product_batches`: `20`
- `orders`, `order_items`, `order_status_history`, `payments`, `refunds`, `prescriptions`, `prescription_history`, `inventory_transactions`, `contact_messages`, `notifications`, `audit_logs`: `0` rows each.

### 5.3 Tables, Keys & Relationships (18 Tables)

| Table | Primary Key | Unique Constraints | Foreign Keys | Purpose |
| --- | --- | --- | --- | --- |
| `users` | `id` | `email` | — | Customers & admins, profile address, reset token hash |
| `categories` | `id` | `slug` | — | Product categories & display metadata |
| `suppliers` | `id` | — | — | Wholesale pharma distributors |
| `products` | `id` | `sku`, `slug` | `category_id` → `categories(id)` | Catalog items, pricing, GST, flags, cached sellable `stock` |
| `product_batches` | `id` | — | `product_id` → `products(id)` (`ON DELETE CASCADE`); `supplier_id` → `suppliers(id)` (`SET NULL`) | Batch-level expiry, cost price, received/available qty |
| `inventory_transactions` | `id` | — | `product_id` → `products(id)` (`CASCADE`); `batch_id` → `product_batches(id)` (`SET NULL`); `admin_user_id` → `users(id)` (`SET NULL`) | Stock movement ledger |
| `banners` | `id` | — | — | Homepage promo banners |
| `orders` | `id` | `order_number` | `user_id` → `users(id)` (`SET NULL`) | Order header, totals, statuses, shipping address snapshot |
| `order_items` | `id` | — | `order_id` → `orders(id)` (`CASCADE`); `product_id` → `products(id)` (`RESTRICT` in PG) | Line items, GST, cost snapshot, JSON `batch_allocations` |
| `order_status_history` | `id` | — | `order_id` → `orders(id)` (`CASCADE`); `changed_by_user_id` → `users(id)` (`SET NULL`) | Order status audit trail |
| `payments` | `id` | — | `order_id` → `orders(id)` (`CASCADE`) | Payment records per order |
| `refunds` | `id` | — | `order_id` → `orders(id)` (`CASCADE`); `payment_id` → `payments(id)` (`SET NULL`); `processed_by_user_id` → `users(id)` (`SET NULL`) | Refund records |
| `prescriptions` | `id` | — | `order_id` → `orders(id)` (`SET NULL`); `user_id` → `users(id)` (`SET NULL`); `reviewed_by_user_id` → `users(id)` (`SET NULL`) | Uploaded prescription metadata & review status |
| `prescription_history` | `id` | — | `prescription_id` → `prescriptions(id)` (`CASCADE`); `reviewed_by_user_id` → `users(id)` (`SET NULL`) | Rx review status history |
| `store_settings` | `id` | — | — | Single-row store config (`id='default'`), JSON `social_links` & `homepage_sections` |
| `contact_messages` | `id` | — | — | Contact form submissions |
| `notifications` | `id` | — | — | Admin alerts |
| `audit_logs` | `id` | — | `admin_user_id` → `users(id)` (`SET NULL`) | Admin action log |

### 5.4 Index & Schema Discrepancies
- **PostgreSQL (`db/schema.postgresql.sql`)** defines **10 secondary indexes**: `idx_products_category`, `idx_products_active`, `idx_products_brand`, `idx_batches_product_expiry`, `idx_inv_tx_product`, `idx_orders_user`, `idx_orders_created`, `idx_orders_status`, `idx_payments_order`, `idx_notifications_unread`, `idx_audit_logs_created` *(actually **11** secondary indexes)*.
- **SQLite (`src/lib/db/client.ts`)** creates **zero secondary indexes** — only SQLite autoindexes for `PRIMARY KEY` and `UNIQUE` constraints (verified against `sqlite_master`).
- **Missing PG/SQLite parity constraints:** SQLite omits `CHECK (role IN ('CUSTOMER', 'ADMIN'))`, `CHECK (status IN ('ACTIVE', 'SUSPENDED'))`, and explicit `ON DELETE RESTRICT`/`SET NULL` clauses on several FKs (`products.category_id`, `orders.user_id`, `order_items.product_id`, `prescriptions.order_id`, `prescriptions.user_id`).
- **Type differences:** PostgreSQL uses `NUMERIC(10,2)`, `BOOLEAN`, `DATE`, `TIMESTAMPTZ`; SQLite stores `REAL`, `INTEGER`, and ISO `TEXT`.
- **JSON-in-TEXT columns:** `products.gallery_urls`, `order_items.batch_allocations`, `store_settings.social_links`, and `store_settings.homepage_sections` are stored as serialized JSON strings rather than `JSONB` or normalized tables.
- **Query patterns:** Parameterized queries are used consistently (no SQL string interpolation of user input detected). However, `listAllOrders()` and `listPrescriptions()` perform **N+1 queries** per record (`repositories.ts:822-840, 853-870`), and `listCustomerSummaries()` and `getDashboardAnalytics()` load full tables into JS memory instead of using SQL aggregations.
- **PostgreSQL driver quirk risk (Unverified runtime):** In `POST /api/orders` (`route.ts:142`) and `pack-order`, `is_active` is checked with `!prod.is_active || prod.is_active === 0` (safe for both), while `repositories.ts` uses `toBool()`. However, `PATCH /api/categories/[id]` and `PATCH /api/banners/[id]` use `Boolean(existing.is_active)` which works for `0`/`1`/`true`/`false`.

---

## 6. API Overview (33 Route Handlers)

All handlers live under `src/app/api/**/route.ts`.

| Endpoint | Methods | Auth | Validation | Purpose | Notable Issues |
| --- | --- | --- | --- | --- | --- |
| `/api/health` | `GET` | Public | None | DB health & product count | Triggers `ensureSeeded()` |
| `/api/auth/register` | `POST` | Public | Zod | Create `CUSTOMER` account + session cookie | No rate limit |
| `/api/auth/login` | `POST` | Public | Zod | Email/password login + session cookie | **Does not block `SUSPENDED` users**; no rate limit |
| `/api/auth/logout` | `POST` | Public | None | Clears `kamal_session` cookie | — |
| `/api/auth/me` | `GET`, `PATCH` | Public (`GET` returns `null`) / User (`PATCH`) | Zod | Get/update current user profile | — |
| `/api/auth/reset-password` | `POST` | User (`change`) / Public (`request`, `confirm`) | Zod | Change or reset password | **`request` never delivers token (Broken)**; no rate limit |
| `/api/settings` | `GET`, `PATCH` | Public (`GET`) / Admin (`PATCH`) | Zod | Read/update store settings | No URL scheme validation (`mapEmbedUrl`, `logoUrl`, `socialLinks`) |
| `/api/contact` | `GET`, `POST` | Admin (`GET`) / Public (`POST`) | Zod | List/submit contact enquiries | No rate limit; no PATCH/DELETE |
| `/api/products` | `GET`, `POST` | Public (`GET`, inactive needs Admin) / Admin (`POST`) | Zod | List/create products | **Leaks `purchasePrice` publicly**; no `price <= mrp` or `expiryDate` format check; no `categoryId` existence check |
| `/api/products/[id]` | `GET`, `PATCH`, `DELETE` | Public (`GET`) / Admin (`PATCH`, `DELETE`) | Zod | Product detail/update/delete | **Public `GET` returns inactive products, `purchasePrice`, and full `batches` with supplier/cost!** `DELETE` cascades `inventory_transactions` |
| `/api/products/import` | `POST` | Admin | Manual checks | Bulk CSV import | Weak validation (no `expiry_date`, `gst`, `price <= mrp`, negative cost checks) |
| `/api/categories` | `GET`, `POST` | Public (`GET`) / Admin (`POST`) | Zod | List/create categories | Duplicate slug causes unhandled 500 |
| `/api/categories/[id]` | `PATCH`, `DELETE` | Admin | Zod | Update/delete category | No `ensureSeeded()` call |
| `/api/banners` | `GET`, `POST` | Public (`GET`) / Admin (`POST`) | Zod | List/create banners | No `ctaHref`/`imageUrl` scheme validation |
| `/api/banners/[id]` | `PATCH`, `DELETE` | Admin | Zod | Update/delete banner | No `ensureSeeded()` or audit log |
| `/api/orders` | `GET`, `POST` | User/Admin (`GET`) / Public (`POST`) | Zod | List/place orders (FEFO batch deduction) | **Rx ownership/reuse not checked**; **batch `UPDATE` doesn't verify `rowCount`** (PG race risk); no rate limit |
| `/api/orders/[id]` | `GET`, `PATCH` | Admin | Zod | Order detail & status/payment/refund update | **No state-transition guard**; **uncapped `refundAmount`**; cancelling `PAID` order doesn't auto-refund |
| `/api/prescriptions` | `GET`, `POST` | Admin (`GET`) / Public (`POST`) | Manual MIME/size checks | List/upload Rx files to `./storage/prescriptions/` | **Unauthenticated upload**; no magic-byte check; unvalidated `orderId` |
| `/api/prescriptions/[id]` | `PATCH` | Admin | Zod | Review Rx / link order | Doesn't verify `orderId` exists before FK error |
| `/api/prescriptions/[id]/file` | `GET` | Admin or Owner (`user_id`) | Path basename | Serve private Rx file | Anonymous uploads (`user_id = NULL`) only viewable by Admin; uses client `mime_type` |
| `/api/admin/prescriptions/[id]/pack-order` | `POST` | Admin | Zod | Create `PROCESSING` order from Rx | Batch `UPDATE` doesn't check `rowCount`; skips `minOrderValue` |
| `/api/admin/inventory` | `GET`, `POST` | Admin | Zod | Fetch inventory; `add_batch`, `adjust_batch`, `add_supplier` | No `productId`/`supplierId` existence check; no supplier edit/delete |
| `/api/admin/analytics` | `GET` | Admin | Manual query params | Dashboard JSON & CSV/`xls` export | **`format=xls` emits CSV text**; no CSV formula escaping; `orders` export ignores date filter |
| `/api/admin/customers` | `GET` | Admin | None | List customer summaries | — |
| `/api/admin/customers/[id]` | `GET`, `PATCH` | Admin | Zod | Customer detail & suspend/reactivate | Loads all customers & orders to find 1 |
| `/api/admin/notifications` | `GET`, `PATCH` | Admin | None | Fetch/generate alerts & mark read | **`GET` mutates DB**; no Zod on `PATCH` |
| `/api/admin/overview` | `GET` | Admin | None | Combined dashboard payload | **Unused** by any frontend component |
| `/api/admin/audit` | `GET` | Admin | None | Last 150 audit logs | **Unused** by any frontend component |
| `/api/admin/upload` | `POST` | Admin | MIME + 5 MB | Save image to `public/uploads/<folder>/` | **Allows `image/svg+xml` (stored XSS)**; trusts client `file.type` only |
| `/api/admin/drugsetu/search` | `GET` | Admin | Length >= 2 | Proxy DrugSetu search | — |
| `/api/admin/drugsetu/product/[productId]` | `GET` | Admin | None | Proxy DrugSetu detail | — |
| `/api/medicines/lookup` | `GET` | **Public** | Length >= 2 | Public proxy to DrugSetu search | **No auth or rate limit (API quota abuse)** |
| `/api/medicines/lookup/[productId]` | `GET` | **Public** | None | Public proxy to DrugSetu detail | **No auth or rate limit (API quota abuse)** |

**Error Handling Observation:** Several handlers (`POST /api/products`, `POST /api/categories`, `POST /api/orders`, `POST /api/admin/inventory`, `POST /api/prescriptions`, `PATCH /api/prescriptions/[id]`) lack structured error mapping for malformed JSON (`await req.json()` outside `try/catch` in multiple routes) or database constraint errors, resulting in generic `500` responses.

---

## 7. Security Assessment

### 7.1 What Is Implemented Correctly
- **Password hashing:** `bcryptjs` with cost factor `10` (`src/lib/auth.ts:25-34`).
- **Session cookies:** Custom HMAC-SHA256 signed payload stored in `kamal_session` with `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, `path: "/"`, 7-day TTL (`src/lib/auth.ts:36-95`), and constant-time signature verification via `crypto.timingSafeEqual` (`src/lib/auth.ts:55-59`).
- **SQL injection resistance:** Parameterized queries (`$1` / `?`) used throughout repositories and API routes.
- **No `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, or `new Function()`** found anywhere in `src/`.
- **Private prescription storage:** Uploaded Rx files are stored outside `public/` under `storage/prescriptions/` and served only after auth/ownership check via `path.basename()` sanitization (`src/app/api/prescriptions/[id]/file/route.ts:36-62`), with `Cache-Control: private, no-store`.
- **Server-side pricing:** `POST /api/orders` ignores client prices and reads `mrp`, `price`, and `gst_percent` from the DB.
- **Environment hygiene:** `.gitignore` excludes `.env`, `.env*.local`, `/data/`, `/storage/`, and `/public/uploads/`.

### 7.2 Vulnerabilities & Weaknesses

1. **[HIGH] Unauthenticated PII Disclosure on Order Confirmation (`src/app/order-confirmation/[orderNumber]/page.tsx:9-74`, `src/lib/db/repositories.ts:977-981`)**  
   No auth check protects `/order-confirmation/[orderNumber]`. It displays customer full name, phone, email, full street address, ordered medicines (including Rx items), and prescription status. `createOrderNumber()` generates `KMS-YYYYMMDD-XXXX` using only **2 random bytes** (65,536 combinations/day), making enumeration feasible.

2. **[HIGH] Prescription Hijacking & Missing Reuse/Status Validation (`src/app/api/orders/route.ts:301-309, 424-429`)**  
   `POST /api/orders` verifies only that `prescriptionId` exists in `prescriptions`. It does **not** verify that the prescription belongs to the current user, is unlinked (`order_id IS NULL`), or has not been `REJECTED`. An attacker can link another customer's or a rejected/previously used prescription to their own order.

3. **[HIGH] Stored XSS Risk via SVG Upload (`src/app/api/admin/upload/route.ts:7-12, 38-50`)**  
   Admin media upload allows `image/svg+xml` solely based on the client-supplied `file.type` header (no magic-byte verification or SVG sanitization) and saves it under `public/uploads/`, where browsers execute embedded `<script>` tags on the same origin.

4. **[HIGH] Hardcoded Session Secret Fallback & Default Admin Credentials (`src/lib/auth.ts:10-15`, `src/lib/db/seed.ts:17-26`, `.env.example:8-12`)**  
   If `AUTH_SECRET` is omitted in production, the app silently falls back to the public string `"kamal-medical-dev-secret-change-in-production"`, allowing anyone to forge `ADMIN` session cookies. Similarly, `seed.ts` falls back to `admin@kamalmedical.local` / `ChangeMe@Kamal2026` if env vars are unset (and that exact seeded user currently exists in `data/kamal.db`).

5. **[HIGH] Public Exposure of Internal Cost Prices & Batch/Supplier Data (`src/lib/db/repositories.ts:85-88, 608-624`, `src/app/api/products/route.ts`, `src/app/api/products/[id]/route.ts`)**  
   `GET /api/products` returns `purchasePrice` for every product publicly. `GET /api/products/[id]` does not filter out inactive products and calls `getProductById()`, returning `purchasePrice` plus the entire `batches` array (including `supplierName`, batch `purchasePrice`, `expiryDate`, `quantityReceived`, and internal `notes`).

6. **[HIGH] Non-Atomic Batch Deduction Race Condition on PostgreSQL (`src/app/api/orders/route.ts:184-187`, `src/app/api/admin/prescriptions/[id]/pack-order/route.ts:154-157`)**  
   `UPDATE product_batches SET quantity_available = $1 WHERE id = $2 AND quantity_available >= $3` does not check `rowCount` (and `DbQueryRunner.execute()` returns `Promise<void>`), nor does it use `SELECT ... FOR UPDATE`. Under concurrent PostgreSQL `READ COMMITTED` transactions, two requests can oversell the same batch. *(SQLite uses `BEGIN IMMEDIATE`, which serializes writes.)*

7. **[MEDIUM] `SUSPENDED` User Login Still Issues Session Cookie (`src/app/api/auth/login/route.ts:26-65`)**  
   `login` omits `status` from its query and check, returning HTTP `200` and setting a valid `kamal_session` cookie even for suspended users (`getCurrentUser()` later rejects them, causing confusing UX).

8. **[MEDIUM] Unauthenticated Prescription Upload & Unvalidated `orderId` (`src/app/api/prescriptions/route.ts:28-128`)**  
   Anyone can upload 8 MB files to local disk with no authentication or rate limit. File type validation trusts only `file.type` (no magic bytes). If `orderId` is passed, ownership and existence are not verified.

9. **[MEDIUM] Unauthenticated Proxy to DrugSetu API (`src/app/api/medicines/lookup/route.ts`, `[productId]/route.ts`)**  
   Public visitors can trigger unlimited outbound requests to the store's paid DrugSetu API using the server's `DRUGSETU_PRIVATE_KEY`.

10. **[MEDIUM] No Rate Limiting, No Security Headers, No Explicit CSRF Defense**  
    - No rate limiting on `/api/auth/login`, `/api/auth/register`, `/api/auth/reset-password`, `/api/contact`, `/api/orders`, `/api/prescriptions`, or `/api/medicines/lookup`.
    - `next.config.ts` sets no security headers (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`).
    - Relying solely on `sameSite: "lax"` cookies without explicit Origin/CSRF checks for state-changing endpoints.

11. **[MEDIUM] Unvalidated URL Fields & CSV Formula Injection**  
    - `settings.mapEmbedUrl`, `logoUrl`, `ownerImageUrl`, `storeImageUrl`, `socialLinks`, `banner.ctaHref`, and product `imageUrl` do not restrict schemes to `https://` or relative `/` paths.
    - `src/app/api/admin/analytics/route.ts:9-19` does not neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) in exported CSV cells.

12. **[MEDIUM] No Token Revocation / Stateless Sessions (`src/lib/auth.ts`)**  
    Logout only deletes the client cookie; a copied token remains valid until expiration (`7d`). Password change does not invalidate existing sessions.

13. **[MEDIUM] Admin Server Components Execute DB Queries Before Redirect**  
    10 of 12 protected admin pages call `Promise.all([requireAdminOrRedirect(), ...dbQueries])` (only `dashboard/page.tsx` and `settings/page.tsx` await the guard first).

---

## 8. Bugs, Technical Weaknesses & Code Quality

### 8.1 Confirmed Bugs & Functional Weaknesses
- **Broken password reset (`src/app/api/auth/reset-password/route.ts:65-92`):** Raw reset token is discarded after hashing; only a generic `console.info` notice is logged.
- **Fake Excel export (`src/app/api/admin/analytics/route.ts:36-41`):** `format=xls` serves CSV text with `application/vnd.ms-excel`. Also `report=orders` ignores the `range`/`startDate`/`endDate` query params.
- **Order lifecycle gaps (`src/app/api/orders/[id]/route.ts:118-244`):**
  - No transition matrix: `DELIVERED` → `CANCELLED` restores stock; `CANCELLED` → `CONFIRMED` does not re-deduct stock.
  - `refundAmount` is not capped at `existing.totalAmount` (nor checked against prior refunds).
  - Cancelling an order with `paymentStatus === "PAID"` does not record a refund or mark payment refunded unless status/payment is also explicitly set to `REFUNDED`.
  - Refunding an order (`orderStatus = "REFUNDED"`) does not restore stock.
- **Missing seeded category SVGs & unused `image_url` (`src/lib/db/seed.ts:254`, `src/app/page.tsx:148-150`):** `seed.ts` writes `/images/categories/<slug>.svg`, none of which exist in `public/images/categories/` (only `README.txt`). The homepage ignores `cat.imageUrl` and renders Lucide icons instead.
- **`GET /api/admin/notifications` has write side effects** (inserts low-stock/expiry alerts into DB during a `GET` request).
- **Product deletion wipes ledger history (`src/app/api/products/[id]/route.ts:168-179`):** Only checks `order_items`; if unused in orders, hard-deletes the product, cascading `product_batches` and `inventory_transactions`.
- **Weak CSV import validation (`src/app/api/products/import/route.ts`):** Silently skips invalid/duplicate rows with no error report; lacks bounds/format validation on `price`, `mrp`, `gst_percent`, `purchase_price`, and `expiry_date`.
- **Missing `req.json()` error handling** in several route handlers (`auth/me`, `auth/reset-password`, `settings`, `products/[id]`, `products/import`, `orders/[id]`, `prescriptions/[id]`, `categories`, `categories/[id]`, `banners`, `banners/[id]`, `admin/inventory`, `admin/customers/[id]`, `admin/notifications`, `admin/prescriptions/[id]/pack-order`).
- **Missing SQLite secondary indexes** (`src/lib/db/client.ts` defines none, unlike `db/schema.postgresql.sql` which defines 11).
- **N+1 queries & in-memory aggregations:** `listAllOrders()` triggers 5 queries per order (`repositories.ts:735-752, 837-839`); `listPrescriptions()` triggers 1 query per Rx; `getDashboardAnalytics()` and `listCustomerSummaries()` load entire tables into RAM.
- **Single-record fetch loads full lists:** `GET /api/admin/customers/[id]` and `src/app/admin/customers/[id]/page.tsx` call `listCustomerSummaries()` (which calls `listCustomers()` + `listAllOrders()`) and `.find()` a single ID.

### 8.2 Architecture, Reusability & Maintainability
- **Oversized monolithic components & modules:** `seed.ts` (1,044 lines), `repositories.ts` (982 lines), `ProductsAdminClient.tsx` (978 lines), `InventoryAdminClient.tsx` (717 lines), and `ShopCatalogClient.tsx` (705 lines) combine UI state, modals, forms, filtering, and API calls in single files.
- **Duplicated logic:**
  - `slugify()` duplicated in `src/app/api/products/route.ts`, `src/app/api/products/import/route.ts`, and `src/app/api/categories/route.ts`.
  - FEFO batch allocation + cost calculation + order insertion logic is substantially duplicated between `src/app/api/orders/route.ts` and `src/app/api/admin/prescriptions/[id]/pack-order/route.ts`.
  - Date-window/expiry threshold math (`in30`, `in60`, `todayStr`) duplicated across `analytics.ts`, `admin/dashboard/page.tsx`, `admin/inventory/page.tsx`, `InventoryAdminClient.tsx`, and `api/admin/notifications/route.ts`.
- **Unused code / dead endpoints:** `/api/admin/overview` and `/api/admin/audit` are never called from the frontend. `src/app/admin/dashboard/page.tsx:33,46` has `const todayStr = todayISODate(); void todayStr;`.
- **Inconsistent `boolean` / `ensureSeeded()` handling:** `PATCH /api/categories/[id]` and `PATCH /api/banners/[id]` omit `ensureSeeded()`.
- **Image handling:** `next.config.ts` disables image optimization (`unoptimized: true`), and raw `<img>` tags are used across storefront/admin instead of `next/image`.
- **Minor hardcoded contact/brand values:** `src/lib/db/seed.ts` seeds real-looking personal phone/email/address values (`+91 99294 98821`, `princevaya02@gmail.com`, Bhinder address) directly in source code.

---

## 9. Testing, Build & Deployment Readiness

| Area | Current State | Verification Evidence |
| --- | --- | --- |
| **TypeScript Typecheck** | **Passing** | `npm run typecheck` (`tsc --noEmit`) exited `0`. |
| **Linting (`eslint`)** | **Broken / Missing** | `package.json` defines `"lint": "next lint"`, but `eslint` is **not** in `dependencies`/`devDependencies` and **not** installed in `node_modules`. |
| **Unit / Integration / E2E Tests** | **Missing** | Zero `*.test.*` or `*.spec.*` files; no test runner configured. |
| **Production Build** | **Unverified** | `next build` not run (to avoid mutating `.next/`). |
| **Database Migrations** | **Ad-hoc** | SQLite relies on inline `ALTER TABLE` array in `client.ts`; PostgreSQL runs `CREATE TABLE IF NOT EXISTS` DDL only (no versioned migration tool for future schema changes). |
| **Containerization / CI / CD** | **Missing** | No `Dockerfile`, `docker-compose.yml`, `vercel.json`, `render.yaml`, or `.github/workflows/`. |
| **Environment Config** | **Template Only** | Only `.env.example` exists; no `.env` or `.env.local` present. |
| **Serverless / Multi-instance Readiness** | **Limited** | Local disk storage (`./data/kamal.db`, `./storage/prescriptions/`, `./public/uploads/`) and in-process `cachedAdapter` / `seedPromise` are incompatible with stateless serverless platforms or multi-node horizontal scaling without external DB + object storage. |
| **Observability / Logging** | **Minimal** | `console.error`/`console.info` only; no structured logger, error tracking, or request IDs. |

---

## 10. MERN Stack Compatibility & Migration Feasibility

### 10.1 Current Stack vs. MERN Requirements

| MERN Layer | Required | Currently Used | Compatibility |
| --- | --- | --- | --- |
| **M — MongoDB** | MongoDB (+ Mongoose/native driver) | SQLite (`node:sqlite`) & PostgreSQL (`pg`) — 18 normalized relational tables with FKs, `CHECK` constraints, SQL joins, and transactions | **Incompatible (Full Rewrite)** |
| **E — Express.js** | Express REST API server | Next.js 15 App Router Route Handlers (`src/app/api/**/route.ts`) + Server Components calling repositories directly | **Incompatible (Full Extraction)** |
| **R — React** | React SPA (e.g., Vite + React Router) | React 19 (`19.3.1`) inside Next.js App Router (mix of Server Components & `"use client"` components) | **Partially Compatible (Moderate Refactor)** |
| **N — Node.js** | Node.js runtime | Node.js `v24.13.0` | **Compatible** |

### 10.2 What Can Be Reused As-Is (or With Minor Changes)
- **Domain types & utilities:** `src/lib/types.ts`, `src/lib/format.ts`, `src/lib/drugsetu.ts` (framework-agnostic TypeScript).
- **Validation schemas:** `zod` schemas inside API routes can be moved directly into Express validation middleware.
- **Auth primitives:** `bcryptjs` password hashing and HMAC/JWT token logic (`src/lib/auth.ts`, replacing `next/headers` `cookies()` with `req`/`res` cookie handling).
- **Design system & assets:** `src/app/globals.css` Tailwind v4 theme tokens, `public/images/*` SVGs, and `lucide-react` icons.
- **Client UI components:** Most `"use client"` components (`src/components/**`) can be reused once `next/link`, `next/navigation` (`useRouter`, `usePathname`), and `fetch("/api/...")` base URLs are adapted to `react-router-dom` + Vite env vars.

### 10.3 What Must Change to Become True MERN
1. **Split into `server/` (Express + Node.js) and `client/` (React + Vite):**
   - Convert all **33 Next.js Route Handlers** into Express routers/controllers, replacing `NextRequest`/`NextResponse`, `context.params`, `cookies()`, and `formData()` (e.g., with `cookie-parser`, `cors`, `multer` for uploads, and centralized error middleware).
   - Add API endpoints for data currently loaded directly inside the **30 Server Component pages** (e.g., product detail by slug, order confirmation with auth, admin initial page data hydration).
   - Replace `src/lib/admin-guard.ts` and `next/navigation` redirects with React Router protected routes and Express `requireAuth`/`requireAdmin` middleware.
   - Replace all 14 storefront + 16 admin App Router pages (`page.tsx`) with client-side React components and data-fetching hooks.
2. **Replace SQLite/PostgreSQL with MongoDB (Mongoose / MongoDB Driver):**
   - Redesign **18 relational tables** into MongoDB collections (deciding embed vs. reference for `order_items`, `order_status_history`, `payments`, `refunds`, `prescription_history`, `product_batches`, and `store_settings`).
   - Implement MongoDB replica-set **multi-document transactions** (or atomic `$inc` with conditional filters `{ quantityAvailable: { $gte: qty } }`) to preserve FEFO batch deduction and cancellation stock restore safely.
   - Replace SQL `JOIN`s, `LOWER(...) LIKE`, `COALESCE(SUM(...))`, and `COUNT(*)` with MongoDB aggregation pipelines or populated queries + proper indexes (`sku`, `slug`, `email`, `orderNumber`, `{ productId, expiryDate }`, `{ userId, createdAt }`).
   - Rewrite `src/lib/db/repositories.ts`, `src/lib/db/analytics.ts`, `src/lib/db/seed.ts`, and `src/lib/db/client.ts` completely.
3. **Configuration & File Handling:**
   - Replace `next.config.ts` and `next` scripts with `vite.config.ts` (dev proxy to Express) and Express build/start scripts.
   - Keep `multer` uploads outside public static directories for prescriptions and sanitize/restrict image uploads (drop SVG).

### 10.4 Migration Feasibility Verdict
- **Feasibility:** **Moderate-to-High effort, technically straightforward** because business logic is clean, well-typed, and self-contained (`20.2k` LOC, zero exotic Next.js-only features like ISR/Edge runtime/Server Actions).
- **Primary Effort Drivers:** Database layer rewrite (SQL → MongoDB schemas, transactions, FEFO allocation, analytics aggregations) and converting Server Components + Route Handlers into decoupled Express API + React Router SPA.
- **Estimated Scope:** Effectively a **backend rewrite + routing/data-fetching refactor** while preserving ~60–70% of the UI JSX, Tailwind styling, Zod schemas, and domain types.

---

## 11. Prioritized Findings Register

| ID | Severity | Area | Finding | File Path(s) & Evidence |
| --- | --- | --- | --- | --- |
| F-01 | **High** | Security | Unauthenticated PII exposure via low-entropy `orderNumber` (`KMS-YYYYMMDD-XXXX`, 2 random bytes) | `src/app/order-confirmation/[orderNumber]/page.tsx:9-74`, `src/lib/db/repositories.ts:977-981` |
| F-02 | **High** | Security | Missing ownership, reuse, and rejection check for `prescriptionId` in checkout | `src/app/api/orders/route.ts:301-309, 424-429` |
| F-03 | **High** | Security | Stored XSS risk: admin upload accepts `image/svg+xml` into `public/uploads/` based only on client MIME type | `src/app/api/admin/upload/route.ts:7-12, 38-50` |
| F-04 | **High** | Security | Hardcoded fallback `AUTH_SECRET` and default admin bootstrap password | `src/lib/auth.ts:10-15`, `src/lib/db/seed.ts:17-26` |
| F-05 | **High** | Security | Public product APIs expose `purchasePrice`, inactive products, and internal `batches`/supplier/cost data | `src/lib/db/repositories.ts:85-88, 608-624`, `src/app/api/products/route.ts`, `src/app/api/products/[id]/route.ts:36-46` |
| F-06 | **High** | Integrity | Batch stock deduction `UPDATE ... WHERE quantity_available >= $3` ignores affected row count (PostgreSQL race risk) | `src/app/api/orders/route.ts:184-187`, `src/app/api/admin/prescriptions/[id]/pack-order/route.ts:154-157`, `src/lib/db/client.ts:11` |
| F-07 | **Medium** | Feature | Password reset (`request`/`confirm`) is broken — token is never emailed or returned | `src/app/api/auth/reset-password/route.ts:65-92` |
| F-08 | **Medium** | Feature | `ONLINE_GATEWAY` payment option has no payment SDK, checkout flow, or webhook verification | `src/components/checkout/CheckoutClient.tsx:438-453`, `src/app/api/orders/route.ts:88-96, 351-352, 410-422` |
| F-09 | **Medium** | Security | Login issues valid session cookie to `SUSPENDED` accounts | `src/app/api/auth/login/route.ts:26-65` |
| F-10 | **Medium** | Security | Unauthenticated prescription uploads (8 MB, client MIME only) & unvalidated `orderId` | `src/app/api/prescriptions/route.ts:28-128` |
| F-11 | **Medium** | Security | Public DrugSetu lookup proxy has no authentication or rate limit | `src/app/api/medicines/lookup/route.ts`, `src/app/api/medicines/lookup/[productId]/route.ts` |
| F-12 | **Medium** | Integrity | Missing order state-transition guards, uncapped `refundAmount`, no auto-refund on paid order cancel | `src/app/api/orders/[id]/route.ts:118-244` |
| F-13 | **Medium** | Feature / Sec | `format=xls` serves plain CSV; CSV cells lack formula-injection escaping; `orders` export ignores date filter | `src/app/api/admin/analytics/route.ts:9-19, 36-81` |
| F-14 | **Medium** | Security | No rate limiting, no security headers in `next.config.ts`, no CSRF Origin checks, no session revocation | `next.config.ts`, `src/lib/auth.ts`, `src/app/api/**` |
| F-15 | **Medium** | Security | Unvalidated URL schemes (`mapEmbedUrl`, `logoUrl`, `ctaHref`, `imageUrl`, `socialLinks`) | `src/app/contact/page.tsx:96-100`, `src/app/api/settings/route.ts`, `src/app/api/banners/route.ts` |
| F-16 | **Medium** | Database | SQLite schema creates zero secondary indexes (PG schema defines 11) | `src/lib/db/client.ts:18-319`, `data/kamal.db` (`sqlite_master`), `db/schema.postgresql.sql` |
| F-17 | **Medium** | Tooling | `eslint` not installed despite `"lint": "next lint"` script; admin pages run DB queries inside `Promise.all` alongside `requireAdminOrRedirect()` | `package.json:9`, `src/app/admin/*/page.tsx` (10 pages) |
| F-18 | **Low** | Performance | N+1 queries in `listAllOrders()` / `listPrescriptions()` and full-table JS scans in analytics/customer detail | `src/lib/db/repositories.ts:735-752, 822-840, 853-870, 895-918`, `src/lib/db/analytics.ts:154-170` |
| F-19 | **Low** | Integrity | `DELETE /api/products/[id]` cascades `product_batches` & `inventory_transactions` when product has no order items | `src/app/api/products/[id]/route.ts:168-179` |
| F-20 | **Low** | Feature / Bug | Category `image_url` paths point to missing SVGs in `public/images/categories/` and homepage ignores `cat.imageUrl` | `src/lib/db/seed.ts:254`, `src/app/page.tsx:148-150`, `public/images/categories/` |
| F-21 | **Low** | REST / Quality | `GET /api/admin/notifications` mutates database state; missing `req.json()` `try/catch` in multiple routes | `src/app/api/admin/notifications/route.ts:12-90`, multiple `route.ts` files |
| F-22 | **Low** | Maintainability | Large monolithic files (`seed.ts`, `repositories.ts`, `ProductsAdminClient.tsx`, etc.); duplicated `slugify`/FEFO logic; unused `/api/admin/overview` & `/api/admin/audit` | `src/lib/db/`, `src/components/admin/`, `src/app/api/admin/` |
| F-23 | **Low** | Validation | Weak CSV import validation (missing `expiry_date`, `gst`, `price <= mrp`, negative cost checks & row error reporting); `POST /api/products` missing `price <= mrp` / `expiryDate` format checks | `src/app/api/products/import/route.ts`, `src/app/api/products/route.ts` |
| F-24 | **Low** | Testing / Ops | Zero automated tests, no CI/CD, no containerization/deployment config, local-disk file & DB coupling | Repository root, `package.json` |
