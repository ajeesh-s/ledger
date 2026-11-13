// apps/api/src/routes.test.ts
// Comprehensive API route unit tests for Fastify backend targeting single Super Admin seed

import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { buildApp } from "./app.js";
import { testOutbox } from "./email/email.js";
import { toPublicLink } from "./auth.js";
import { cleanupDemoUsers } from "./routes/v1/demo.js";
import { db, users, categories, ledgerAccounts, transactions, userSubscriptions, sql, eq, upgradeCategoryTaxonomyV2 } from "@ledger/db";
import { LEGACY_V1_DEFAULT_CATEGORIES, generatePeriod } from "@ledger/core";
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

  // 13. Server-side validation — bad data is rejected with a 400 and a human message
  describe("email verification", () => {
    const email = "verify-me@calmcoins.test";
    const origin = { origin: "http://localhost:3000" };

    it("requires new users to confirm their email before signing in", async () => {
      testOutbox.length = 0;
      const signUp = await app.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: origin,
        payload: { email, password: "password123", name: "Vera Verify", callbackURL: "/email-verified" },
      });
      expect(signUp.statusCode).toBe(200);
      expect(signUp.json().token ?? null).toBeNull(); // no session until verified

      const blocked = await app.inject({
        method: "POST",
        url: "/api/auth/sign-in/email",
        headers: origin,
        payload: { email, password: "password123" },
      });
      expect(blocked.statusCode).toBe(403);
      expect(blocked.json().code).toBe("EMAIL_NOT_VERIFIED");

      await new Promise((r) => setTimeout(r, 50)); // email is sent without blocking the response
      const mail = testOutbox.find((m) => m.to === email);
      expect(mail?.subject).toBe("Confirm your email for Calm Coins");
      expect(mail?.html).toContain("Hi Vera");
      const link = mail!.text.match(/https?:\/\/\S+/)![0];
      expect(link).toContain("/api/auth/verify-email?token=");
      // Always the website (which forwards /api/auth to the API), never the API host on :4000.
      expect(link.startsWith("http://localhost:3000/api/auth/verify-email")).toBe(true);

      const verify = await app.inject({ method: "GET", url: link.replace(/^https?:\/\/[^/]+/, ""), headers: origin });
      expect(verify.statusCode).toBe(302);
      expect(verify.headers.location).toContain("/email-verified");
      expect(String(verify.headers["set-cookie"] ?? "")).toContain("session_token"); // signed straight in

      const signIn = await app.inject({
        method: "POST",
        url: "/api/auth/sign-in/email",
        headers: origin,
        payload: { email, password: "password123" },
      });
      expect(signIn.statusCode).toBe(200);
    });

    it("lets an admin verify a user without the email link", async () => {
      const email = "manual-verify@calmcoins.test";
      await app.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: origin,
        payload: { email, password: "password123", name: "Manny Manual" },
      });
      const signInBefore = await app.inject({ method: "POST", url: "/api/auth/sign-in/email", headers: origin, payload: { email, password: "password123" } });
      expect(signInBefore.statusCode).toBe(403);

      const list = await app.inject({ method: "GET", url: "/v1/admin/users", headers: { "x-user-email": adminEmail } });
      const user = list.json().data.find((u: { email: string }) => u.email === email);
      expect(user.emailVerified).toBe(false);

      // Normal users can't do this.
      expect(
        (await app.inject({ method: "PATCH", url: "/v1/admin/users/verify", headers: { "x-user-email": email }, payload: { userId: user.id } }))
          .statusCode
      ).toBe(403);

      const res = await app.inject({ method: "PATCH", url: "/v1/admin/users/verify", headers: { "x-user-email": adminEmail }, payload: { userId: user.id } });
      expect(res.statusCode).toBe(200);
      expect(res.json().data.emailVerified).toBe(true);

      const signInAfter = await app.inject({ method: "POST", url: "/api/auth/sign-in/email", headers: origin, payload: { email, password: "password123" } });
      expect(signInAfter.statusCode).toBe(200);
    });

    it("builds email links on the public website address", () => {
      const req = (origin: string) => new Request("http://api:4000/api/auth/send-verification-email", { headers: { origin } });
      const raw = "http://localhost:4000/api/auth/verify-email?token=abc.def&callbackURL=%2Femail-verified";
      expect(toPublicLink(raw, req("https://www.calmcoins.com"))).toBe(
        "https://www.calmcoins.com/api/auth/verify-email?token=abc.def&callbackURL=%2Femail-verified"
      );
      // The API's own address and untrusted sites are never used for links.
      expect(toPublicLink(raw, req("http://localhost:4000"))).toMatch(/^http:\/\/localhost:3000\//);
      expect(toPublicLink(raw, req("https://evil.example"))).toMatch(/^http:\/\/localhost:3000\//);
      expect(toPublicLink(raw)).toMatch(/^http:\/\/localhost:3000\/api\/auth\/verify-email\?token=abc\.def/);
    });

    it("rejects a tampered verification link", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/api/auth/verify-email?token=not-a-real-token&callbackURL=/email-verified",
        headers: origin,
      });
      expect(res.statusCode).toBe(302);
      expect(res.headers.location).toMatch(/error=/);
    });
  });

  describe("issue reports", () => {
    const as = (email: string) => (method: "POST" | "GET" | "PATCH", url: string, payload?: unknown) =>
      app.inject({ method, url, headers: { "x-user-email": email }, ...(payload ? { payload } : {}) });
    const userEmail = "reporter@calmcoins.test";
    const user = as(userEmail);
    const admin = as(adminEmail);

    beforeAll(async () => {
      await app.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: { origin: "http://localhost:3000" },
        payload: { email: userEmail, password: "password123", name: "Rae Reporter" },
      });
    });

    it("lets a user report a problem and see only their own reports", async () => {
      const bad = await user("POST", "/v1/issues", { type: "bug", title: "x", description: "short" });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().error.message).toMatch(/at least 3 characters/);

      const res = await user("POST", "/v1/issues", {
        type: "bug",
        title: "  Budget total looks wrong  ",
        description: "The remaining amount doesn't change after I save.",
        pagePath: "/budget",
        context: { userAgent: "Test", viewport: "390x844", theme: "dark", secret: "dropped" },
      });
      expect(res.statusCode).toBe(201);
      expect(res.json().data).toMatchObject({ title: "Budget total looks wrong", status: "open", pagePath: "/budget" });

      const mine = await user("GET", "/v1/issues/mine");
      expect(mine.json().data).toHaveLength(1);
      expect(mine.json().data[0]).not.toHaveProperty("resolvedBy");
    });

    it("keeps the admin list for admins only", async () => {
      expect((await user("GET", "/v1/admin/issues")).statusCode).toBe(403);
      const list = await admin("GET", "/v1/admin/issues");
      expect(list.statusCode).toBe(200);
      const issue = list.json().data.find((i: { reporterEmail: string }) => i.reporterEmail === userEmail);
      expect(issue).toBeTruthy();
      expect(issue.context).toEqual({ userAgent: "Test", viewport: "390x844", theme: "dark" });
    });

    it("lets an admin resolve a report with a reply the reporter can read", async () => {
      const list = await admin("GET", "/v1/admin/issues?search=budget");
      const id = list.json().data[0].id;
      expect((await user("PATCH", `/v1/admin/issues/${id}`, { status: "resolved" })).statusCode).toBe(403);
      expect((await admin("PATCH", `/v1/admin/issues/${id}`, { status: "done" })).statusCode).toBe(400);

      const upd = await admin("PATCH", `/v1/admin/issues/${id}`, {
        status: "resolved",
        priority: "high",
        adminNote: "Fixed in today's release — thanks!",
      });
      expect(upd.statusCode).toBe(200);
      expect(upd.json().data.resolvedAt).toBeTruthy();

      const mine = (await user("GET", "/v1/issues/mine")).json().data[0];
      expect(mine).toMatchObject({ status: "resolved", adminNote: "Fixed in today's release — thanks!" });
      expect((await admin("GET", "/v1/admin/issues")).json().data.some((i: { id: string }) => i.id === id)).toBe(false); // not "active"
      expect((await admin("GET", "/v1/admin/issues?status=all")).json().data.some((i: { id: string }) => i.id === id)).toBe(true);
    });

    it("never grants admin rights by email address alone", async () => {
      // A normal user whose email happens to be the old hard-coded admin address gets no admin access.
      await app.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: { origin: "http://localhost:3000" },
        payload: { email: "impostor@calmcoins.test", password: "password123", name: "Not Admin" },
      });
      expect((await as("impostor@calmcoins.test")("GET", "/v1/admin/stats")).statusCode).toBe(403);
    });
  });

  describe("statement import", () => {
    const send = (method: "POST" | "GET", url: string, payload?: unknown) =>
      app.inject({ method, url, headers: { "x-user-email": adminEmail }, ...(payload ? { payload } : {}) });
    let accountId = "";
    const uuid = () => crypto.randomUUID();

    beforeAll(async () => {
      const acc = await send("POST", "/v1/accounts", { name: "Import test", currency: "SEK" });
      accountId = acc.json().data.id;
    });

    it("saves every row in the account's currency and skips them on retry", async () => {
      const rows = [
        { clientId: uuid(), occurredOn: "2026-09-01", amountMinor: "-12550", note: "ICA Maxi" },
        { clientId: uuid(), occurredOn: "2026-09-02", amountMinor: "3500000", note: "Salary" },
      ];
      const first = await send("POST", "/v1/transactions/import", { accountId, rows });
      expect(first.statusCode).toBe(201);
      expect(first.json().data).toEqual({ created: 2, skipped: 0, currency: "SEK" });

      const retry = await send("POST", "/v1/transactions/import", { accountId, rows });
      expect(retry.json().data).toEqual({ created: 0, skipped: 2, currency: "SEK" });

      const list = await send("GET", `/v1/transactions?accountId=${accountId}&limit=50`);
      expect(list.json().data.filter((t: { note: string }) => t.note === "ICA Maxi")).toHaveLength(1);
    });

    it("rejects the whole batch when one row is invalid, naming the row", async () => {
      const before = (await send("GET", `/v1/transactions?accountId=${accountId}&limit=500`)).json().data.length;
      const res = await send("POST", "/v1/transactions/import", {
        accountId,
        rows: [
          { clientId: uuid(), occurredOn: "2026-09-03", amountMinor: "-100", note: "ok" },
          { clientId: uuid(), occurredOn: "2026-02-30", amountMinor: "-100", note: "bad date" },
        ],
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toMatch(/^Row 2: /);
      const after = (await send("GET", `/v1/transactions?accountId=${accountId}&limit=500`)).json().data.length;
      expect(after).toBe(before);
    });

    it("refuses unknown accounts and categories", async () => {
      const row = { clientId: uuid(), occurredOn: "2026-09-04", amountMinor: "-100", note: "x" };
      expect((await send("POST", "/v1/transactions/import", { accountId: uuid(), rows: [row] })).statusCode).toBe(404);
      const badCat = await send("POST", "/v1/transactions/import", { accountId, rows: [{ ...row, categoryId: uuid() }] });
      expect(badCat.statusCode).toBe(400);
      expect(badCat.json().error.message).toMatch(/category/);
    });
  });

  describe("request validation", () => {
    const h = { "x-user-email": adminEmail };
    const send = (method: "POST" | "PATCH" | "PUT", url: string, payload: unknown) =>
      app.inject({ method, url, headers: h, payload: payload as any });
    const expect400 = (res: { statusCode: number; json: () => any }, match: RegExp) => {
      expect(res.statusCode).toBe(400);
      const json = res.json();
      expect(json.error.code).toBe("VALIDATION_ERROR");
      expect(json.error.message).toMatch(match);
      // Never the raw Zod JSON dump
      expect(json.error.message).not.toMatch(/^\s*\[/);
    };

    let accountId = "";
    let expenseParentId = "";
    let incomeParentId = "";
    let childId = "";

    beforeAll(async () => {
      const acc = await send("POST", "/v1/accounts", { name: "Validation Account", currency: "GBP" });
      accountId = acc.json().data.id;
      const exp = await send("POST", "/v1/categories", { name: "Val Expense Parent", kind: "expense" });
      expenseParentId = exp.json().data.id;
      const inc = await send("POST", "/v1/categories", { name: "Val Income Parent", kind: "income" });
      incomeParentId = inc.json().data.id;
      const child = await send("POST", "/v1/categories", { name: "Val Child", kind: "expense", parentId: expenseParentId });
      childId = child.json().data.id;
    });

    it("accounts: rejects blank, too-long names and bad currency codes; trims names", async () => {
      expect400(await send("POST", "/v1/accounts", { name: "   " }), /Enter an account name\./);
      expect400(await send("POST", "/v1/accounts", { name: "x".repeat(101) }), /under 100 characters/);
      expect400(await send("POST", "/v1/accounts", { name: "Ok", currency: "G1P" }), /3-letter currency code/);
      const ok = await send("POST", "/v1/accounts", { name: "  Spaced   Name  ", currency: "eur" });
      expect(ok.statusCode).toBe(201);
      expect(ok.json().data.name).toBe("Spaced Name");
      expect(ok.json().data.currency).toBe("EUR");
      expect400(await send("PATCH", `/v1/accounts/${accountId}`, { name: "" }), /Enter an account name\./);
    });

    it("transactions: rejects zero, non-integer and huge amounts, bad dates and long notes", async () => {
      const base = { accountId, amountMinor: "-1250", occurredOn: "2026-03-01" };
      expect400(await send("POST", "/v1/transactions", { ...base, amountMinor: "0" }), /can't be zero/);
      expect400(await send("POST", "/v1/transactions", { ...base, amountMinor: "12.50" }), /whole number of minor units/);
      expect400(await send("POST", "/v1/transactions", { ...base, amountMinor: "abc" }), /whole number of minor units/);
      expect400(await send("POST", "/v1/transactions", { ...base, amountMinor: "100000000000001" }), /too large/);
      expect400(await send("POST", "/v1/transactions", { ...base, occurredOn: "2026-02-30" }), /valid date/);
      expect400(await send("POST", "/v1/transactions", { ...base, occurredOn: "03/01/2026" }), /valid date/);
      expect400(await send("POST", "/v1/transactions", { ...base, note: "n".repeat(501) }), /under 500 characters/);
      expect400(await send("POST", "/v1/transactions", { ...base, accountId: "nope" }), /valid account/);

      const ok = await send("POST", "/v1/transactions", { ...base, note: "   " });
      expect(ok.statusCode).toBe(201);
      expect(ok.json().data.amountMinor).toBe("-1250");
      expect(ok.json().data.note).toBeNull();
      expect400(await send("PATCH", `/v1/transactions/${ok.json().data.id}`, { amountMinor: 0 }), /can't be zero/);
    });

    it("subscriptions: rejects non-positive amounts, bad frequency, billing day and dates", async () => {
      const base = { name: "Streaming", amountMinor: "999", currency: "GBP" };
      expect400(await send("POST", "/v1/subscriptions", { ...base, amountMinor: "-999" }), /above zero/);
      expect400(await send("POST", "/v1/subscriptions", { ...base, amountMinor: "0" }), /above zero/);
      expect400(await send("POST", "/v1/subscriptions", { ...base, frequency: "daily" }), /weekly, monthly or yearly/);
      expect400(await send("POST", "/v1/subscriptions", { ...base, billingDay: 32 }), /1 to 31/);
      expect400(await send("POST", "/v1/subscriptions", { ...base, nextBillingDate: "2026-13-01" }), /valid next billing date/);
      expect400(await send("POST", "/v1/subscriptions", { ...base, name: " " }), /Enter a name\./);
      const ok = await send("POST", "/v1/subscriptions", { ...base, billingDay: 31, nextBillingDate: "2026-01-31" });
      expect(ok.statusCode).toBe(201);
      expect400(await send("PATCH", `/v1/subscriptions/${ok.json().data.id}`, { status: "deleted" }), /active, paused or cancelled/);
    });

    it("debts: rejects bad APR, non-positive balance on create and negative balance on update", async () => {
      const base = { name: "Card", balanceMinor: "100000", apr: 19.9, minPaymentMinor: "2500", currency: "GBP" };
      expect400(await send("POST", "/v1/debts", { ...base, apr: 101 }), /APR must be a number from 0 to 100/);
      expect400(await send("POST", "/v1/debts", { ...base, apr: -1 }), /APR/);
      expect400(await send("POST", "/v1/debts", { ...base, balanceMinor: "0" }), /balance above zero/);
      expect400(await send("POST", "/v1/debts", { ...base, minPaymentMinor: "0" }), /minimum payment above zero/);
      const ok = await send("POST", "/v1/debts", base);
      expect(ok.statusCode).toBe(201);
      const id = ok.json().data.id;
      expect400(await send("PATCH", `/v1/debts/${id}`, { balanceMinor: "-1" }), /can't be negative/);
      // Paying down to zero is still allowed and settles the debt.
      const paid = await send("PATCH", `/v1/debts/${id}`, { balanceMinor: "0" });
      expect(paid.statusCode).toBe(200);
      expect(paid.json().data.isSettled).toBe(true);
      expect400(await send("PUT", "/v1/debts/plan", { strategy: "fastest", extraPaymentMinor: "0" }), /snowball, avalanche or custom/);
      expect400(await send("PUT", "/v1/debts/plan", { strategy: "avalanche", extraPaymentMinor: "-5" }), /can't be negative/);
    });

    it("budget: rejects negative allocations but allows zero", async () => {
      const period = await app.inject({ method: "GET", url: "/v1/budget/periods/current", headers: h });
      const periodId = period.json().data.id;
      const bad = await send("PUT", "/v1/budget/allocations", {
        periodId,
        allocations: [{ categoryId: expenseParentId, amountMinor: "-100" }],
      });
      expect400(bad, /can't be negative/);
      expect400(await send("PUT", "/v1/budget/allocations", { periodId, allocations: "x" }), /as a list/);
      const ok = await send("PUT", "/v1/budget/allocations", {
        periodId,
        allocations: [{ categoryId: expenseParentId, amountMinor: "0" }],
      });
      expect(ok.statusCode).toBe(200);
    });

    it("settings: rejects payday outside 1-28, unknown currencies and negative income", async () => {
      expect400(await send("PATCH", "/v1/settings", { paydayStartDay: 29 }), /1 to 28/);
      expect400(await send("PATCH", "/v1/settings", { paydayStartDay: 0 }), /1 to 28/);
      expect400(await send("PATCH", "/v1/settings", { currency: "XYZ" }), /from the list/);
      expect400(await send("PATCH", "/v1/settings", { baselineIncomeMinor: "-1" }), /can't be negative/);
      expect400(await send("PATCH", "/v1/settings", { baselineIncomeMinor: "1.5" }), /whole number/);
      const ok = await send("PATCH", "/v1/settings", { paydayStartDay: 1, currency: "GBP", baselineIncomeMinor: "0" });
      expect(ok.statusCode).toBe(200);
    });

    it("users: rejects blank and too-long names", async () => {
      expect400(await send("PATCH", "/v1/users/me", { name: "   " }), /Enter your name\./);
      expect400(await send("PATCH", "/v1/users/me", { name: "y".repeat(101) }), /under 100 characters/);
      expect400(await send("PATCH", "/v1/users/me", { paydayAnchorDay: 31 }), /1 to 28/);
      const ok = await send("PATCH", "/v1/users/me", { name: "  System   Administrator " });
      expect(ok.statusCode).toBe(200);
      expect(ok.json().data.name).toBe("System Administrator");
    });

    it("categories: enforces kind, icon, colour and a valid top-level parent of the same kind", async () => {
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "transfer" }), /expense or income/);
      expect400(await send("POST", "/v1/categories", { name: "", kind: "expense" }), /Enter a category name\./);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", colour: "red" }), /valid colour/);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", iconKey: "<svg>" }), /icon/);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", iconKey: "<script>" }), /Pick an icon or emoji from the list\./);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", iconKey: "emoji:abc" }), /icon or emoji/);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", iconKey: "emoji:🍕🍕" }), /icon or emoji/);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", iconKey: "emoji:" }), /icon or emoji/);
      for (const iconKey of ["emoji:🍕", "emoji:🇸🇪", "emoji:👍🏽", "emoji:👨‍👩‍👧", "IconUtensilsCrossed"]) {
        const ok = await send("POST", "/v1/categories", { name: `Icon test ${iconKey}`, kind: "expense", iconKey });
        expect(ok.statusCode, iconKey).toBe(201);
        expect(ok.json().data.iconKey).toBe(iconKey);
      }
      expect400(
        await send("POST", "/v1/categories", { name: "X", kind: "expense", parentId: "00000000-0000-4000-8000-000000000000" }),
        /doesn't exist/
      );
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", parentId: incomeParentId }), /expense category too/);
      expect400(await send("POST", "/v1/categories", { name: "X", kind: "expense", parentId: childId }), /top-level/);
      expect400(await send("PATCH", `/v1/categories/${expenseParentId}`, { parentId: expenseParentId }), /inside itself/);
      // A parent with subcategories can't be nested or switch kind.
      expect400(await send("PATCH", `/v1/categories/${expenseParentId}`, { kind: "income" }), /subcategories/);
      // Switching the child's kind without moving it out of its expense parent is rejected.
      expect400(await send("PATCH", `/v1/categories/${childId}`, { kind: "income" }), /income category too/);
      const moved = await send("PATCH", `/v1/categories/${childId}`, { kind: "income", parentId: incomeParentId });
      expect(moved.statusCode).toBe(200);
      const top = await send("PATCH", `/v1/categories/${childId}`, { parentId: "none" });
      expect(top.statusCode).toBe(200);
      expect(top.json().data.parentId).toBeNull();
    });
  });

  describe("demo mode", () => {
    let ipCounter = 0;
    const startDemo = (payload: unknown = {}) =>
      app.inject({ method: "POST", url: "/v1/demo", payload: payload as any, remoteAddress: `10.9.0.${++ipCounter}` });
    const as = (email: string) => (method: "GET" | "POST" | "PATCH", url: string, payload?: unknown) =>
      app.inject({ method, url, headers: { "x-user-email": email }, ...(payload ? { payload: payload as any } : {}) });
    const newestDemoEmail = async () => {
      const rows = await db.execute(
        sql`SELECT email FROM users WHERE email LIKE '%@demo.calmcoins.invalid' ORDER BY created_at DESC LIMIT 1`
      );
      return ((rows as any).rows ?? rows)[0].email as string;
    };
    const countRows = async (table: string, userId: string) => {
      const r = await db.execute(sql.raw(`SELECT count(*)::int AS n FROM ${table} WHERE user_id = '${userId}'`));
      return Number(((r as any).rows ?? r)[0].n);
    };
    const USER_TABLES = [
      "sessions", "auth_accounts", "ledger_accounts", "categories", "transactions", "budget_periods", "debts",
      "debt_plans", "debt_payments", "user_subscriptions", "user_modules", "issue_reports", "insights",
      "idempotency_keys", "goals", "sinking_funds",
    ];

    it("POST /v1/demo creates a signed-in demo account with sample data", async () => {
      const started = Date.now();
      const res = await startDemo({ currency: "EUR" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ data: { ok: true } });
      expect(Date.now() - started).toBeLessThan(2000);
      expect(res.headers["x-ratelimit-limit"]).toBeDefined();
      const cookies = ([] as string[]).concat((res.headers["set-cookie"] as string | string[] | undefined) ?? []);
      expect(cookies.some((c) => /session_token=[^;]+/.test(c))).toBe(true);

      // The cookie is a real Better Auth session.
      const token = cookies.find((c) => c.includes("session_token="))!.split(";")[0]!;
      const session = await app.inject({ method: "GET", url: "/api/auth/get-session", headers: { cookie: token } });
      expect(session.json()?.user?.email).toMatch(/^demo-[0-9a-f]+@demo\.calmcoins\.invalid$/);

      const demo = as(session.json().user.email);
      const me = (await demo("GET", "/v1/users/me")).json().data;
      expect(me).toMatchObject({ isDemo: true, role: "user", baseCurrency: "EUR", paydayAnchorDay: 25, tourCompleted: false, name: "Demo user" });

      expect((await demo("GET", "/v1/accounts")).json().data.length).toBeGreaterThanOrEqual(2);
      const txs = (await demo("GET", "/v1/transactions?limit=500")).json().data;
      expect(txs.length).toBeGreaterThan(30);
      // Every sample transaction (except opening balances) lands in a category from the default taxonomy.
      expect(txs.filter((t: any) => t.note !== "Opening balance" && !t.categoryId)).toEqual([]);
      expect(txs.every((t: { currency: string }) => t.currency === "EUR")).toBe(true);
      expect((await demo("GET", "/v1/debts")).json().data).toHaveLength(2);
      expect((await demo("GET", "/v1/subscriptions")).json().data.length).toBeGreaterThanOrEqual(3);
      const period = (await demo("GET", "/v1/budget/periods/current")).json().data;
      const allocs = (await demo("GET", `/v1/budget/allocations?periodId=${period.id}`)).json().data;
      expect(allocs.length).toBeGreaterThan(5);

      // Real accounts are not demos.
      expect((await as(adminEmail)("GET", "/v1/users/me")).json().data.isDemo).toBe(false);
    });

    it("rejects unknown currencies and gives each visitor a separate demo", async () => {
      const bad = await startDemo({ currency: "XYZ" });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().error.message).toMatch(/Pick one of/);
      await startDemo();
      const a = await newestDemoEmail();
      await startDemo();
      const b = await newestDemoEmail();
      expect(a).not.toBe(b);
      expect((await as(b)("GET", "/v1/users/me")).json().data.baseCurrency).toBe("USD");
    });

    it("rate-limits demos per IP with a friendly message", async () => {
      let res;
      for (let i = 0; i < 100; i++) {
        res = await app.inject({ method: "POST", url: "/v1/demo", payload: { currency: "XYZ" }, remoteAddress: "10.9.9.9" });
        if (res.statusCode === 429) break;
      }
      expect(res!.statusCode).toBe(429);
      expect(res!.json().error.message).toMatch(/You've started a few demos already\. Please try again in .+, or create a free account\./);
    });

    it("never lets a demo account become an admin", async () => {
      await startDemo();
      const email = await newestDemoEmail();
      const me = (await as(email)("GET", "/v1/users/me")).json().data;
      const res = await as(adminEmail)("PATCH", "/v1/admin/users/role", { userId: me.id, role: "admin" });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toMatch(/Demo accounts can't be given admin rights/);
      expect((await as(email)("GET", "/v1/users/me")).json().data.role).toBe("user");
    });

    it("cleanup deletes only demo accounts older than 24 h, with every row they own", async () => {
      await startDemo();
      const oldEmail = await newestDemoEmail();
      const old = as(oldEmail);
      const oldId = (await old("GET", "/v1/users/me")).json().data.id as string;
      // Extra data a visitor could create: an issue report, a custom category with a subcategory, a transaction with an idempotency key.
      expect((await old("POST", "/v1/issues", { type: "idea", title: "Demo idea", description: "Something from the demo user." })).statusCode).toBe(201);
      const parent = (await old("POST", "/v1/categories", { name: "Hobbies", kind: "expense" })).json().data;
      expect((await old("POST", "/v1/categories", { name: "Climbing", kind: "expense", parentId: parent.id })).statusCode).toBe(201);
      const accountId = (await old("GET", "/v1/accounts")).json().data[0].id;
      const tx = await app.inject({
        method: "POST",
        url: "/v1/transactions",
        headers: { "x-user-email": oldEmail, "x-idempotency-key": `demo-${Date.now()}` },
        payload: { accountId, categoryId: parent.id, amountMinor: "-1234", currency: "USD", occurredOn: "2026-01-01" },
      });
      expect(tx.statusCode).toBeLessThan(300);

      await startDemo();
      const freshEmail = await newestDemoEmail();

      // A real user from long ago, and a look-alike address that is not on the demo domain.
      const realId = `real-${Date.now()}`;
      const lookalikeId = `lookalike-${Date.now()}`;
      await db.insert(users).values([
        { id: realId, email: `${realId}@example.com`, name: "Real", emailVerified: true },
        { id: lookalikeId, email: `${lookalikeId}@demo.calmcoins.invalid.example.com`, name: "Look-alike", emailVerified: true },
      ]);
      const longAgo = sql`now() - interval '30 hours'`;
      await db.execute(sql`UPDATE users SET created_at = ${longAgo} WHERE id IN (${oldId}, ${realId}, ${lookalikeId})`);

      const before = Object.fromEntries(await Promise.all(USER_TABLES.map(async (t) => [t, await countRows(t, oldId)])));
      expect(before["transactions"]).toBeGreaterThan(0);
      expect(before["issue_reports"]).toBe(1);
      expect(before["categories"]).toBe(2);
      expect(before["idempotency_keys"]).toBe(1);
      expect(before["sessions"]).toBe(1);

      const deleted = await cleanupDemoUsers();
      expect(deleted).toBeGreaterThanOrEqual(1);

      for (const t of USER_TABLES) expect({ table: t, n: await countRows(t, oldId) }).toEqual({ table: t, n: 0 });
      const allocs = await db.execute(
        sql`SELECT count(*)::int AS n FROM budget_allocations a LEFT JOIN budget_periods p ON p.id = a.period_id WHERE p.id IS NULL`
      );
      expect(Number(((allocs as any).rows ?? allocs)[0].n)).toBe(0);
      expect(await db.select().from(users).where(eq(users.id, oldId))).toHaveLength(0);

      // Untouched: the fresh demo, the old real user and the look-alike.
      expect((await as(freshEmail)("GET", "/v1/users/me")).statusCode).toBe(200);
      expect(await db.select().from(users).where(eq(users.id, realId))).toHaveLength(1);
      expect(await db.select().from(users).where(eq(users.id, lookalikeId))).toHaveLength(1);
      expect((await as(adminEmail)("GET", "/v1/users/me")).statusCode).toBe(200);
    });
  });

  describe("category taxonomy v2 upgrade", () => {
    it("upgrades a v1 user's copies without touching customisations, duplicating or breaking links", async () => {
      const userId = `tax-v2-${Date.now()}`;
      await db.insert(users).values({ id: userId, email: `${userId}@calmcoins.test`, name: "Tax", emailVerified: true });
      // A v1 sign-up: a copy of every v1 default.
      const ids = new Map<string, string>();
      for (const c of LEGACY_V1_DEFAULT_CATEGORIES) ids.set(c.id, crypto.randomUUID());
      const rows = LEGACY_V1_DEFAULT_CATEGORIES.map((c) => ({
        id: ids.get(c.id)!,
        userId,
        parentId: c.parentId ? ids.get(c.parentId)! : null,
        kind: c.kind,
        name: c.name,
        iconKey: c.iconKey,
        colour: c.colour,
      }));
      // Customisations: a renamed parent, a changed icon, an archived group, a category of their own.
      const r = (id: string) => rows.find((x) => x.id === ids.get(id))!;
      r("cat_exp_housing").name = "Home sweet home";
      r("cat_exp_groceries").iconKey = "emoji:🥦";
      await db.insert(categories).values(rows.filter((x) => !x.parentId));
      await db.insert(categories).values(rows.filter((x) => x.parentId));
      await db.update(categories).set({ isArchived: true }).where(eq(categories.id, ids.get("cat_exp_healthcare")!));
      const [own] = await db.insert(categories).values({ userId, kind: "expense", name: "Groceries", iconKey: "IconTag", colour: "#000000" }).returning();
      const [acc] = await db.insert(ledgerAccounts).values({ userId, name: "Main", currency: "GBP" }).returning();
      await db.insert(transactions).values({ userId, accountId: acc.id, categoryId: ids.get("cat_exp_dining_out")!, amountMinor: -1500n, currency: "GBP", note: "Pizza" });

      await upgradeCategoryTaxonomyV2(db);
      const snapshot = async () =>
        (await db.select().from(categories).where(eq(categories.userId, userId))).map((c: any) => ({ ...c, updatedAt: null }));
      const after = await snapshot();
      const byId = new Map(after.map((c: any) => [c.id, c]));
      const get = (id: string) => byId.get(ids.get(id)!) as any;

      // No duplicate kind + name; nothing deleted.
      const keys = after.map((c: any) => `${c.kind}:${c.name.toLowerCase()}`);
      expect(new Set(keys).size).toBe(keys.length);
      expect(after.length).toBeGreaterThan(150);
      for (const id of ids.values()) expect(byId.has(id)).toBe(true);

      // Un-customised copies are renamed and restyled; the renamed parent and custom icon are untouched.
      expect(get("cat_exp_dining_out")).toMatchObject({ name: "Restaurants & Takeaway", iconKey: "IconUtensils", colour: "#F97316" });
      expect(get("cat_inc_salary").name).toBe("Salary & Wages");
      expect(get("cat_exp_housing").name).toBe("Home sweet home");
      // The user's own "Groceries" blocks the rename of the old group (no duplicate) and is left alone.
      expect(get("cat_exp_groceries")).toMatchObject({ name: "Groceries & Supermarket", iconKey: "emoji:🥦" });
      expect(byId.get(own.id)).toMatchObject({ name: "Groceries", iconKey: "IconTag", colour: "#000000", parentId: null });

      // Restaurants moved to the new Food & Drinks Out group; its transaction still points at it.
      const food = after.find((c: any) => c.name === "Food & Drinks Out" && !c.parentId);
      expect(get("cat_exp_dining_out").parentId).toBe(food.id);
      const [tx] = await db.select().from(transactions).where(eq(transactions.userId, userId));
      expect(tx.categoryId).toBe(ids.get("cat_exp_dining_out"));

      // New subcategories go under the user's renamed Housing group, not a second "Housing".
      expect(after.find((c: any) => c.name === "Housing")).toBeUndefined();
      expect(after.find((c: any) => c.name === "Council & Property Tax").parentId).toBe(ids.get("cat_exp_housing"));
      // The archived Health group stays hidden, and its new subcategories are added hidden too.
      expect(get("cat_exp_healthcare")).toMatchObject({ name: "Health & Fitness", isArchived: true });
      expect(after.find((c: any) => c.name === "Dentist")).toMatchObject({ isArchived: true, parentId: ids.get("cat_exp_healthcare") });

      // Idempotent.
      await upgradeCategoryTaxonomyV2(db);
      expect(await snapshot()).toEqual(after);

      // GET shows each name once.
      await db.update(users).set({ role: "user" }).where(eq(users.id, userId));
      const visible = (await app.inject({ method: "GET", url: "/v1/categories", headers: { "x-user-email": `${userId}@calmcoins.test` } })).json().data;
      const visibleKeys = visible.map((c: any) => `${c.kind}:${c.name.toLowerCase()}`);
      expect(new Set(visibleKeys).size).toBe(visibleKeys.length);
      expect(visible.some((c: any) => c.name === "Dentist")).toBe(false);
    });
  });
  describe("money leaks", () => {
    const local = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const plusDays = (ymd: string, n: number) => {
      const d = new Date(`${ymd}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    };

    it("GET /v1/insights and /v1/dashboard return leak insights for a user's spending", async () => {
      const now = new Date();
      const today = local(now);
      // Payday ~10 days ago, so the cycle is far enough along to compare.
      const anchor = Math.min(28, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 10).getDate());
      const userId = `leaks-${Date.now()}`;
      const email = `${userId}@calmcoins.test`;
      await db.insert(users).values({
        id: userId, email, name: "Leaky", emailVerified: true, baseCurrency: "USD", paydayAnchorDay: anchor, baselineIncomeMinor: 300000n,
      });
      const [acc] = await db.insert(ledgerAccounts).values({ userId, name: "Main", currency: "USD" }).returning();
      // User-made categories (names only — matching is by name, including the parent's).
      const [food] = await db.insert(categories).values({ userId, kind: "expense", name: "Eating out", iconKey: "IconUtensils", colour: "#F97316" }).returning();
      const [delivery] = await db.insert(categories).values({ userId, kind: "expense", parentId: food.id, name: "Food Delivery", iconKey: "IconMotorbike", colour: "#F97316" }).returning();
      const [coffee] = await db.insert(categories).values({ userId, kind: "expense", parentId: food.id, name: "Coffee & Snacks", iconKey: "IconCoffee", colour: "#F97316" }).returning();
      const [fees] = await db.insert(categories).values({ userId, kind: "expense", name: "Bank Fees", iconKey: "IconLandmark", colour: "#78716C" }).returning();
      const [streaming] = await db.insert(categories).values({ userId, kind: "expense", name: "Streaming", iconKey: "IconFilm", colour: "#14B8A6" }).returning();

      // The current cycle and the three before it.
      const todayUtc = new Date(`${today}T00:00:00Z`);
      const cycles = [generatePeriod(anchor, todayUtc).start];
      for (let i = 0; i < 3; i++) cycles.unshift(generatePeriod(anchor, new Date(cycles[0]!.getTime() - 86_400_000)).start);
      const starts = cycles.map((d) => d.toISOString().slice(0, 10));
      const cur = starts[3]!;
      expect(today >= plusDays(cur, 5)).toBe(true);

      const rows: { categoryId: string | null; amountMinor: bigint; occurredOn: string; note?: string }[] = [];
      for (const s of starts) rows.push({ categoryId: null, amountMinor: 300000n, occurredOn: s, note: "Salary" });
      for (const s of starts.slice(0, 3)) {
        rows.push({ categoryId: delivery.id, amountMinor: -2000n, occurredOn: plusDays(s, 1) });
        rows.push({ categoryId: delivery.id, amountMinor: -2000n, occurredOn: plusDays(s, 4) });
        rows.push({ categoryId: fees.id, amountMinor: -495n, occurredOn: plusDays(s, 2), note: "Monthly account fee" });
      }
      for (const d of [0, 1, 2, 3, 4, 5]) rows.push({ categoryId: delivery.id, amountMinor: -2500n, occurredOn: plusDays(cur, d) });
      for (const d of [0, 1, 2, 3, 4, 5, 5, 4]) rows.push({ categoryId: coffee.id, amountMinor: -450n, occurredOn: plusDays(cur, d) });
      rows.push({ categoryId: fees.id, amountMinor: -495n, occurredOn: plusDays(cur, 2), note: "Monthly account fee" });
      await db.insert(transactions).values(
        rows.map((r) => ({ ...r, userId, accountId: acc.id, clientId: crypto.randomUUID(), currency: "USD" }))
      );
      await db.insert(userSubscriptions).values([
        { userId, name: "Streaming plus", amountMinor: 1799n, currency: "USD", frequency: "monthly", categoryId: streaming.id },
        { userId, name: "Old plan", amountMinor: 999n, currency: "USD", frequency: "monthly", status: "cancelled" },
      ]);

      const res = await app.inject({ method: "GET", url: "/v1/insights", headers: { "x-user-email": email } });
      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(Array.isArray(json.data)).toBe(true); // unchanged shape
      const leaks = json.moneyLeaks;
      expect(leaks).toMatchObject({ currency: "USD", historyCycles: 3, cycle: { start: cur } });
      const byKey = (k: string) => leaks.insights.filter((i: any) => i.ruleKey === k).map((i: any) => i.payload);

      const [creep] = byKey("leak_creeping_category");
      expect(creep).toMatchObject({ categoryId: delivery.id, categoryName: "Food Delivery", usualMinor: "4000", currentMinor: "15000", changePct: 275, amountMinor: "11000", iconKey: "IconMotorbike" });
      const small = byKey("leak_small_purchases").find((p: any) => p.group === "coffee");
      expect(small).toMatchObject({ count: 8, amountMinor: "3600", categoryName: "Coffee & Snacks", iconKey: "IconCoffee" });
      // Delivery orders are small too (≤ 2% of income) — 6 this cycle.
      expect(byKey("leak_small_purchases").find((p: any) => p.group === "food_delivery")?.count).toBe(6);
      const [fee] = byKey("leak_fees_interest");
      expect(fee).toMatchObject({ currentMinor: "495", amountMinor: "1980", categoryId: fees.id });
      expect(Number(fee.yearlyMinor)).toBeGreaterThan(4000);
      const [subs] = byKey("leak_subscriptions");
      expect(subs).toMatchObject({ yearlyMinor: "21588", count: 1 });
      expect(leaks.insights[0].ruleKey).toBe("leak_summary");
      // Delivery: max(creeping 110, small 150) + coffee 36 + fees 4.95
      expect(leaks.totalMinor).toBe(String(15000 + 3600 + 495));

      const dash = await app.inject({ method: "GET", url: "/v1/dashboard?timeframe=today", headers: { "x-user-email": email } });
      expect(dash.statusCode).toBe(200);
      expect(dash.json().data.safeToSpend).toBeDefined();
      expect(dash.json().data.moneyLeaks.totalMinor).toBe(leaks.totalMinor);
      expect(dash.json().data.moneyLeaks.insights.length).toBe(leaks.insights.length);
    });

    it("returns an empty leak report for a user with no transactions", async () => {
      const userId = `leaks-empty-${Date.now()}`;
      const email = `${userId}@calmcoins.test`;
      await db.insert(users).values({ id: userId, email, name: "New", emailVerified: true, baseCurrency: "JPY" });
      const res = await app.inject({ method: "GET", url: "/v1/insights", headers: { "x-user-email": email } });
      expect(res.statusCode).toBe(200);
      expect(res.json().moneyLeaks).toMatchObject({ currency: "JPY", totalMinor: "0", insights: [], historyCycles: 0, cycleExpenseCount: 0 });
    });

    it("the demo account shows money leaks", async () => {
      const res = await app.inject({ method: "POST", url: "/v1/demo", payload: { currency: "USD" }, remoteAddress: "10.9.7.1" });
      expect(res.statusCode).toBe(200);
      const rows = await db.execute(
        sql`SELECT email FROM users WHERE email LIKE '%@demo.calmcoins.invalid' ORDER BY created_at DESC LIMIT 1`
      );
      const email = ((rows as any).rows ?? rows)[0].email as string;
      const leaks = (await app.inject({ method: "GET", url: "/v1/dashboard", headers: { "x-user-email": email } })).json().data.moneyLeaks;
      const keys = leaks.insights.map((i: any) => i.ruleKey);
      expect(leaks.historyCycles).toBeGreaterThanOrEqual(2);
      // Fees (account fee + card interest) and subscriptions show on any day of the cycle…
      expect(keys).toContain("leak_fees_interest");
      expect(keys).toContain("leak_subscriptions");
      expect(keys).toContain("leak_summary");
      // …and once the cycle is a week old, the coffee habit and creeping delivery too.
      if (leaks.cycle.elapsedDays >= 8) {
        expect(keys).toContain("leak_small_purchases");
        expect(keys).toContain("leak_creeping_category");
        const creeping = leaks.insights.filter((i: any) => i.ruleKey === "leak_creeping_category").map((i: any) => i.payload.categoryName);
        expect(creeping).toContain("Food Delivery");
      }
    });
  });
});
