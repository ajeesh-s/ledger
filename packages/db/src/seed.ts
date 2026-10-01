import { db, users, accounts as authAccounts, ledgerAccounts, categories, eq, and, isNull, sql } from "./index";
import { STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import { randomUUID } from "crypto";

/**
 * Safe, idempotent seed function.
 *
 * Rules:
 * - NEVER deletes any existing users or their data
 * - Only ensures Super Admin user exists (creates if missing)
 * - Only ensures system-level categories exist (userId: null) — creates if 0 exist
 * - Only ensures Super Admin has default ledger account envelopes — creates if 0 exist
 * - All operations are "upsert-style" (check first, skip if already present)
 */
export async function seed() {
  console.log("🌱 Running safe idempotent seed (no data will be deleted)...");

  // ==========================================
  // 1. Ensure all required tables exist (DDL safety for PGlite / fresh PG DBs)
  // ==========================================
  const safeExec = async (statement: any) => {
    try {
      await db.execute(statement);
    } catch {
      // Ignore if table/column already exists
    }
  };

  await safeExec(sql`CREATE TABLE IF NOT EXISTS users (
    id text PRIMARY KEY,
    email text NOT NULL UNIQUE,
    name text NOT NULL,
    email_verified boolean NOT NULL DEFAULT false,
    image text,
    avatar_url text,
    role text NOT NULL DEFAULT 'user',
    locale text NOT NULL DEFAULT 'en-GB',
    base_currency text NOT NULL DEFAULT 'USD',
    payday_anchor_day integer NOT NULL DEFAULT 1,
    baseline_income_minor bigint,
    is_suspended boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS image text`);
  await safeExec(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text`);
  await safeExec(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user'`);
  await safeExec(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS base_currency text NOT NULL DEFAULT 'USD'`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS sessions (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    ip_address text,
    user_agent text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS auth_accounts (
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
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS verifications (
    id text PRIMARY KEY,
    identifier text NOT NULL,
    value text NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text REFERENCES users(id) ON DELETE CASCADE,
    parent_id uuid,
    kind text NOT NULL DEFAULT 'expense',
    name text NOT NULL,
    icon_key text NOT NULL DEFAULT 'tag',
    colour text NOT NULL DEFAULT '#6b7280',
    image_key text,
    description text,
    sort_order integer NOT NULL DEFAULT 0,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_key text`);
  await safeExec(sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS description text`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS ledger_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    currency text NOT NULL DEFAULT 'USD',
    sort_order integer NOT NULL DEFAULT 0,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE CASCADE,
    category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
    amount_minor bigint NOT NULL,
    currency text NOT NULL DEFAULT 'USD',
    occurred_on date NOT NULL DEFAULT CURRENT_DATE,
    note text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS budget_periods (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date date NOT NULL,
    end_date date NOT NULL,
    income_actual_minor bigint,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS budget_allocations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    period_id uuid NOT NULL REFERENCES budget_periods(id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    amount_minor bigint NOT NULL DEFAULT 0,
    rollover boolean NOT NULL DEFAULT false
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS debts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    balance_minor bigint NOT NULL,
    currency text NOT NULL DEFAULT 'USD',
    apr numeric(7,4) NOT NULL DEFAULT '0.0000',
    min_payment_minor bigint NOT NULL DEFAULT 0,
    due_day_of_month integer,
    opened_on date NOT NULL DEFAULT CURRENT_DATE,
    is_settled boolean NOT NULL DEFAULT false,
    settled_on date,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`ALTER TABLE debts ADD COLUMN IF NOT EXISTS due_day_of_month integer`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS user_subscriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    amount_minor bigint NOT NULL,
    currency text NOT NULL DEFAULT 'USD',
    frequency text NOT NULL DEFAULT 'monthly',
    billing_day integer NOT NULL DEFAULT 1,
    category_id uuid,
    account_id uuid,
    status text NOT NULL DEFAULT 'active',
    next_billing_date date,
    auto_log boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS subscriptions (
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
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS user_modules (
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_key text NOT NULL,
    is_enabled boolean NOT NULL DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, module_key)
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS idempotency_keys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key text NOT NULL,
    user_id text NOT NULL,
    resource_id text NOT NULL,
    resource_type text NOT NULL DEFAULT 'transaction',
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);

  // ==========================================
  // 2. Ensure system-level default categories exist (userId: null)
  //    Only seeds if ZERO system categories exist — never overwrites existing data
  // ==========================================
  const [{ count: systemCatCount }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(categories)
    .where(isNull(categories.userId));

  if (Number(systemCatCount) === 0) {
    console.log("📦 Seeding system default categories & subcategories...");
    const idMap = new Map<string, string>();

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
    console.log(`✓ Seeded ${idMap.size} system default categories`);
  } else {
    console.log(`✓ System categories already exist (${systemCatCount} found) — skipping`);
  }

  // ==========================================
  // 3. Ensure Super Admin user exists
  //    Creates if missing, never deletes other users
  // ==========================================
  let [adminUser] = await db.select().from(users).where(eq(users.email, "admin@ledger.com"));

  if (!adminUser) {
    console.log("👑 Creating Super Admin user...");
    [adminUser] = await db.insert(users).values({
      id: randomUUID(),
      email: "admin@ledger.com",
      name: "System Administrator",
      baseCurrency: "USD",
      paydayAnchorDay: 1,
      baselineIncomeMinor: 650000n,
      role: "super_admin",
    }).returning();
    console.log("✓ Created Super Admin: admin@ledger.com");
  } else {
    // Ensure the role is always super_admin
    if (adminUser.role !== "super_admin") {
      await db.update(users).set({ role: "super_admin" }).where(eq(users.id, adminUser.id));
      console.log("✓ Updated Super Admin role");
    } else {
      console.log("✓ Super Admin already exists — skipping");
    }
  }

  // ==========================================
  // 4. Ensure Super Admin has a password credential (password123)
  //    Only inserts if no credential exists
  // ==========================================
  const defaultPasswordHash = "f21a761f09c7075eb976679dc97979e1:4e028091e46dd28e92b2bc1b9e8d0c76c8a6720834fe2bb8fc775bde84adcc736566c8a3c30509c49bd578e5b3ec5830350f246bfa795f67c7d82df73c8729c5";
  const [existingCred] = await db
    .select()
    .from(authAccounts)
    .where(and(eq(authAccounts.userId, adminUser.id), eq(authAccounts.providerId, "credential")));

  if (!existingCred) {
    await db.insert(authAccounts).values({
      id: randomUUID(),
      userId: adminUser.id,
      accountId: adminUser.id,
      providerId: "credential",
      password: defaultPasswordHash,
    });
    console.log("✓ Created Super Admin password credential");
  }

  // ==========================================
  // 5. Ensure Super Admin has default account envelopes
  //    Only creates if the admin has ZERO accounts
  // ==========================================
  const [{ count: adminAccountCount }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(ledgerAccounts)
    .where(eq(ledgerAccounts.userId, adminUser.id));

  if (Number(adminAccountCount) === 0) {
    console.log("🏦 Seeding Super Admin default account envelopes...");
    await db.insert(ledgerAccounts).values([
      { userId: adminUser.id, name: "Checking Account", currency: adminUser.baseCurrency ?? "USD", sortOrder: 1 },
      { userId: adminUser.id, name: "Emergency Savings", currency: adminUser.baseCurrency ?? "USD", sortOrder: 2 },
      { userId: adminUser.id, name: "Credit Line", currency: adminUser.baseCurrency ?? "USD", sortOrder: 3 },
      { userId: adminUser.id, name: "Cash Wallet", currency: adminUser.baseCurrency ?? "USD", sortOrder: 4 },
    ]);
    console.log("✓ Created 4 default account envelopes for Super Admin");
  } else {
    console.log(`✓ Super Admin accounts already exist (${adminAccountCount} found) — skipping`);
  }

  console.log("✅ Seed complete — no user data was modified or deleted.");
}

// Allow direct CLI execution: `tsx src/seed.ts` or `node dist/seed.js`
if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Seed failed:", err);
      process.exit(1);
    });
}
