# Kamal Medical Store – MERN Pharmacy & Inventory Platform

A full-stack **MERN (MongoDB, Express.js, React, Node.js, TypeScript)** pharmacy storefront, inventory batch/FEFO management system, and order management platform for **Kamal Medical**.

---

## Features

- **Authentication & RBAC:** HTTP-only JWT cookie authentication, bcryptjs password hashing, `CUSTOMER` / `ADMIN` roles, `ACTIVE` / `SUSPENDED` account enforcement, `tokenVersion` session invalidation on password change, and proxy-aware login rate limiting.
- **Product & Category Catalogue:** Categories with collision-safe unique slugs and product-dependency delete guards; medicine catalogue with unique SKUs, MRP vs. selling price enforcement, GST validation, server-side search/filter/sort/pagination, CSV bulk import, secure magic-byte image uploads (`JPEG`/`PNG`/`WEBP`), and strict public vs. admin DTO serialization (hiding `purchasePrice`).
- **Batch Inventory & FEFO Management:** `ProductBatch` tracking, immutable `InventoryTransaction` audit ledger (`STOCK_IN`, `STOCK_OUT`, `ADJUSTMENT`, `ORDER_DEDUCTION`, `ORDER_RESTORE`), `Asia/Kolkata` (IST) business-day expiry cutoffs, atomic stock adjustments with `409 Conflict` optimistic concurrency checks, and read-only `InventoryAlerts` (`OUT_OF_STOCK`, `LOW_STOCK`, `EXPIRED`, `EXPIRING_SOON`, `EXPIRING_MEDIUM`).
- **Order Management & Store Settings:** Persistent client-side cart with checkout revalidation, `COD` and `STORE_PICKUP` checkout, server-side pricing/GST/delivery fee calculation, `Idempotency-Key` deduplication, multi-batch FEFO deduction with compensation rollbacks, fenced lease-based batch restoration on cancellation, customer `My Orders` & `Order Detail` pages, admin order workflow transitions, and singleton `StoreSettings`.

---

## Tech Stack

- **Frontend (`client/`):** React 19, Vite, TypeScript, Tailwind CSS v4, React Router v7, Axios, Lucide Icons
- **Backend (`server/`):** Node.js, Express, TypeScript (ESM), MongoDB, Mongoose, Zod, bcryptjs, jsonwebtoken, Helmet, CORS, Multer
- **Testing:** Vitest, Supertest (isolated `kamal_medical_mern_test` MongoDB database)

---

## Architecture Overview & Folder Structure

```text
kamal_medical/
├── client/                  # React + Vite + TypeScript frontend
│   └── src/
│       ├── components/      # Auth guards, MainLayout, ProductCard, admin inventory/catalog UI
│       ├── context/         # AuthContext, CartContext
│       ├── hooks/           # useAuth, useCart
│       ├── lib/             # env, INR/IST date formatting
│       ├── pages/           # Shop, ProductDetail, Cart, Checkout, Orders, Admin pages
│       ├── services/        # Axios API client & domain service modules
│       └── types/           # TypeScript domain & DTO interfaces
├── server/                  # Express + Mongoose + TypeScript backend
│   ├── src/
│   │   ├── config/          # env validation, MongoDB connection
│   │   ├── middleware/      # errorHandler, notFound
│   │   ├── modules/
│   │   │   ├── auth/        # User model, JWT auth, RBAC middleware, rate limit
│   │   │   ├── categories/  # Category model, slug & dependency guards
│   │   │   ├── products/    # Product model, CSV import, public/admin DTOs
│   │   │   ├── uploads/     # Magic-byte validated image uploads
│   │   │   ├── inventory/   # Batches, transactions, alerts, FEFO deduction & fenced restoration
│   │   │   ├── orders/      # Order model, checkout, customer & admin workflows
│   │   │   └── settings/    # Singleton StoreSettings model & APIs
│   │   └── routes/          # Central /api router
│   └── tests/               # Vitest + Supertest integration suites
└── scripts/                 # MERN development runner (dev-mern.mjs)
```

---

## Environment Setup & Installation

### Prerequisites
- Node.js 20+
- MongoDB 7+ / 8+ running locally (default: `mongodb://127.0.0.1:27017/kamal_medical_mern`)

### Setup
1. Install dependencies across root, `server/`, and `client/`:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
2. Configure environment variables from `.env.example` files in `server/` and `client/` (ensure `JWT_SECRET` is at least 32 characters).

---

## Development & Test Commands

```bash
# Run both Express API (:5000) and Vite frontend (:5173)
npm run mern:dev

# Run backend Vitest + Supertest suite
npm --prefix server test

# Run TypeScript typechecks (server + client)
npm run mern:typecheck

# Build production bundles (server + client)
npm run mern:build
```

---

## API Overview

