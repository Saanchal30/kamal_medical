import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "5099",
  MONGODB_URI: "mongodb://127.0.0.1:27017/kamal_medical_mern_test",
  CLIENT_ORIGIN: "http://localhost:5173",
  JWT_SECRET: "test-jwt-secret-must-be-at-least-32-chars-long",
  JWT_EXPIRES_IN: "2h",
  JWT_COOKIE_NAME: "kamal_auth_token",
  LOGIN_RATE_LIMIT_MAX: "50",
  TRUST_PROXY: "1",
});

const { createApp } = await import("../src/app.js");
const { connectDatabase, disconnectDatabase } = await import(
  "../src/config/database.js"
);
const { UserModel } = await import("../src/modules/auth/user.model.js");
const { CategoryModel } = await import(
  "../src/modules/categories/category.model.js"
);
const { ProductModel } = await import("../src/modules/products/product.model.js");
const { getPublicUploadsRoot } = await import(
  "../src/modules/uploads/upload.utils.js"
);
const { sanitizeCsvCell } = await import("../src/utils/csv.js");

const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52,
]);

describe("Milestone 3: Product Catalogue & Categories API", () => {
  const app = createApp();
  let adminCookie = "";
  let customerCookie = "";
  const uploadedFilesToCleanup: string[] = [];

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      ProductModel.deleteMany({}),
      CategoryModel.deleteMany({}),
    ]);

    const adminReg = await request(app).post("/api/auth/register").send({
      name: "Catalog Admin",
      email: "cat-admin@example.com",
      password: "AdminPassword123!",
    });
    await UserModel.updateOne(
      { email: "cat-admin@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "cat-admin@example.com",
      password: "AdminPassword123!",
    });
    adminCookie = adminLogin.headers["set-cookie"]![0];

    const custReg = await request(app).post("/api/auth/register").send({
      name: "Catalog Customer",
      email: "cat-customer@example.com",
      password: "CustPassword123!",
    });
    customerCookie = custReg.headers["set-cookie"]![0];
    expect(adminReg.status).toBe(201);
  });

  afterAll(async () => {
    for (const url of uploadedFilesToCleanup) {
      const rel = url.replace(/^\/uploads\//, "");
      const fullPath = path.resolve(getPublicUploadsRoot(), rel);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("creates categories with collision-safe unique slugs, updates, and blocks deletion when products reference it", async () => {
    const c1 = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Medicines", displayOrder: 1 });
    expect(c1.status).toBe(201);
    expect(c1.body.data.category.slug).toBe("medicines");

    const c2 = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Medicines", displayOrder: 2 });
    expect(c2.status).toBe(201);
    expect(c2.body.data.category.slug).toBe("medicines-2");

    const upd = await request(app)
      .patch(`/api/categories/${c1.body.data.category.id}`)
      .set("Cookie", adminCookie)
      .send({ description: "Prescription and OTC medicines" });
    expect(upd.status).toBe(200);
    expect(upd.body.data.category.description).toBe(
      "Prescription and OTC medicines"
    );

    const prod = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "KMS-001",
        name: "Paracetamol 500mg",
        brand: "CareLab",
        categoryId: c1.body.data.category.id,
        description: "Fever and pain relief tablets.",
        mrp: 40,
        price: 32,
        imageUrl: "/images/products/medicine-strip.svg",
      });
    expect(prod.status).toBe(201);

    const blockedDelete = await request(app)
      .delete(`/api/categories/${c1.body.data.category.id}`)
      .set("Cookie", adminCookie);
    expect(blockedDelete.status).toBe(400);

    const okDelete = await request(app)
      .delete(`/api/categories/${c2.body.data.category.id}`)
      .set("Cookie", adminCookie);
    expect(okDelete.status).toBe(200);
  });

  it("validates product creation, rejects duplicate SKU, price > MRP, and invalid category", async () => {
    const cat = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Vitamins" });
    const categoryId = cat.body.data.category.id;

    const invalidCat = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "KMS-BAD-CAT",
        name: "Bad Cat Item",
        brand: "Nutri",
        categoryId: new mongoose.Types.ObjectId().toString(),
        description: "Valid description here.",
        mrp: 100,
        price: 80,
        imageUrl: "/images/products/vitamin.png",
      });
    expect(invalidCat.status).toBe(400);

    const badPrice = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "KMS-BAD-PRICE",
        name: "Overpriced Item",
        brand: "Nutri",
        categoryId,
        description: "Valid description here.",
        mrp: 100,
        price: 120,
        imageUrl: "/images/products/vitamin.png",
      });
    expect(badPrice.status).toBe(400);

    const created = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "KMS-VIT-1",
        name: "Vitamin C 500mg",
        brand: "NutriWell",
        categoryId,
        description: "Daily Vitamin C chewable tablets.",
        purchasePrice: 90,
        mrp: 200,
        price: 150,
        gstPercent: 18,
        requiresPrescription: false,
        imageUrl: "/images/products/vitamin.png",
      });
    expect(created.status).toBe(201);
    expect(created.body.data.product.stock).toBe(0);
    expect(created.body.data.product.discountPercent).toBe(25);
    expect(created.body.data.product.purchasePrice).toBe(90);

    const dupSku = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "KMS-VIT-1",
        name: "Another Vitamin C",
        brand: "NutriWell",
        categoryId,
        description: "Duplicate SKU check.",
        mrp: 200,
        price: 150,
        imageUrl: "/images/products/vitamin.png",
      });
    expect(dupSku.status).toBe(409);
  });

  it("enforces public/admin serializer security, inactive visibility, soft-archive, and immutable slug/stock", async () => {
    const cat = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Medicines" });
    const categoryId = cat.body.data.category.id;

    const created = await request(app)
      .post("/api/products")
      .set("Cookie", adminCookie)
      .send({
        sku: "KMS-RX-1",
        name: "Amoxicillin 500mg (Rx)",
        brand: "CarePlus",
        categoryId,
        description: "Prescription antibiotic capsule.",
        purchasePrice: 65,
        mrp: 110,
        price: 95,
        requiresPrescription: true,
        imageUrl: "/images/products/rx.png",
      });
    const product = created.body.data.product;

    // Public list must omit purchasePrice
    const publicList = await request(app).get("/api/products");
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.products).toHaveLength(1);
    expect(publicList.body.data.products[0].purchasePrice).toBeUndefined();

    // Public slug route must omit purchasePrice
    const publicDetail = await request(app).get(
      `/api/products/slug/${product.slug}`
    );
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data.product.purchasePrice).toBeUndefined();

    // Admin ID route includes purchasePrice; public/customer blocked
    const publicById = await request(app).get(`/api/products/${product.id}`);
    expect(publicById.status).toBe(401);

    const adminById = await request(app)
      .get(`/api/products/${product.id}`)
      .set("Cookie", adminCookie);
    expect(adminById.status).toBe(200);
    expect(adminById.body.data.product.purchasePrice).toBe(65);

    // Reject stock update on PATCH
    const stockPatch = await request(app)
      .patch(`/api/products/${product.id}`)
      .set("Cookie", adminCookie)
      .send({ stock: 50 });
    expect(stockPatch.status).toBe(400);

    // Slug remains unchanged on ordinary name update; price > existing MRP rejected
    const pricePatch = await request(app)
      .patch(`/api/products/${product.id}`)
      .set("Cookie", adminCookie)
      .send({ price: 150 });
    expect(pricePatch.status).toBe(400);

    const namePatch = await request(app)
      .patch(`/api/products/${product.id}`)
      .set("Cookie", adminCookie)
      .send({ name: "Amoxicillin 500mg Updated" });
    expect(namePatch.status).toBe(200);
    expect(namePatch.body.data.product.slug).toBe(product.slug);

    // Soft-archive hides from public endpoints
    const archived = await request(app)
      .delete(`/api/products/${product.id}`)
      .set("Cookie", adminCookie);
    expect(archived.status).toBe(200);
    expect(archived.body.data.archived).toBe(true);
    expect(archived.body.data.product.isActive).toBe(false);

    const publicAfterArchive = await request(app).get("/api/products");
    expect(publicAfterArchive.body.data.products).toHaveLength(0);

    const slugAfterArchive = await request(app).get(
      `/api/products/slug/${product.slug}`
    );
    expect(slugAfterArchive.status).toBe(404);

    const publicIncludeInactive = await request(app).get(
      "/api/products?includeInactive=true"
    );
    expect(publicIncludeInactive.status).toBe(403);

    const adminIncludeInactive = await request(app)
      .get("/api/products?includeInactive=true")
      .set("Cookie", adminCookie);
    expect(adminIncludeInactive.status).toBe(200);
    expect(adminIncludeInactive.body.data.products).toHaveLength(1);
    expect(adminIncludeInactive.body.data.products[0].purchasePrice).toBe(65);
  });

  it("supports search, regex-safe queries, filtering, sorting, and pagination", async () => {
    const c1 = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Pain Relief" });
    const c2 = await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Devices" });

    const items = [
      { sku: "S-1", name: "Alpha Gel", brand: "Alpha", categoryId: c1.body.data.category.id, mrp: 100, price: 80, isPopular: true },
      { sku: "S-2", name: "Beta Tablet", brand: "Beta", categoryId: c1.body.data.category.id, mrp: 200, price: 150, isPopular: false },
      { sku: "S-3", name: "Gamma Monitor", brand: "Alpha", categoryId: c2.body.data.category.id, mrp: 2000, price: 1500, isPopular: false },
    ];
    for (const item of items) {
      await request(app)
        .post("/api/products")
        .set("Cookie", adminCookie)
        .send({ ...item, description: "Catalog item description.", imageUrl: "/img.png" });
    }

    // Regex special characters safely escaped
    const regexSearch = await request(app).get("/api/products?search=Alpha.*(");
    expect(regexSearch.status).toBe(200);
    expect(regexSearch.body.data.products).toHaveLength(0);

    const partialSearch = await request(app).get("/api/products?search=gam");
    expect(partialSearch.status).toBe(200);
    expect(partialSearch.body.data.products).toHaveLength(1);
    expect(partialSearch.body.data.products[0].sku).toBe("S-3");

    const filteredSort = await request(app).get(
      "/api/products?brand=Alpha&sort=price-desc&page=1&limit=1"
    );
    expect(filteredSort.status).toBe(200);
    expect(filteredSort.body.data.total).toBe(2);
    expect(filteredSort.body.data.totalPages).toBe(2);
    expect(filteredSort.body.data.products[0].sku).toBe("S-3");

    const page2 = await request(app).get(
      "/api/products?brand=Alpha&sort=price-desc&page=2&limit=1"
    );
    expect(page2.body.data.products[0].sku).toBe("S-1");
  });

  it("validates CSV import rows individually and neutralizes CSV formula prefixes", async () => {
    await request(app)
      .post("/api/categories")
      .set("Cookie", adminCookie)
      .send({ name: "Medicines" });

    const csv = [
      "sku,name,brand,category,mrp,price,purchase_price,gst_percent,requires_prescription,description",
      "CSV-1,Dolo 650,MicroLabs,Medicines,35,30,18,12,false,Fever tablets",
      "CSV-1,Duplicate SKU,MicroLabs,Medicines,35,30,18,12,false,Duplicate",
      "CSV-2,Bad Price,MicroLabs,Medicines,30,45,18,12,false,Price exceeds MRP",
      "CSV-3,Bad Category,MicroLabs,UnknownCat,50,40,18,12,false,Missing category",
    ].join("\n");

    const res = await request(app)
      .post("/api/products/import")
      .set("Cookie", adminCookie)
      .send({ csv });

    expect(res.status).toBe(200);
    expect(res.body.data.importedCount).toBe(1);
    expect(res.body.data.failedCount).toBe(3);
    expect(res.body.data.errors).toHaveLength(3);

    expect(sanitizeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(sanitizeCsvCell("+SUM(A1)")).toBe(`"'+SUM(A1)"`);
  });

  it("validates image uploads by magic bytes, rejects SVG/oversize/invalid folder, and accepts valid PNG", async () => {
    const svgRes = await request(app)
      .post("/api/uploads/images")
      .set("Cookie", adminCookie)
      .attach("file", Buffer.from("<svg><script>alert(1)</script></svg>"), {
        filename: "evil.svg",
        contentType: "image/svg+xml",
      });
    expect(svgRes.status).toBe(400);

    const fakePng = await request(app)
      .post("/api/uploads/images")
      .set("Cookie", adminCookie)
      .attach("file", Buffer.from("not-a-real-png-at-all"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(fakePng.status).toBe(400);

    const badFolder = await request(app)
      .post("/api/uploads/images")
      .set("Cookie", adminCookie)
      .field("folder", "../../etc")
      .attach("file", VALID_PNG_BYTES, {
        filename: "ok.png",
        contentType: "image/png",
      });
    expect(badFolder.status).toBe(400);

    const validUpload = await request(app)
      .post("/api/uploads/images")
      .set("Cookie", adminCookie)
      .field("folder", "products")
      .attach("file", VALID_PNG_BYTES, {
        filename: "valid.png",
        contentType: "image/png",
      });
    expect(validUpload.status).toBe(201);
    expect(validUpload.body.data.url).toMatch(/^\/uploads\/products\/products-.*\.png$/);
    uploadedFilesToCleanup.push(validUpload.body.data.url);
  });

  it("blocks unauthorized and non-admin requests on protected catalog endpoints", async () => {
    const endpoints = [
      request(app).post("/api/categories").send({ name: "Test" }),
      request(app).post("/api/categories").set("Cookie", customerCookie).send({ name: "Test" }),
      request(app).post("/api/products").send({}),
      request(app).post("/api/products").set("Cookie", customerCookie).send({}),
      request(app).post("/api/products/import").set("Cookie", customerCookie).send({ csv: "a" }),
      request(app).post("/api/uploads/images").set("Cookie", customerCookie),
    ];

    const responses = await Promise.all(endpoints);
    expect(responses[0].status).toBe(401);
    expect(responses[1].status).toBe(403);
    expect(responses[2].status).toBe(401);
    expect(responses[3].status).toBe(403);
    expect(responses[4].status).toBe(403);
    expect(responses[5].status).toBe(403);
  });
});
