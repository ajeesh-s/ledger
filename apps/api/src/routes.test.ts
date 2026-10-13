// apps/api/src/routes.test.ts
// Comprehensive API route unit tests for Fastify backend targeting single Super Admin seed

import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { buildApp } from "./app.js";
import type { FastifyInstance } from "fastify";

describe("Fastify API Route Unit Tests (Super Admin)", () => {
  let app: FastifyInstance;
  const adminEmail = "admin@ledger.com";

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  // 1. System Health Check
  it("GET /health returns 200 status ok", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.status).toBe("ok");
    expect(json.timestamp).toBeDefined();
  });

  // 2. Authentication Route
  it("POST /api/auth/sign-in/email authenticates Super Admin user", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      payload: {
        email: adminEmail,
        password: "password123",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.token).toBeDefined();
    expect(json.user?.email).toBe(adminEmail);
  });

  // 3. User Self Profile & Plan Routes
  it("GET /v1/users/me returns authenticated Super Admin profile", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/users/me",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.email).toBe(adminEmail);
    expect(json.data.role).toBe("super_admin");
  });

  it("PATCH /v1/users/me updates user settings", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: "/v1/users/me",
      headers: { "x-user-email": adminEmail },
      payload: {
        name: "System Administrator",
        paydayAnchorDay: 1,
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data.name).toBe("System Administrator");
  });

  it("GET /v1/users/me has every module enabled (Calm Coins is free)", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/users/me",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data.planTier).toBeUndefined();
    expect(json.data.modules.every((m: { isEnabled: boolean }) => m.isEnabled)).toBe(true);
  });

  it("POST /v1/users/me/tour marks the product tour as completed", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/v1/users/me/tour",
      headers: { "x-user-email": adminEmail },
    });
    expect(res.statusCode).toBe(200);

    const me = await app.inject({ method: "GET", url: "/v1/users/me", headers: { "x-user-email": adminEmail } });
    expect(me.json().data.tourCompleted).toBe(true);
  });

  // 4. Accounts API
  it("GET /v1/accounts returns user ledger accounts", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/accounts",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("POST /v1/accounts creates a new ledger account", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/v1/accounts",
      headers: { "x-user-email": adminEmail },
      payload: {
        name: "Test Vault Account",
        currency: "USD",
      },
    });

    expect(res.statusCode).toBe(201);
    const json = res.json();
    expect(json.data.name).toBe("Test Vault Account");
  });

  // 5. Categories API
  it("GET /v1/categories returns user spending & income categories", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/categories",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("POST /v1/categories creates a new category", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/v1/categories",
      headers: { "x-user-email": adminEmail },
      payload: {
        name: "Test Logistics",
        kind: "expense",
        colour: "#10B981",
      },
    });

    expect(res.statusCode).toBe(201);
    const json = res.json();
    expect(json.data.name).toBe("Test Logistics");
  });

  // 6. Budget & Safe to Spend API
  it("GET /v1/budget/periods/current returns current payday cycle", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/budget/periods/current",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.startDate).toBeDefined();
  });

  it("GET /v1/budget/safe-to-spend returns safe-to-spend calculations", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/budget/safe-to-spend",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.safeToSpendMinor).toBeDefined();
  });

  // 7. Executive Dashboard Metrics API
  it("GET /v1/dashboard returns executive metrics summary", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/dashboard?timeframe=payday_cycle",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.safeToSpend).toBeDefined();
  });

  // 8. Debts API
  it("GET /v1/debts returns active liabilities and payoff plan", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/debts",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  // 9. Subscriptions API
  it("GET /v1/subscriptions returns recurring subscriptions", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/subscriptions",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  // 10. Automated Financial Insights API
  it("GET /v1/insights returns automated alerts and metrics", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/insights",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  // 11. Transactions API
  it("GET /v1/transactions returns transaction ledger items", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/transactions?limit=20&offset=0",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  // 12. Admin Backoffice Portal API
  it("GET /v1/admin/stats returns backoffice metrics for Super Admin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/admin/stats",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.totalUsers).toBeGreaterThanOrEqual(1);
  });

  it("GET /v1/admin/users lists system users for Super Admin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/admin/users",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(1);
  });

  it("GET /v1/admin/categories lists system default categories for Super Admin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/admin/categories",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("POST /v1/admin/categories creates a new system default category", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/v1/admin/categories",
      headers: { "x-user-email": adminEmail },
      payload: {
        name: "Test Executive Perk",
        kind: "income",
        colour: "#10B981",
      },
    });

    expect(res.statusCode).toBe(201);
    const json = res.json();
    expect(json.data.name).toBe("Test Executive Perk");
  });

  it("GET /v1/admin/account-templates returns default account envelope templates", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/admin/account-templates",
      headers: { "x-user-email": adminEmail },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBe(4);
  });
});