| Domain | Endpoints | Auth |
| --- | --- | --- |
| **Health** | `GET /api/health` | Public |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/change-password` | Public / Authenticated |
| **Categories** | `GET /api/categories`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` | Public read / Admin write |
| **Products** | `GET /api/products`, `GET /api/products/slug/:slug`, `GET /api/products/:id`, `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id`, `POST /api/products/import` | Public read / Admin write |
| **Uploads** | `POST /api/uploads/image` | Admin |
| **Inventory** | `GET /api/admin/inventory`, `GET /api/admin/inventory/alerts`, `GET /api/admin/inventory/batches`, `POST /api/admin/inventory/batches`, `PATCH /api/admin/inventory/batches/:id/adjust`, `GET /api/admin/inventory/transactions` | Admin |
| **Orders** | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | Authenticated Customer |
| **Admin Orders** | `GET /api/admin/orders`, `GET /api/admin/orders/:id`, `PATCH /api/admin/orders/:id/status` | Admin |
| **Store Settings** | `GET /api/settings`, `GET /api/admin/settings`, `PATCH /api/admin/settings` | Public read / Admin write |

---

## Customer & Admin Workflows

- **Customer Workflow:** Register/Login → Browse `/shop` & `/products/:slug` → Add items to Cart (`/cart`) → Proceed to `/checkout` (select `COD` or `STORE_PICKUP`, validated against `StoreSettings`) → Place order → Redirected to `/orders/:id?placed=1` → View `/orders`, inspect status history, or cancel while `PENDING` (restoring exact batch stock).
- **Admin Workflow:** Sign in as `ADMIN` → Manage categories (`/admin/categories`), medicines (`/admin/products`), batch stock-ins/adjustments/alerts (`/admin/inventory`), store settings (`/admin/settings`), and customer orders (`/admin/orders`, `/admin/orders/:id`) with enforced status transitions and FEFO batch allocation visibility.

---

## Code0 Development & Review Activities

1. **M3 Product Catalogue Architecture Analysis:**
   - *Task:* Plan migration of legacy SQLite/Next.js product and category logic to MERN.
   - *How Code0 Helped:* Performed read-only schema/repository mapping and highlighted SKU/slug immutability, selling price ≤ MRP, and keeping batch stock out of M3.
   - *Independent Review:* Verified Mongoose indexes, DTO field stripping (`purchasePrice`), and magic-byte image upload validation.
   - *Outcome:* Clean separation of `categories`, `products`, and `uploads` modules with passing tests.
2. **M5 Order Foundation & Legacy Verification:**
   - *Task:* Resolve legacy `src/` vs. MERN `server/` file ownership and design M5.1 models.
   - *How Code0 Helped:* Verified that `server/src/modules/orders/` did not exist yet, documented legacy security gaps (unauthenticated `orderNumber` PII page, Rx IDOR, missing state machine), and scoped M5.1 to minimal `Order` + `StoreSettings` schemas.
   - *Independent Review:* Confirmed strict Zod schemas reject client-supplied prices/totals and embedded `batchAllocations` preserve cancellation restore metadata.
   - *Outcome:* Implemented `OrderModel` and `StoreSettingsModel` with 7 passing foundation tests.
3. **M5.2 Restoration Idempotency Code Review:**
   - *Task:* Audit `deductFefoStockForOrder()` and `restoreOrderBatchStock()` for concurrency and crash safety.
   - *How Code0 Helped:* Identified a crash window in `restoreOrderBatchStock()` where batch `$inc` occurred before inserting the `ORDER_RESTORE` unique record, plus an unchecked `matchedCount` during rollback.
   - *Independent Review:* Designed an atomic `ProductBatchModel.findOneAndUpdate` combining `$inc` and an embedded `orderRestorations` marker (`IN_PROGRESS` / `COMPLETED`).
   - *Outcome:* Eliminated double-increment crash windows in M5.2.1.
4. **M5.2.1 Concurrency & Fencing Review:**
   - *Task:* Stress-test compensation vs. concurrent ledger repair in `restoreOrderBatchStock()`.
   - *How Code0 Helped:* Traced a race where Request B could repair an `ORDER_RESTORE` ledger entry while Request A rolled back its batch increment, leaving an orphaned ledger record.
   - *Independent Review:* Introduced `attemptId` + `leaseExpiresAt` ownership leases, fenced expired-lease takeover, post-loop fenced finalization, and `attemptId`-fenced compensation.
   - *Outcome:* Verified with real MongoDB concurrency and fencing tests in `server/tests/inventory-order.test.ts`.

---

## Known Limitations

- **Standalone MongoDB (No Replica-Set Multi-Document Transactions):** Multi-product order creation and multi-batch FEFO deduction/restoration use atomic single-document conditional updates paired with explicit application-level compensation rather than ACID multi-document sessions.
- **Deferred Features:** Online payment gateways, prescription upload/pharmacist approval workflows, supplier management, and email/WhatsApp notifications are intentionally deferred.
- **Client Product Dropdown Cap:** `AdminInventoryPage` loads up to 100 products for the filter/stock-in dropdown (`fetchAdminProducts({ limit: 100 })`).

---

## Screenshots

*(Add screenshots of the Storefront, Cart/Checkout, Customer Orders, Admin Inventory Alerts, and Admin Order Detail views here after manual browser capture.)*
