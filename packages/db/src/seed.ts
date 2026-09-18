// packages/db/src/seed.ts — Monorepo Database Seed Script for Multi-User Testing

import { db, users, ledgerAccounts, categories, budgetPeriods, budgetAllocations, transactions, debts, userSubscriptions, eq, sql } from "./index.js";
import { randomUUID } from "crypto";

export async function seed() {
  console.log("🌱 Starting Monorepo Multi-User Database Seeding...");

  // Ensure table existence for PGlite embedded db
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS user_subscriptions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      amount_minor bigint NOT NULL,
      currency text NOT NULL DEFAULT 'GBP',
      frequency text NOT NULL DEFAULT 'monthly',
      billing_day integer NOT NULL DEFAULT 1,
      category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
      account_id uuid REFERENCES ledger_accounts(id) ON DELETE SET NULL,
      status text NOT NULL DEFAULT 'active',
      next_billing_date date,
      auto_log boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  // Ensure role column exists in users
  await db.execute(sql`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
  `);

  // ==========================================
  // USER 1: Admin User (admin@ledger.com - USD)
  // ==========================================
  let [adminUser] = await db.select().from(users).where(eq(users.email, "admin@ledger.com"));
  if (!adminUser) {
    [adminUser] = await db.insert(users).values({
      email: "admin@ledger.com",
      name: "System Administrator",
      baseCurrency: "USD",
      paydayAnchorDay: 1,
      baselineIncomeMinor: 650000n, // $6,500.00
      role: "admin",
    }).returning();
    console.log("✓ Created Admin User: admin@ledger.com");
  }

  // ==========================================
  // USER 2: Normal User 1 (alex@ledger.com - EUR)
  // ==========================================
  let [alexUser] = await db.select().from(users).where(eq(users.email, "alex@ledger.com"));
  if (!alexUser) {
    [alexUser] = await db.insert(users).values({
      email: "alex@ledger.com",
      name: "Alex Johnson (Tech Lead)",
      baseCurrency: "EUR",
      paydayAnchorDay: 25,
      baselineIncomeMinor: 420000n, // €4,200.00
      role: "user",
    }).returning();
    console.log("✓ Created Normal User 1: alex@ledger.com");
  }

  // ==========================================
  // USER 3: Normal User 2 (demo@ledger.com - GBP)
  // ==========================================
  let [demoUser] = await db.select().from(users).where(eq(users.email, "demo@ledger.com"));
  if (!demoUser) {
    [demoUser] = await db.insert(users).values({
      email: "demo@ledger.com",
      name: "Demo User (Sarah)",
      baseCurrency: "GBP",
      paydayAnchorDay: 1,
      baselineIncomeMinor: 350000n, // £3,500.00
      role: "user",
    }).returning();
    console.log("✓ Created Normal User 2: demo@ledger.com");
  }

  // Seed Data Generator Helper
  const seedUserData = async (
    user: any,
    accountDefs: Array<{ name: string; currency: string }>,
    catDefs: Array<{ name: string; kind: "income" | "expense"; colour: string }>,
    txDefs: Array<{ accountIdx: number; catName: string; amountMinor: bigint; occurredOn: string; note: string; currency: string }>,
    debtDefs: Array<{ name: string; balanceMinor: bigint; apr: string; minPaymentMinor: bigint; currency: string }>,
    subDefs: Array<{ name: string; amountMinor: bigint; currency: string; billingDay: number }>
  ) => {
    // Accounts
    let existingAccounts = await db.select().from(ledgerAccounts).where(eq(ledgerAccounts.userId, user.id));
    if (existingAccounts.length === 0) {
      existingAccounts = await db.insert(ledgerAccounts).values(
        accountDefs.map((a, idx) => ({ userId: user.id, name: a.name, currency: a.currency, sortOrder: idx + 1 }))
      ).returning();
    }

    // Categories
    let existingCategories = await db.select().from(categories).where(eq(categories.userId, user.id));
    if (existingCategories.length === 0) {
      existingCategories = await db.insert(categories).values(
        catDefs.map((c) => ({ userId: user.id, name: c.name, kind: c.kind, colour: c.colour }))
      ).returning();
    }
    const catMap = new Map<string, any>(existingCategories.map((c: any) => [c.name, c]));

    // Budget Periods
    let existingPeriods = await db.select().from(budgetPeriods).where(eq(budgetPeriods.userId, user.id));
    if (existingPeriods.length === 0) {
      existingPeriods = await db.insert(budgetPeriods).values([
        { userId: user.id, startDate: "2026-08-01", endDate: "2026-08-31" },
        { userId: user.id, startDate: "2026-09-01", endDate: "2026-09-30" },
        { userId: user.id, startDate: "2026-10-01", endDate: "2026-10-31" },
      ]).returning();
    }

    // Budget Allocations
    for (const period of existingPeriods) {
      const periodAllocations = await db.select().from(budgetAllocations).where(eq(budgetAllocations.periodId, period.id));
      if (periodAllocations.length === 0) {
        const expenseCats = existingCategories.filter((c: any) => c.kind === "expense");
        if (expenseCats.length > 0) {
          await db.insert(budgetAllocations).values(
            expenseCats.slice(0, 3).map((c: any) => ({
              periodId: period.id,
              categoryId: c.id,
              amountMinor: 30000n,
            }))
          );
        }
      }
    }

    // Transactions
    const existingTx = await db.select().from(transactions).where(eq(transactions.userId, user.id));
    if (existingTx.length === 0) {
      const defaultAccount = existingAccounts[0];
      await db.insert(transactions).values(
        txDefs.map((t) => ({
          userId: user.id,
          accountId: (existingAccounts[t.accountIdx] as any)?.id ?? (defaultAccount as any).id,
          categoryId: catMap.get(t.catName)?.id,
          amountMinor: t.amountMinor,
          occurredOn: t.occurredOn,
          note: t.note,
          currency: t.currency,
          clientId: randomUUID(),
        }))
      );
    }

    // Debts
    const existingDebts = await db.select().from(debts).where(eq(debts.userId, user.id));
    if (existingDebts.length === 0 && debtDefs.length > 0) {
      await db.insert(debts).values(
        debtDefs.map((d) => ({
          userId: user.id,
          name: d.name,
          balanceMinor: d.balanceMinor,
          apr: d.apr,
          minPaymentMinor: d.minPaymentMinor,
          currency: d.currency,
          openedOn: "2025-01-15",
          isSettled: false,
        }))
      );
    }

    // Subscriptions
    const existingSubs = await db.select().from(userSubscriptions).where(eq(userSubscriptions.userId, user.id));
    if (existingSubs.length === 0 && subDefs.length > 0) {
      await db.insert(userSubscriptions).values(
        subDefs.map((s) => ({
          userId: user.id,
          name: s.name,
          amountMinor: s.amountMinor,
          currency: s.currency,
          frequency: "monthly",
          billingDay: s.billingDay,
          status: "active",
          autoLog: true,
        }))
      );
    }
  };

  // Seed Admin User Data (USD)
  await seedUserData(
    adminUser,
    [
      { name: "Executive Treasury", currency: "USD" },
      { name: "Corporate Reserve Card", currency: "USD" },
    ],
    [
      { name: "Enterprise Salary", kind: "income", colour: "#10B981" },
      { name: "Consulting Fee", kind: "income", colour: "#06B6D4" },
      { name: "Cloud Server Hosting", kind: "expense", colour: "#EF4444" },
      { name: "Office Supplies", kind: "expense", colour: "#F59E0B" },
      { name: "SaaS Tools", kind: "expense", colour: "#6366F1" },
    ],
    [
      { accountIdx: 0, catName: "Enterprise Salary", amountMinor: 650000n, occurredOn: "2026-09-01", note: "Monthly Executive Compensation", currency: "USD" },
      { accountIdx: 0, catName: "Consulting Fee", amountMinor: 120000n, occurredOn: "2026-09-10", note: "Client Advisory Retainer", currency: "USD" },
      { accountIdx: 0, catName: "Cloud Server Hosting", amountMinor: -45000n, occurredOn: "2026-09-05", note: "AWS Server Infrastructure", currency: "USD" },
      { accountIdx: 1, catName: "SaaS Tools", amountMinor: -28000n, occurredOn: "2026-09-12", note: "Enterprise License Renewal", currency: "USD" },
    ],
    [{ name: "Corporate Credit Line", balanceMinor: 500000n, apr: "14.5", minPaymentMinor: 15000n, currency: "USD" }],
    [
      { name: "AWS Cloud Host", amountMinor: 14900n, currency: "USD", billingDay: 5 },
      { name: "GitHub Enterprise", amountMinor: 4200n, currency: "USD", billingDay: 12 },
    ]
  );

  // Seed Alex User Data (EUR)
  await seedUserData(
    alexUser,
    [
      { name: "Euro Primary Account", currency: "EUR" },
      { name: "European Savings Vault", currency: "EUR" },
    ],
    [
      { name: "Tech Lead Salary", kind: "income", colour: "#10B981" },
      { name: "European Rent", kind: "expense", colour: "#EF4444" },
      { name: "Organic Supermarket", kind: "expense", colour: "#F59E0B" },
      { name: "Gym & Fitness", kind: "expense", colour: "#8B5CF6" },
    ],
    [
      { accountIdx: 0, catName: "Tech Lead Salary", amountMinor: 420000n, occurredOn: "2026-09-25", note: "Monthly Tech Lead Payroll", currency: "EUR" },
      { accountIdx: 0, catName: "European Rent", amountMinor: -135000n, occurredOn: "2026-09-02", note: "Berlin Apartment Rental", currency: "EUR" },
      { accountIdx: 0, catName: "Organic Supermarket", amountMinor: -22000n, occurredOn: "2026-09-08", note: "Bio Markt Groceries", currency: "EUR" },
      { accountIdx: 0, catName: "Gym & Fitness", amountMinor: -4500n, occurredOn: "2026-09-14", note: "Urban Sports Club", currency: "EUR" },
    ],
    [{ name: "Auto Loan (EV)", balanceMinor: 820000n, apr: "4.9", minPaymentMinor: 22000n, currency: "EUR" }],
    [
      { name: "Apple One Premier", amountMinor: 3295n, currency: "EUR", billingDay: 18 },
      { name: "Urban Sports Club", amountMinor: 5000n, currency: "EUR", billingDay: 14 },
    ]
  );

  // Seed Demo User Data (GBP)
  await seedUserData(
    demoUser,
    [
      { name: "Main Checking Account", currency: "GBP" },
      { name: "Everyday Cash", currency: "GBP" },
    ],
    [
      { name: "Salary Income", kind: "income", colour: "#10B981" },
      { name: "Rent & Housing", kind: "expense", colour: "#EF4444" },
      { name: "Groceries", kind: "expense", colour: "#F59E0B" },
      { name: "Entertainment & Subs", kind: "expense", colour: "#6366F1" },
    ],
    [
      { accountIdx: 0, catName: "Salary Income", amountMinor: 350000n, occurredOn: "2026-09-01", note: "Monthly Salary Deposit", currency: "GBP" },
      { accountIdx: 0, catName: "Rent & Housing", amountMinor: -120000n, occurredOn: "2026-09-02", note: "Monthly Rent Transfer", currency: "GBP" },
      { accountIdx: 0, catName: "Groceries", amountMinor: -9520n, occurredOn: "2026-09-06", note: "Sainsburys Supermarket", currency: "GBP" },
      { accountIdx: 0, catName: "Entertainment & Subs", amountMinor: -1599n, occurredOn: "2026-09-15", note: "Netflix Subscription", currency: "GBP" },
    ],
    [{ name: "Barclaycard Platinum", balanceMinor: 240000n, apr: "21.9", minPaymentMinor: 6000n, currency: "GBP" }],
    [
      { name: "Netflix Premium", amountMinor: 1599n, currency: "GBP", billingDay: 15 },
      { name: "Spotify Family", amountMinor: 999n, currency: "GBP", billingDay: 1 },
    ]
  );

  console.log("🎉 Monorepo Multi-User Seeding Complete! (Admin, User 1 Alex, User 2 Demo)");
}

// Auto-run if executed directly via CLI
if (process.argv[1]?.endsWith("seed.js") || process.argv[1]?.endsWith("seed.ts")) {
  seed().catch((err) => {
    console.error("❌ Seeding failed:", err);
    process.exit(1);
  });
}
