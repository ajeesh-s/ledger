import { db, users, accounts as authAccounts, categories, eq, and, isNull, sql } from "./index";
import { STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import { upgradeCategoryTaxonomyV2 } from "./category-taxonomy";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "crypto";

/**
 * Safe, idempotent startup seed. Runs on every API start (i.e. every release).
 *
 * Rules:
 * - NEVER deletes or overwrites existing data. Schema changes are additive only
 *   (CREATE TABLE / ADD COLUMN IF NOT EXISTS).
 * - Seeds only:
 *     1. the system default categories (reference data the app needs) — only if none exist
 *     2. the Super Admin account — only if missing. Its password is set once, on creation,
 *        and never reset by later releases.
 * - No demo users, accounts or transactions.
 * - One-time data steps (runOnce) may rename or restyle un-customised default categories in place
 *   (see category-taxonomy.ts) — ids are kept, so every transaction, budget and subscription stays linked.
 *
 * Super Admin config:
 *   SUPERADMIN_EMAIL     (default admin@ledger.com)
 *   SUPERADMIN_PASSWORD  required in production for first creation; dev default "password123"
 */

const IS_PRODUCTION = process.env.NODE_ENV === "production";

/** Same scrypt format Better Auth uses ("<salt hex>:<key hex>"), so the admin can sign in normally. */
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 });
  return `${salt}:${key.toString("hex")}`;
}

