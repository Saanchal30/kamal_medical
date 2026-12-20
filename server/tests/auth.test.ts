import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Configure isolated test environment before importing app/env modules.
Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "5099",
  MONGODB_URI: "mongodb://127.0.0.1:27017/kamal_medical_mern_test",
  CLIENT_ORIGIN: "http://localhost:5173",
  JWT_SECRET: "test-jwt-secret-must-be-at-least-32-chars-long",
  JWT_EXPIRES_IN: "2h",
  JWT_COOKIE_NAME: "kamal_auth_token",
  LOGIN_RATE_LIMIT_MAX: "5",
  TRUST_PROXY: "1",
});

const { createApp } = await import("../src/app.js");
const { connectDatabase, disconnectDatabase } = await import(
  "../src/config/database.js"
);
const { env, parseDurationToMs } = await import("../src/config/env.js");
const { authenticate, requireAdmin } = await import(
  "../src/modules/auth/auth.middleware.js"
);
const { getAuthCookieOptions } = await import("../src/modules/auth/auth.utils.js");
const { UserModel } = await import("../src/modules/auth/user.model.js");

function createTestApp() {
  const app = createApp();
  return app;
}

describe("Auth Module API & Security", () => {
  const app = createTestApp();

  beforeAll(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("parses JWT_EXPIRES_IN safely and derives matching cookie maxAge", () => {
    expect(parseDurationToMs("2h")).toBe(2 * 60 * 60 * 1000);
    expect(parseDurationToMs("7d")).toBe(7 * 24 * 60 * 60 * 1000);
    expect(parseDurationToMs("3600")).toBe(3600 * 1000);
    expect(parseDurationToMs("0d")).toBeNull();
    expect(parseDurationToMs("-5m")).toBeNull();
    expect(parseDurationToMs("abc")).toBeNull();
    expect(env.jwtExpiresInMs).toBe(2 * 60 * 60 * 1000);
    expect(env.jwtExpiresInSeconds).toBe(2 * 60 * 60);
  });

  it("registers a new customer, sets HttpOnly cookie, and hides sensitive fields", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Asha Verma",
        email: "Asha@Example.com",
        phone: "+91 9876543210",
        password: "StrongPassword123!",
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      name: "Asha Verma",
      email: "asha@example.com",
      phone: "+91 9876543210",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.tokenVersion).toBeUndefined();
    expect(res.body.data.token).toBeUndefined();

    const setCookie = res.headers["set-cookie"]?.[0] ?? "";
    expect(setCookie).toContain("kamal_auth_token=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain(`Max-Age=${2 * 60 * 60}`);
  });

  it("rejects strict/unexpected fields on register (e.g. role escalation) and validates password bounds", async () => {
    const roleInjection = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Attacker",
        email: "attacker@example.com",
        password: "ValidPassword123!",
        role: "ADMIN",
      });
    expect(roleInjection.status).toBe(400);
    expect(roleInjection.body.error.code).toBe("VALIDATION_ERROR");

    const shortPass = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Short",
        email: "short@example.com",
        password: "short",
      });
    expect(shortPass.status).toBe(400);

    // 25 4-byte emojis = 100 UTF-8 bytes (> 72 bytes limit)
    const tooLongBytes = "😀".repeat(25);
    const overByteLimit = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Long Bytes",
        email: "longbytes@example.com",
        password: tooLongBytes,
      });
    expect(overByteLimit.status).toBe(400);
  });

  it("rejects duplicate email registration with 409", async () => {
    await request(app).post("/api/auth/register").send({
      name: "First User",
      email: "dup@example.com",
      password: "Password123!",
    });

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Second User",
      email: "DUP@example.com",
      password: "Password123!",
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
    expect(dupRes.body.error.code).toBe("CONFLICT");
  });

  it("logs in with valid credentials and returns identical generic error for wrong password or unknown email", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Ravi Kumar",
      email: "ravi@example.com",
      password: "CorrectPassword123!",
    });

    const okRes = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.1")
      .send({
        email: "ravi@example.com",
        password: "CorrectPassword123!",
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.user.email).toBe("ravi@example.com");
    expect(okRes.headers["set-cookie"]?.[0]).toContain("kamal_auth_token=");

    const wrongPass = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.1")
      .send({
        email: "ravi@example.com",
        password: "WrongPassword123!",
      });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.1")
      .send({
        email: "nonexistent@example.com",
        password: "WrongPassword123!",
      });

    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPass.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it("rejects suspended user login (only when password matches) and rejects existing suspended sessions", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Suspended User",
      email: "suspended@example.com",
      password: "Password123!",
    });
    const activeCookie = reg.headers["set-cookie"]![0];

    await UserModel.updateOne(
      { email: "suspended@example.com" },
      { $set: { status: "SUSPENDED" } }
    );

    const wrongPass = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.2")
      .send({
        email: "suspended@example.com",
        password: "WrongPassword!",
      });
    expect(wrongPass.status).toBe(401);

    const validPass = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.2")
      .send({
        email: "suspended@example.com",
        password: "Password123!",
      });
    expect(validPass.status).toBe(403);

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", activeCookie);
    expect(meRes.status).toBe(401);
  });

  it("retrieves current user via GET /api/auth/me and clears cookie on logout", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Me User",
      email: "me@example.com",
      password: "Password123!",
    });

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("me@example.com");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers["set-cookie"]?.[0]).toContain("kamal_auth_token=;");

    const afterLogoutMe = await agent.get("/api/auth/me");
    expect(afterLogoutMe.status).toBe(401);
  });

  it("rejects unauthorized, tampered, and expired JWT requests", async () => {
    const missing = await request(app).get("/api/auth/me");
    expect(missing.status).toBe(401);

    const tampered = await request(app)
      .get("/api/auth/me")
      .set("Cookie", "kamal_auth_token=invalid.jwt.token");
    expect(tampered.status).toBe(401);

    const reg = await request(app).post("/api/auth/register").send({
      name: "Expired Token User",
      email: "expired@example.com",
      password: "Password123!",
    });
    const userId = reg.body.data.user.id;
    const expiredToken = jwt.sign(
      { sub: userId, role: "CUSTOMER", tokenVersion: 0 },
      env.JWT_SECRET,
      { expiresIn: -10, algorithm: "HS256" }
    );

    const expiredRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `kamal_auth_token=${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.message).toContain("expired");
  });

  it("enforces role-based authorization via authenticate + requireAdmin", async () => {
    const roleApp = express();
    roleApp.use(createApp());

    // Mount a test-only admin route using a fresh router before 404 in a dedicated mini-app
    const adminCheckApp = express();
    const { default: cookieParser } = await import("cookie-parser");
    const { errorHandler } = await import("../src/middleware/errorHandler.js");
    adminCheckApp.use(cookieParser());
    adminCheckApp.get(
      "/api/test-admin-only",
      authenticate,
      requireAdmin,
      (_req, res) => {
        res.status(200).json({ success: true });
      }
    );
    adminCheckApp.use(errorHandler);

    const unauth = await request(adminCheckApp).get("/api/test-admin-only");
    expect(unauth.status).toBe(401);

    const custReg = await request(app).post("/api/auth/register").send({
      name: "Regular Customer",
      email: "cust@example.com",
      password: "Password123!",
    });
    const custCookie = custReg.headers["set-cookie"]![0];

    const forbidden = await request(adminCheckApp)
      .get("/api/test-admin-only")
      .set("Cookie", custCookie);
    expect(forbidden.status).toBe(403);

    await UserModel.updateOne(
      { email: "cust@example.com" },
      { $set: { role: "ADMIN" } }
    );
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.3")
      .send({
        email: "cust@example.com",
        password: "Password123!",
      });
    const adminCookie = adminLogin.headers["set-cookie"]![0];

    const allowed = await request(adminCheckApp)
      .get("/api/test-admin-only")
      .set("Cookie", adminCookie);
    expect(allowed.status).toBe(200);
    expect(allowed.body.success).toBe(true);
  });

  it("validates profile updates and blocks role/status modification", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Profile User",
      email: "profile@example.com",
      password: "Password123!",
    });

    const emptyUpdate = await agent.patch("/api/auth/profile").send({});
    expect(emptyUpdate.status).toBe(400);

    const escalateRole = await agent
      .patch("/api/auth/profile")
      .send({ name: "Hacker", role: "ADMIN" });
    expect(escalateRole.status).toBe(400);

    const escalateStatus = await agent
      .patch("/api/auth/profile")
      .send({ status: "SUSPENDED" });
    expect(escalateStatus.status).toBe(400);

    const validUpdate = await agent.patch("/api/auth/profile").send({
      name: "Profile Updated",
      city: "Bhinder",
      state: "Rajasthan",
      pincode: "313603",
    });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.data.user).toMatchObject({
      name: "Profile Updated",
      city: "Bhinder",
      state: "Rajasthan",
      pincode: "313603",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
  });

  it("changes password, invalidates prior JWT cookies, and issues a working new cookie", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Pass User",
      email: "pass@example.com",
      password: "OldPassword123!",
    });
    const oldCookie = reg.headers["set-cookie"]![0];

    const wrongCurrent = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", oldCookie)
      .send({
        currentPassword: "WrongOldPassword!",
        newPassword: "NewPassword123!",
      });
    expect(wrongCurrent.status).toBe(400);

    const changeOk = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", oldCookie)
      .send({
        currentPassword: "OldPassword123!",
        newPassword: "NewPassword123!",
      });
    expect(changeOk.status).toBe(200);
    const newCookie = changeOk.headers["set-cookie"]![0];
    expect(newCookie).toBeTruthy();

    // Old cookie must be rejected due to incremented tokenVersion
    const oldSessionMe = await request(app)
      .get("/api/auth/me")
      .set("Cookie", oldCookie);
    expect(oldSessionMe.status).toBe(401);

    // New cookie remains valid
    const newSessionMe = await request(app)
      .get("/api/auth/me")
      .set("Cookie", newCookie);
    expect(newSessionMe.status).toBe(200);

    // Old password fails; new password succeeds
    const loginOld = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.4")
      .send({
        email: "pass@example.com",
        password: "OldPassword123!",
      });
    expect(loginOld.status).toBe(401);

    const loginNew = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.4")
      .send({
        email: "pass@example.com",
        password: "NewPassword123!",
      });
    expect(loginNew.status).toBe(200);
  });

  it("handles malformed JSON payloads cleanly with 400 INVALID_JSON", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad-json");

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("computes Secure cookie option from production flag", () => {
    const opts = getAuthCookieOptions(true);
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.secure).toBe(env.isProduction);
    expect(opts.maxAge).toBe(env.jwtExpiresInMs);
  });

  it("enforces login rate limiting with proxy-aware IP tracking", async () => {
    const proxyIp = "203.0.113.42";
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", proxyIp)
        .send({ email: "ratelimit@example.com", password: "WrongPassword!" });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", proxyIp)
      .send({ email: "ratelimit@example.com", password: "WrongPassword!" });

    expect(blocked.status).toBe(429);
    expect(blocked.body.success).toBe(false);
    expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
  });

  it("handles database failures cleanly via centralized errorHandler", async () => {
    const spy = vi.spyOn(UserModel, "findOne").mockReturnValueOnce({
      select: vi.fn().mockRejectedValueOnce(new Error("Simulated MongoDB outage")),
    } as unknown as ReturnType<typeof UserModel.findOne>);

    const res = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "203.0.113.99")
      .send({ email: "dbfail@example.com", password: "Password123!" });

    spy.mockRestore();

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
  });
});
