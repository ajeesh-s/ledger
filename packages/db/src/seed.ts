// packages/db/src/seed.ts — Monorepo Database Seed Script

import { db, users, ledgerAccounts, categories, budgetPeriods, budgetAllocations, transactions, debts, userSubscriptions, eq, sql } from "./index.js";
import { randomUUID } from "crypto";

export async function seed() {
  console.log("🌱 Starting Database Seeding...");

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

  // 1. Create or ensure Demo User
  let [demoUser] = await db.select().from(users).where(eq(users.email, "demo@ledger.com"));

  if (!demoUser) {
    [demoUser] = await db
      .insert(users)
      .values({
        email: "demo@ledger.com",
        name: "Demo User",
        baseCurrency: "GBP",
        paydayAnchorDay: 1,
        baselineIncomeMinor: 350000n, // £3,500.00 monthly baseline income
      })
      .returning();
    console.log("✓ Created demo user:", demoUser!.email);
  } else {
    await db
      .update(users)
      .set({ baselineIncomeMinor: 350000n, paydayAnchorDay: 1 })
      .where(eq(users.id, demoUser.id));
    console.log("✓ Updated demo user:", demoUser.email);
  }

  const userId = demoUser!.id;

  // 2. Create Account Labels (ledgerAccounts)
  let existingAccounts = await db.select().from(ledgerAccounts).where(eq(ledgerAccounts.userId, userId));
  if (existingAccounts.length === 0) {
    existingAccounts = await db
      .insert(ledgerAccounts)
      .values([
        { userId, name: "Main Checking Account", currency: "GBP", sortOrder: 1 },
        { userId, name: "Everyday Cash", currency: "GBP", sortOrder: 2 },
        { userId, name: "High Yield Savings", currency: "GBP", sortOrder: 3 },
      ])
      .returning();
    console.log(`✓ Created ${existingAccounts.length} account labels`);
  }

  const checkingAccountId = existingAccounts[0]?.id ?? null;

  // 3. Create Categories
  let existingCategories = await db.select().from(categories).where(eq(categories.userId, userId));
  if (existingCategories.length === 0) {
    existingCategories = await db
      .insert(categories)
      .values([
        { userId, name: "Salary Income", kind: "income", colour: "#10B981" },
        { userId, name: "Freelance / Extra", kind: "income", colour: "#06B6D4" },
        { userId, name: "Rent & Housing", kind: "expense", colour: "#EF4444" },
        { userId, name: "Groceries", kind: "expense", colour: "#F59E0B" },
        { userId, name: "Dining & Social", kind: "expense", colour: "#EC4899" },
        { userId, name: "Utilities & Bills", kind: "expense", colour: "#8B5CF6" },
        { userId, name: "Entertainment & Subs", kind: "expense", colour: "#6366F1" },
        { userId, name: "Transportation", kind: "expense", colour: "#3B82F6" },
      ])
      .returning();
    console.log(`✓ Created ${existingCategories.length} spending categories`);
  }

  const catMap = new Map(existingCategories.map((c) => [c.name, c]));

  // 4. Create Budget Periods (2+ months)
  let existingPeriods = await db.select().from(budgetPeriods).where(eq(budgetPeriods.userId, userId));
  if (existingPeriods.length === 0) {
    existingPeriods = await db
      .insert(budgetPeriods)
      .values([
        { userId, startDate: "2026-08-01", endDate: "2026-08-31" },
        { userId, startDate: "2026-09-01", endDate: "2026-09-30" },
        { userId, startDate: "2026-10-01", endDate: "2026-10-31" },
      ])
      .returning();
    console.log(`✓ Created ${existingPeriods.length} budget periods`);
  }

  // 5. Create Budget Allocations for current & past periods
  for (const period of existingPeriods) {
    const periodAllocations = await db
      .select()
      .from(budgetAllocations)
      .where(eq(budgetAllocations.periodId, period.id));

    if (periodAllocations.length === 0 && catMap.has("Rent & Housing")) {
      await db.insert(budgetAllocations).values([
        { periodId: period.id, categoryId: catMap.get("Rent & Housing")!.id, amountMinor: 120000n }, // £1,200
        { periodId: period.id, categoryId: catMap.get("Groceries")!.id, amountMinor: 40000n },      // £400
        { periodId: period.id, categoryId: catMap.get("Dining & Social")!.id, amountMinor: 25000n }, // £250
        { periodId: period.id, categoryId: catMap.get("Utilities & Bills")!.id, amountMinor: 18000n }, // £180
        { periodId: period.id, categoryId: catMap.get("Entertainment & Subs")!.id, amountMinor: 15000n }, // £150
      ]);
    }
  }
  console.log("✓ Created budget allocations for each period");

  // 6. Create 2+ Months of Transactions
  if (checkingAccountId) {
    const existingTx = await db.select().from(transactions).where(eq(transactions.userId, userId));
    if (existingTx.length === 0) {
      const sampleTx = [
        // August 2026
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Salary Income")?.id, amountMinor: 350000n, occurredOn: "2026-08-01", note: "Monthly Salary Deposit", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Rent & Housing")?.id, amountMinor: -120000n, occurredOn: "2026-08-02", note: "Monthly Rent Transfer", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Groceries")?.id, amountMinor: -9520n, occurredOn: "2026-08-05", note: "Sainsburys Supermarket", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Entertainment & Subs")?.id, amountMinor: -1599n, occurredOn: "2026-08-15", note: "Netflix Subscription", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Utilities & Bills")?.id, amountMinor: -17500n, occurredOn: "2026-08-18", note: "British Gas Utility Bill", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Dining & Social")?.id, amountMinor: -4500n, occurredOn: "2026-08-22", note: "Dinner at Bistro", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Groceries")?.id, amountMinor: -8240n, occurredOn: "2026-08-25", note: "Tesco Express", currency: "GBP", clientId: randomUUID() },

        // September 2026
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Salary Income")?.id, amountMinor: 350000n, occurredOn: "2026-09-01", note: "Monthly Salary Deposit", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Freelance / Extra")?.id, amountMinor: 45000n, occurredOn: "2026-09-04", note: "Freelance Project Payment", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Rent & Housing")?.id, amountMinor: -120000n, occurredOn: "2026-09-02", note: "Monthly Rent Transfer", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Groceries")?.id, amountMinor: -10250n, occurredOn: "2026-09-06", note: "Waitrose Food Shop", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Entertainment & Subs")?.id, amountMinor: -1599n, occurredOn: "2026-09-15", note: "Netflix Subscription", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Entertainment & Subs")?.id, amountMinor: -999n, occurredOn: "2026-09-01", note: "Spotify Premium", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Utilities & Bills")?.id, amountMinor: -18200n, occurredOn: "2026-09-19", note: "Octopus Energy Bill", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Dining & Social")?.id, amountMinor: -6400n, occurredOn: "2026-09-24", note: "Weekend Drinks", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Groceries")?.id, amountMinor: -9430n, occurredOn: "2026-09-28", note: "Sainsburys Supermarket", currency: "GBP", clientId: randomUUID() },

        // October 2026
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Salary Income")?.id, amountMinor: 350000n, occurredOn: "2026-10-01", note: "Monthly Salary Deposit", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Rent & Housing")?.id, amountMinor: -120000n, occurredOn: "2026-10-02", note: "Monthly Rent Transfer", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Groceries")?.id, amountMinor: -9100n, occurredOn: "2026-10-05", note: "Local Organic Market", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Entertainment & Subs")?.id, amountMinor: -1599n, occurredOn: "2026-10-15", note: "Netflix Subscription", currency: "GBP", clientId: randomUUID() },
        { userId, accountId: checkingAccountId, categoryId: catMap.get("Entertainment & Subs")?.id, amountMinor: -999n, occurredOn: "2026-10-01", note: "Spotify Premium", currency: "GBP", clientId: randomUUID() },
      ];

      await db.insert(transactions).values(sampleTx);
      console.log(`✓ Seeded ${sampleTx.length} transactions across 3 months`);
    }
  }

  // 7. Seed Debts
  const existingDebts = await db.select().from(debts).where(eq(debts.userId, userId));
  if (existingDebts.length === 0) {
    await db.insert(debts).values([
      { userId, name: "Barclaycard Platinum", balanceMinor: 240000n, apr: "21.9", minPaymentMinor: 6000n, currency: "GBP", openedOn: "2024-03-15", isSettled: false },
      { userId, name: "Student Loan (Plan 2)", balanceMinor: 850000n, apr: "5.5", minPaymentMinor: 12000n, currency: "GBP", openedOn: "2021-09-01", isSettled: false },
    ]);
    console.log("✓ Seeded active debts");
  }

  // 8. Seed Subscriptions
  const existingSubs = await db.select().from(userSubscriptions).where(eq(userSubscriptions.userId, userId));
  if (existingSubs.length === 0) {
    await db.insert(userSubscriptions).values([
      { userId, name: "Netflix Premium", amountMinor: 1599n, currency: "GBP", frequency: "monthly", billingDay: 15, status: "active", autoLog: true },
      { userId, name: "Spotify Family", amountMinor: 999n, currency: "GBP", frequency: "monthly", billingDay: 1, status: "active", autoLog: true },
      { userId, name: "PureGym Membership", amountMinor: 3500n, currency: "GBP", frequency: "monthly", billingDay: 5, status: "active", autoLog: false },
    ]);
    console.log("✓ Seeded user subscriptions");
  }

  console.log("🎉 Database seeding completed successfully!");
}

// Auto-run if executed directly via CLI
if (process.argv[1]?.endsWith("seed.js") || process.argv[1]?.endsWith("seed.ts")) {
  seed().catch((err) => {
    console.error("❌ Seeding failed:", err);
    process.exit(1);
  });
}
