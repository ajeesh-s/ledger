// apps/api/src/routes.test.ts
// Unit tests for Fastify API backend routes using inject()

import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { buildApp } from "./app.js";
import type { FastifyInstance } from "fastify";

describe("Fastify API Route Unit Tests", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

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

  it("POST /api/auth/sign-in/email signs in seeded user", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      payload: {
        email: "demo@ledger.com",
        password: "password123",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.token).toBeDefined();
    expect(json.user?.email).toBe("demo@ledger.com");
  });

  it("GET /v1/accounts returns user account envelopes", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/accounts",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("GET /v1/categories returns taxonomy categories", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/categories",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("GET /v1/budget/periods/current returns current payday period", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/budget/periods/current",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.startDate).toBeDefined();
    expect(json.data.endDate).toBeDefined();
  });

  it("GET /v1/budget/safe-to-spend returns calculated safe to spend power", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/budget/safe-to-spend",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.safeToSpendMinor).toBeDefined();
  });

  it("GET /v1/dashboard returns executive metrics summary", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/dashboard?timeframe=payday_cycle",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.safeToSpend).toBeDefined();
    expect(Array.isArray(json.data.categorySpending)).toBe(true);
  });

  it("GET /v1/debts returns active debts & payoff plan", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/debts",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("GET /v1/subscriptions returns user recurring subscriptions", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/subscriptions",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("GET /v1/insights returns automated financial alerts", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/insights",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
  });

  it("GET /v1/admin/stats returns backoffice stats for admin user", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/admin/stats",
      headers: {
        "x-user-email": "admin@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.data).toBeDefined();
    expect(json.data.totalUsers).toBeGreaterThan(0);
  });

  it("GET /v1/transactions returns transaction list and total count", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/v1/transactions?limit=20&offset=0",
      headers: {
        "x-user-email": "alex@ledger.com",
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.meta?.total).toBeGreaterThanOrEqual(0);
  });
});
