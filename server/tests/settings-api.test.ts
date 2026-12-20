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
const { StoreSettingsModel } = await import(
  "../src/modules/settings/settings.model.js"
);

describe("Store Settings API", () => {
  const app = createApp();
  let adminCookie = "";
  let customerCookie = "";

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
    await StoreSettingsModel.syncIndexes();
  });

  beforeEach(async () => {
    await Promise.all([
      StoreSettingsModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);

    await request(app).post("/api/auth/register").send({
      name: "Settings Admin",
      email: "settings-admin@example.com",
      password: "AdminPassword123!",
    });
    await UserModel.updateOne(
      { email: "settings-admin@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "settings-admin@example.com",
      password: "AdminPassword123!",
    });
    adminCookie = adminLogin.headers["set-cookie"]?.[0] ?? "";

    await request(app).post("/api/auth/register").send({
      name: "Settings Customer",
      email: "settings-cust@example.com",
      password: "CustomerPassword123!",
    });
    const custLogin = await request(app).post("/api/auth/login").send({
      email: "settings-cust@example.com",
      password: "CustomerPassword123!",
    });
    customerCookie = custLogin.headers["set-cookie"]?.[0] ?? "";
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("returns sensible defaults publicly without inserting a DB record", async () => {
    const res = await request(app).get("/api/settings");
    expect(res.status).toBe(200);
    expect(res.body.data.settings).toMatchObject({
      key: "default",
      codEnabled: true,
      storePickupEnabled: true,
      deliveryFee: 40,
      freeDeliveryThreshold: 500,
      minOrderValue: 0,
    });
    expect(await StoreSettingsModel.countDocuments({})).toBe(0);
  });

  it("enforces admin authorization on admin settings endpoints", async () => {
    const unauth = await request(app).get("/api/admin/settings");
    expect(unauth.status).toBe(401);

    const cust = await request(app)
      .patch("/api/admin/settings")
      .set("Cookie", customerCookie)
      .send({ deliveryFee: 0 });
    expect(cust.status).toBe(403);
  });

  it("updates singleton settings cleanly and rejects negative fees or thresholds", async () => {
    const bad = await request(app)
      .patch("/api/admin/settings")
      .set("Cookie", adminCookie)
      .send({ deliveryFee: -10 });
    expect(bad.status).toBe(400);

    const update1 = await request(app)
      .patch("/api/admin/settings")
      .set("Cookie", adminCookie)
      .send({
        codEnabled: true,
        storePickupEnabled: false,
        deliveryFee: 60,
        freeDeliveryThreshold: 800,
        minOrderValue: 150,
      });
    expect(update1.status).toBe(200);
    expect(update1.body.data.settings.deliveryFee).toBe(60);
    expect(update1.body.data.settings.storePickupEnabled).toBe(false);

    const update2 = await request(app)
      .patch("/api/admin/settings")
      .set("Cookie", adminCookie)
      .send({ deliveryFee: 50 });
    expect(update2.status).toBe(200);
    expect(update2.body.data.settings.deliveryFee).toBe(50);

    // Singleton check
    expect(await StoreSettingsModel.countDocuments({})).toBe(1);

    const pub = await request(app).get("/api/settings");
    expect(pub.status).toBe(200);
    expect(pub.body.data.settings.deliveryFee).toBe(50);
    expect(pub.body.data.settings.minOrderValue).toBe(150);
  });
});