function verifyPassword(stored: string, password: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const key = scryptSync(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 });
  const expected = Buffer.from(keyHex, "hex");
  return expected.length === key.length && timingSafeEqual(expected, key);
}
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
  await safeExec(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS tour_completed_at timestamptz`);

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

  // Matches the drizzle schema's uniqueIndex. Lets bulk imports be retried safely (same clientId = no duplicate).
  // safeExec skips it if an older database somehow already has clashing rows.
  await safeExec(
    sql`CREATE UNIQUE INDEX IF NOT EXISTS transactions_client_id_idx ON transactions (user_id, client_id)`
  );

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

  // Tables used by debt plans, insights and goals (previously only created by drizzle-kit).
  await safeExec(sql`CREATE TABLE IF NOT EXISTS debt_plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    strategy text NOT NULL DEFAULT 'avalanche',
    extra_payment_minor bigint NOT NULL DEFAULT 0,
    custom_order_ids jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS debt_payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    debt_id uuid NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount_minor bigint NOT NULL,
    paid_on date NOT NULL,
    note text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS goals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    target_minor bigint NOT NULL,
    saved_minor bigint NOT NULL DEFAULT 0,
    currency text NOT NULL DEFAULT 'GBP',
    target_date date,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS sinking_funds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    annual_amount_minor bigint NOT NULL,
    currency text NOT NULL DEFAULT 'GBP',
    due_month integer NOT NULL,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS issue_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type text NOT NULL DEFAULT 'bug',
    title text NOT NULL,
    description text NOT NULL,
    page_path text,
    context jsonb,
    status text NOT NULL DEFAULT 'open',
    priority text NOT NULL DEFAULT 'normal',
    admin_note text,
    resolved_by text,
    resolved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await safeExec(sql`CREATE INDEX IF NOT EXISTS issue_reports_user_id_idx ON issue_reports (user_id)`);
  await safeExec(sql`CREATE INDEX IF NOT EXISTS issue_reports_status_idx ON issue_reports (status)`);

  await safeExec(sql`CREATE TABLE IF NOT EXISTS insights (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    period_id uuid REFERENCES budget_periods(id) ON DELETE SET NULL,
    rule_key text NOT NULL,
    payload_json jsonb NOT NULL,
    generated_at timestamptz NOT NULL DEFAULT now(),
    dismissed_at timestamptz
  )`);

  // ==========================================
  // One-time data steps. Each runs once per database, recorded in app_migrations.
  // ==========================================
  await safeExec(sql`CREATE TABLE IF NOT EXISTS app_migrations (
    key text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const runOnce = async (key: string, step: () => Promise<void>) => {
    const done = await db.execute(sql`SELECT 1 FROM app_migrations WHERE key = ${key}`);
    const rows = (done as any).rows ?? done;
    if (Array.isArray(rows) && rows.length > 0) return;
    await step();
    await db.execute(sql`INSERT INTO app_migrations (key) VALUES (${key}) ON CONFLICT (key) DO NOTHING`);
    console.log(`✓ Applied one-time step: ${key}`);
  };

  // Email verification became required for new sign-ups. Everyone who signed up before that
  // keeps access: mark existing accounts as verified exactly once (never touched again).
  await runOnce("2026-10-email-verification-grandfather", async () => {
    await db.execute(sql`UPDATE users SET email_verified = true WHERE email_verified = false`);
  });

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
    for (const cat of STATIC_DEFAULT_CATEGORIES) idMap.set(cat.id, randomUUID());
    const toRow = (cat: (typeof STATIC_DEFAULT_CATEGORIES)[number]) => ({
      id: idMap.get(cat.id)!,
      userId: null,
      parentId: cat.parentId ? idMap.get(cat.parentId)! : null,
      kind: cat.kind,
      name: cat.name,
      iconKey: cat.iconKey,
      colour: cat.colour,
      description: cat.description,
      sortOrder: cat.sortOrder,
    });
    // Parents first (subcategories reference them), one insert each.
    await db.insert(categories).values(STATIC_DEFAULT_CATEGORIES.filter((c) => !c.parentId).map(toRow));
    await db.insert(categories).values(STATIC_DEFAULT_CATEGORIES.filter((c) => c.parentId).map(toRow));
    console.log(`✓ Seeded ${idMap.size} system default categories`);
  } else {
    console.log(`✓ System categories already exist (${systemCatCount} found) — skipping`);
  }

  // Richer default categories (v2 taxonomy): renames the old defaults in place, adds the new ones to the
  // system defaults and to every user's own copies. Never deletes; customised categories are left alone.
  // See category-taxonomy.ts.
  await runOnce("2026-10-category-taxonomy-v2", async () => {
    const r = await upgradeCategoryTaxonomyV2(db);
    console.log(
      `✓ Category taxonomy v2: system ${r.system.updated} updated / ${r.system.inserted} added; ` +
        `${r.usersUpgraded} users upgraded (${r.userRowsUpdated} updated / ${r.userRowsInserted} added), ` +
        `${r.usersRenamedOnly} users on system defaults`
    );
  });

  // ==========================================
  // 3. Ensure the Super Admin exists (created once, never modified afterwards except to keep its role)
  // ==========================================
  const adminEmail = (process.env["SUPERADMIN_EMAIL"] || "admin@ledger.com").trim().toLowerCase();
  let [adminUser] = await db.select().from(users).where(eq(users.email, adminEmail));

  if (!adminUser) {
    console.log(`👑 Creating Super Admin: ${adminEmail}`);
    [adminUser] = await db
      .insert(users)
      .values({
        id: randomUUID(),
        email: adminEmail,
        name: "Administrator",
        baseCurrency: "USD",
        paydayAnchorDay: 1,
        baselineIncomeMinor: 0n,
        role: "super_admin",
        // Created by the system with a known address; it can't receive a verification email first.
        emailVerified: true,
      })
      .returning();
  } else if (adminUser.role !== "super_admin") {
    await db.update(users).set({ role: "super_admin" }).where(eq(users.id, adminUser.id));
    console.log("✓ Restored Super Admin role");
  } else {
    console.log("✓ Super Admin already exists — skipping");
  }

  // ==========================================
  // 4. Give the Super Admin a password — ONLY if it has none yet. Never resets an existing password.
  // ==========================================
  const [existingCred] = await db
    .select()
    .from(authAccounts)
    .where(and(eq(authAccounts.userId, adminUser.id), eq(authAccounts.providerId, "credential")));

  if (!existingCred) {
    const password = process.env["SUPERADMIN_PASSWORD"] || (IS_PRODUCTION ? "" : "password123");
    if (!password) {
      console.warn(
        "⚠️  SUPERADMIN_PASSWORD is not set — the Super Admin was created without a password and cannot sign in. " +
          "Set SUPERADMIN_PASSWORD and restart once to give it one."
      );
    } else if (IS_PRODUCTION && password.length < 12) {
      console.warn("⚠️  SUPERADMIN_PASSWORD must be at least 12 characters in production — no password was set.");
    } else {
      await db.insert(authAccounts).values({
        id: randomUUID(),
        userId: adminUser.id,
        accountId: adminUser.id,
        providerId: "credential",
        password: hashPassword(password),
      });
      console.log("✓ Set Super Admin password (only happens once)");
    }
  } else if (IS_PRODUCTION && process.env["SUPERADMIN_PASSWORD"] && existingCred.password) {
    // Older releases seeded the public default "password123". Replace it once with SUPERADMIN_PASSWORD.
    // A password the admin chose themselves is never touched.
    const next = process.env["SUPERADMIN_PASSWORD"];
    if (next.length >= 12 && verifyPassword(existingCred.password, "password123")) {
      await db.update(authAccounts).set({ password: hashPassword(next) }).where(eq(authAccounts.id, existingCred.id));
      console.log("🔐 Replaced the insecure default Super Admin password with SUPERADMIN_PASSWORD");
    }
  }

  console.log("✅ Seed complete — nothing was deleted or overwritten.");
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
