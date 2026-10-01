import { db, users, accounts as authAccounts, ledgerAccounts, categories, budgetPeriods, budgetAllocations, transactions, debts, userSubscriptions, eq, and, isNull, sql } from "./index";
import { STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import { randomUUID } from "crypto";

export async function seed() {
  console.log("🌱 Starting Monorepo Multi-User Database Seeding...");

  // Ensure table existence for PGlite embedded db
  const safeExec = async (statement: any) => {
    try {
      await db.execute(statement);
    } catch (e) {
      // Ignore if table/column already exists
    }
  };

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY,
      email text NOT NULL UNIQUE,
      name text NOT NULL,
      email_verified boolean NOT NULL DEFAULT false,
      avatar_url text,
      role text NOT NULL DEFAULT 'user',
      locale text NOT NULL DEFAULT 'en-GB',
      base_currency text NOT NULL DEFAULT 'GBP',
      payday_anchor_day integer NOT NULL DEFAULT 1,
      baseline_income_minor bigint,
      is_suspended boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS image text;
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS ledger_accounts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      currency text NOT NULL DEFAULT 'GBP',
      sort_order integer NOT NULL DEFAULT 0,
      is_archived boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS categories (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text REFERENCES users(id) ON DELETE CASCADE,
      parent_id uuid,
      kind text NOT NULL DEFAULT 'expense',
      name text NOT NULL,
      icon_key text NOT NULL DEFAULT 'tag',
      colour text NOT NULL DEFAULT '#6b7280',
      image_key text,
      sort_order integer NOT NULL DEFAULT 0,
      is_archived boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_key text;
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS budget_periods (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      start_date date NOT NULL,
      end_date date NOT NULL,
      income_actual_minor bigint,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS budget_allocations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      period_id uuid NOT NULL REFERENCES budget_periods(id) ON DELETE CASCADE,
      category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      amount_minor bigint NOT NULL DEFAULT 0,
      rollover boolean NOT NULL DEFAULT false
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      client_id uuid NOT NULL DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE CASCADE,
      category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
      amount_minor bigint NOT NULL,
      currency text NOT NULL DEFAULT 'GBP',
      occurred_on date NOT NULL DEFAULT CURRENT_DATE,
      note text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS debts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      balance_minor bigint NOT NULL,
      currency text NOT NULL DEFAULT 'GBP',
      apr numeric(7, 4) NOT NULL DEFAULT '0.0000',
      min_payment_minor bigint NOT NULL DEFAULT 0,
      opened_on date NOT NULL DEFAULT CURRENT_DATE,
      is_settled boolean NOT NULL DEFAULT false,
      settled_on date,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS user_subscriptions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      amount_minor bigint NOT NULL,
      currency text NOT NULL DEFAULT 'GBP',
      frequency text NOT NULL DEFAULT 'monthly',
      billing_day integer NOT NULL DEFAULT 1,
      category_id uuid,
      account_id uuid,
      status text NOT NULL DEFAULT 'active',
      next_billing_date date,
      auto_log boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan text NOT NULL DEFAULT 'free',
      status text NOT NULL DEFAULT 'active',
      stripe_customer_id text,
      stripe_subscription_id text,
      stripe_price_id text,
      stripe_payment_id text,
      current_period_start timestamptz,
      current_period_end timestamptz,
      cancel_at_period_end boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS user_modules (
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_key text NOT NULL,
      is_enabled boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, module_key)
    );
  `);

  await safeExec(sql`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
  `);

  await safeExec(sql`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS image text;
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS sessions (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token text NOT NULL UNIQUE,
      expires_at timestamptz NOT NULL,
      ip_address text,
      user_agent text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS auth_accounts (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id text NOT NULL,
      provider_id text NOT NULL,
      access_token text,
      refresh_token text,
      id_token text,
      access_token_expires_at timestamptz,
      refresh_token_expires_at timestamptz,
      scope text,
      expires_at timestamptz,
      password text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await safeExec(sql`
    CREATE TABLE IF NOT EXISTS verifications (
      id text PRIMARY KEY,
      identifier text NOT NULL,
      value text NOT NULL,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  // ==========================================
  // SEED SYSTEM DEFAULT CATEGORIES & SUBCATEGORIES (userId: null)
  // ==========================================
  const systemCategoriesInDb = await db.select().from(categories).where(isNull(categories.userId));
  if (systemCategoriesInDb.length === 0) {
    console.log("📦 Seeding System Default Categories & Subcategories...");
    
    const idMap = new Map<string, string>(); // static id -> database uuid

    // First seed top-level categories (parentId === null)
    const topLevelDefs = STATIC_DEFAULT_CATEGORIES.filter((c) => !c.parentId);
    for (const cat of topLevelDefs) {
      const catUuid = randomUUID();
      idMap.set(cat.id, catUuid);
      await db.insert(categories).values({
        id: catUuid,
        userId: null,
        parentId: null,
        kind: cat.kind,
        name: cat.name,
        iconKey: cat.iconKey,
        colour: cat.colour,
        sortOrder: 0,
      });
    }

    // Next seed subcategories (parentId !== null)
    const subDefs = STATIC_DEFAULT_CATEGORIES.filter((c) => c.parentId);
    for (const sub of subDefs) {
      const parentUuid = idMap.get(sub.parentId!);
      if (parentUuid) {
        const subUuid = randomUUID();
        idMap.set(sub.id, subUuid);
        await db.insert(categories).values({
          id: subUuid,
          userId: null,
          parentId: parentUuid,
          kind: sub.kind,
          name: sub.name,
          iconKey: sub.iconKey,
          colour: sub.colour,
          sortOrder: 0,
        });
      }
    }
    console.log(`✓ Seeded ${idMap.size} System Default Categories & Subcategories`);
  }

  // ==========================================
  // SINGLE USER SEED: Super Admin User (admin@ledger.com)
  // ==========================================
  let [adminUser] = await db.select().from(users).where(eq(users.email, "admin@ledger.com"));
  if (!adminUser) {
    [adminUser] = await db.insert(users).values({
      id: randomUUID(),
      email: "admin@ledger.com",
      name: "System Administrator",
      baseCurrency: "USD",
      paydayAnchorDay: 1,
      baselineIncomeMinor: 650000n, // $6,500.00
      role: "super_admin",
    }).returning();
    console.log("✓ Created Super Admin User: admin@ledger.com");
  } else if (adminUser.role !== "super_admin") {
    await db.update(users).set({ role: "super_admin" }).where(eq(users.id, adminUser.id));
    adminUser.role = "super_admin" as any;
  }

  // Remove any non-admin users so ONLY Super Admin exists in the database
  const extraUsers = await db.select().from(users).where(sql`email != 'admin@ledger.com'`);
  for (const u of extraUsers) {
    await db.delete(users).where(eq(users.id, u.id));
    console.log(`🧹 Purged user: ${u.email}`);
  }

  // Ensure password credential exists for Super Admin (password123)
  const defaultPasswordHash = "f21a761f09c7075eb976679dc97979e1:4e028091e46dd28e92b2bc1b9e8d0c76c8a6720834fe2bb8fc775bde84adcc736566c8a3c30509c49bd578e5b3ec5830350f246bfa795f67c7d82df73c8729c5";
  const ensurePasswordAccount = async (user: any) => {
    const existing = await db
      .select()
      .from(authAccounts)
      .where(and(eq(authAccounts.userId, user.id), eq(authAccounts.providerId, "credential")));
    if (existing.length === 0) {
      await db.insert(authAccounts).values({
        id: randomUUID(),
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: defaultPasswordHash,
      });
    }
  };

  if (adminUser) await ensurePasswordAccount(adminUser);

  // Seed Data Generator Helper
  const seedUserData = async (
    user: any,
    accountDefs: Array<{ name: string; currency: string }>,
    catDefs: Array<{ name: string; kind: "income" | "expense"; colour: string }>,
    txDefs: Array<{ accountIdx: number; catName: string; amountMinor: bigint; occurredOn: string; note: string; currency: string }>,
    debtDefs: Array<{ name: string; balanceMinor: bigint; apr: string; minPaymentMinor: bigint; currency: string }>,
    subDefs: Array<{ name: string; amountMinor: bigint; currency: string; billingDay: number }>
  ) => {
    // Standard Account Envelopes
    let existingAccounts = await db.select().from(ledgerAccounts).where(eq(ledgerAccounts.userId, user.id));
    if (existingAccounts.length === 0) {
      existingAccounts = await db.insert(ledgerAccounts).values(
        accountDefs.map((a, idx) => ({ userId: user.id, name: a.name, currency: a.currency, sortOrder: idx + 1 }))
      ).returning();
    }

    // User-customized or user-owned categories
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

  // Seed Super Admin User Financial Data & Standard Account Envelopes (USD)
  await seedUserData(
    adminUser,
    [
      { name: "Checking Account", currency: "USD" },
      { name: "Emergency Savings", currency: "USD" },
      { name: "Credit Line", currency: "USD" },
      { name: "Cash Wallet", currency: "USD" },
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
      { accountIdx: 2, catName: "SaaS Tools", amountMinor: -28000n, occurredOn: "2026-09-12", note: "Enterprise License Renewal", currency: "USD" },
    ],
    [{ name: "Corporate Credit Line", balanceMinor: 500000n, apr: "14.5", minPaymentMinor: 15000n, currency: "USD" }],
    [
      { name: "AWS Cloud Host", amountMinor: 14900n, currency: "USD", billingDay: 5 },
      { name: "GitHub Enterprise", amountMinor: 4200n, currency: "USD", billingDay: 12 },
    ]
  );

  console.log("🎉 Single Super Admin User Seeding Complete! (admin@ledger.com)");
}

// Auto-run if executed directly via CLI
if (process.argv[1]?.endsWith("seed.js") || process.argv[1]?.endsWith("seed.ts")) {
  seed()
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Seeding failed:", err);
      process.exit(1);
    });
}
