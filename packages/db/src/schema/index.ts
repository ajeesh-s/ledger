// packages/db/src/schema/index.ts — complete Drizzle schema
// All money stored as bigint (integer minor units). Never float.
// All timestamps: timestamptz. All dates: date (plain YYYY-MM-DD).
// UUIDs used as primary keys throughout for mobile sync compatibility.

import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  date,
  numeric,
  jsonb,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ─── Enums ──────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["user", "admin", "super_admin"]);

export const planEnum = pgEnum("plan", ["free", "pro"]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "trialing",
  "past_due",
  "canceled",
  "unpaid",
]);

export const categoryKindEnum = pgEnum("category_kind", [
  "income",
  "expense",
]);

export const debtStrategyEnum = pgEnum("debt_strategy", [
  "snowball",
  "avalanche",
  "custom",
]);

export const moduleKeyEnum = pgEnum("module_key", [
  "debt",
  "goals",
  "sinking_funds",
  "reports",
  "insights",
  "multi_currency",
  "attachments",
]);

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "suspend",
  "unsuspend",
  "impersonate",
  "plan_change",
  "gdpr_delete",
  "gdpr_export",
]);

// ─── Users ──────────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    avatarUrl: text("avatar_url"),
    image: text("image"),
    role: userRoleEnum("role").notNull().default("user"),
    locale: text("locale").notNull().default("en-GB"),
    // ISO 4217 three-letter code. Stored uppercase.
    baseCurrency: text("base_currency").notNull().default("GBP"),
    // Day of month (1–28) on which user is paid. Capped at 28 to avoid
    // month-length edge cases; users on 29-31 should choose 28.
    paydayAnchorDay: integer("payday_anchor_day").notNull().default(1),
    // User's self-declared lowest normal monthly income (minor units).
    // NULL until user completes onboarding step 2.
    baselineIncomeMinor: bigint("baseline_income_minor", { mode: "bigint" }),
    isSuspended: boolean("is_suspended").notNull().default(false),
    // When the user finished or dismissed the product tour. NULL = offer it on next sign-in.
    tourCompletedAt: timestamp("tour_completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    emailIdx: uniqueIndex("users_email_idx").on(t.email),
  })
);

// ─── Auth (Better Auth managed) ─────────────────────────────────────────────
// Better Auth generates these via `npx auth generate`. We define them here
// to keep the single schema source of truth.

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    tokenIdx: uniqueIndex("sessions_token_idx").on(t.token),
    userIdIdx: index("sessions_user_id_idx").on(t.userId),
  })
);

export const accounts = pgTable(
  "auth_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    providerIdx: uniqueIndex("auth_accounts_provider_idx").on(
      t.providerId,
      t.accountId
    ),
  })
);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ─── Subscriptions ──────────────────────────────────────────────────────────

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plan: planEnum("plan").notNull().default("free"),
    status: subscriptionStatusEnum("status").notNull().default("active"),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    stripePriceId: text("stripe_price_id"),
    // For lifetime purchases: Stripe payment intent or checkout session ID
    stripePaymentId: text("stripe_payment_id"),
    currentPeriodStart: timestamp("current_period_start", {
      withTimezone: true,
    }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end")
      .notNull()
      .default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: uniqueIndex("subscriptions_user_id_unique").on(t.userId),
    stripeCustomerIdx: index("subscriptions_stripe_customer_idx").on(
      t.stripeCustomerId
    ),
  })
);

// ─── User Module Toggles ────────────────────────────────────────────────────

export const userModules = pgTable(
  "user_modules",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    moduleKey: moduleKeyEnum("module_key").notNull(),
    isEnabled: boolean("is_enabled").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.moduleKey] }),
  })
);

// ─── Cash/Card/Savings Accounts (labels only) ───────────────────────────────

export const ledgerAccounts = pgTable(
  "ledger_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // e.g. "cash", "card", "savings" — user-defined label only
    // No connection to any real bank account.
    currency: text("currency").notNull().default("GBP"),
    sortOrder: integer("sort_order").notNull().default(0),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("ledger_accounts_user_id_idx").on(t.userId),
  })
);

// ─── Categories ─────────────────────────────────────────────────────────────
// userId IS NULL → system default (owned by platform, editable in backoffice)
// userId IS NOT NULL → user-owned copy (fully owned by that user)
// parentId IS NULL → top-level category
// parentId IS NOT NULL → subcategory (max 1 level deep — enforced in core logic)

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // NULL = system default category
    userId: text("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    // NULL = top-level category
    parentId: uuid("parent_id").references((): any => categories.id, {
      onDelete: "restrict",
    }),
    kind: categoryKindEnum("kind").notNull(),
    name: text("name").notNull(),
    // "Icon<LucideName>" (e.g. "IconShoppingCart"; older rows may hold legacy Tabler-style keys the UI
    // aliases) or "emoji:<emoji>" for a user-picked emoji.
    iconKey: text("icon_key").notNull().default("IconTag"),
    // Hex colour string, e.g. "#1D5E4A". User can customise.
    colour: text("colour").notNull().default("#1D5E4A"),
    // Optional uploaded image. Stored as S3 key; served via presigned URL.
    imageKey: text("image_key"),
    // Short explanation shown under the name. Added by the startup DDL in seed.ts.
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("categories_user_id_idx").on(t.userId),
    parentIdIdx: index("categories_parent_id_idx").on(t.parentId),
  })
);

// ─── Transactions ────────────────────────────────────────────────────────────

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Client-generated UUID for offline sync. Same as id on web.
    clientId: uuid("client_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => ledgerAccounts.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "restrict",
    }),
    // Integer minor units. Positive = income. Negative = expense.
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: text("currency").notNull().default("GBP"),
    // Plain date in user's timezone — not UTC datetime.
    occurredOn: date("occurred_on").notNull(),
    note: text("note"),
    // For offline sync: last-write-wins on this field.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("transactions_user_id_idx").on(t.userId),
    occurredOnIdx: index("transactions_occurred_on_idx").on(t.occurredOn),
    clientIdIdx: uniqueIndex("transactions_client_id_idx").on(
      t.userId,
      t.clientId
    ),
    categoryIdIdx: index("transactions_category_id_idx").on(t.categoryId),
  })
);

// ─── Idempotency Keys ────────────────────────────────────────────────────────
// Prevents double-posting from mobile clients retrying on flaky network.

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    key: text("key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // The resource ID that was created (for returning the same response).
    resourceId: uuid("resource_id").notNull(),
    resourceType: text("resource_type").notNull(),
    // Expires after 24 hours — job cleans old entries.
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.key, t.userId] }),
    expiresIdx: index("idempotency_keys_expires_idx").on(t.expiresAt),
  })
);

// ─── Budget Periods ──────────────────────────────────────────────────────────
// Generated by packages/core/budget/periods.ts — never calendar months.

export const budgetPeriods = pgTable(
  "budget_periods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    // The income actually received in this period (user confirms each cycle).
    incomeActualMinor: bigint("income_actual_minor", {
      mode: "bigint",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("budget_periods_user_id_idx").on(t.userId),
    dateRangeIdx: index("budget_periods_date_range_idx").on(
      t.userId,
      t.startDate,
      t.endDate
    ),
  })
);

// ─── Budget Allocations ──────────────────────────────────────────────────────

export const budgetAllocations = pgTable(
  "budget_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => budgetPeriods.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    // If true, unspent amount rolls into next period's allocation.
    rollover: boolean("rollover").notNull().default(false),
  },
  (t) => ({
    periodCategoryIdx: uniqueIndex("budget_allocations_period_category_idx").on(
      t.periodId,
      t.categoryId
    ),
  })
);

// ─── Debts ───────────────────────────────────────────────────────────────────

export const debts = pgTable(
  "debts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // Current balance (minor units). Always positive.
    balanceMinor: bigint("balance_minor", { mode: "bigint" }).notNull(),
    currency: text("currency").notNull().default("GBP"),
    // Annual percentage rate. Postgres numeric for exact decimal.
    apr: numeric("apr", { precision: 7, scale: 4 }).notNull(),
    minPaymentMinor: bigint("min_payment_minor", { mode: "bigint" }).notNull(),
    openedOn: date("opened_on").notNull(),
    isSettled: boolean("is_settled").notNull().default(false),
    settledOn: date("settled_on"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("debts_user_id_idx").on(t.userId),
  })
);

// ─── Debt Plans ──────────────────────────────────────────────────────────────

export const debtPlans = pgTable("debt_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  strategy: debtStrategyEnum("strategy").notNull().default("avalanche"),
  // Extra monthly payment on top of all minimums (minor units).
  extraPaymentMinor: bigint("extra_payment_minor", { mode: "bigint" })
    .notNull()
    .default(sql`0`),
  // For custom strategy: ordered list of debt IDs.
  customOrderIds: jsonb("custom_order_ids").$type<string[]>(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ─── Debt Payments ───────────────────────────────────────────────────────────

export const debtPayments = pgTable(
  "debt_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    debtId: uuid("debt_id")
      .notNull()
      .references(() => debts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    paidOn: date("paid_on").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    debtIdIdx: index("debt_payments_debt_id_idx").on(t.debtId),
  })
);

// ─── Goals ───────────────────────────────────────────────────────────────────

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    targetMinor: bigint("target_minor", { mode: "bigint" }).notNull(),
    // How much is currently saved toward this goal (minor units).
    savedMinor: bigint("saved_minor", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    currency: text("currency").notNull().default("GBP"),
    targetDate: date("target_date"),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("goals_user_id_idx").on(t.userId),
  })
);

// ─── Sinking Funds ───────────────────────────────────────────────────────────

export const sinkingFunds = pgTable(
  "sinking_funds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // Total annual amount needed (minor units). Divided across periods.
    annualAmountMinor: bigint("annual_amount_minor", {
      mode: "bigint",
    }).notNull(),
    currency: text("currency").notNull().default("GBP"),
    // Month (1-12) when the fund is needed / auto-cleared.
    dueMonth: integer("due_month").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("sinking_funds_user_id_idx").on(t.userId),
  })
);

// ─── User Subscriptions / Recurring Bills ────────────────────────────────────

export const userSubscriptions = pgTable(
  "user_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: text("currency").notNull().default("GBP"),
    frequency: text("frequency").notNull().default("monthly"), // "monthly" | "yearly" | "weekly"
    billingDay: integer("billing_day"),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    accountId: uuid("account_id").references(() => ledgerAccounts.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("active"), // "active" | "paused" | "cancelled"
    nextBillingDate: date("next_billing_date"),
    autoLog: boolean("auto_log").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdIdx: index("user_subscriptions_user_id_idx").on(t.userId),
  })
);

// ─── Insights ────────────────────────────────────────────────────────────────

export const insights = pgTable(
  "insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    periodId: uuid("period_id").references(() => budgetPeriods.id, {
      onDelete: "set null",
    }),
    // Matches a rule key in packages/core/insights/rules/*.ts
    ruleKey: text("rule_key").notNull(),
    // Structured payload including all figures that produced the insight.
    // Never a formatted string — clients render their own copy.
    payloadJson: jsonb("payload_json").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // NULL = not yet seen. Timestamp = when user dismissed.
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }),
  },
  (t) => ({
    userIdIdx: index("insights_user_id_idx").on(t.userId),
    generatedAtIdx: index("insights_generated_at_idx").on(t.generatedAt),
  })
);

// ─── Audit Log ───────────────────────────────────────────────────────────────

// ─── Issue reports (user-submitted bugs / feedback) ──────────────────────────

export const issueReports = pgTable(
  "issue_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // bug | confusing | idea
    type: text("type").notNull().default("bug"),
    title: text("title").notNull(),
    description: text("description").notNull(),
    // Page the user was on, e.g. "/budget"
    pagePath: text("page_path"),
    // Browser, screen size, theme… captured automatically.
    context: jsonb("context"),
    // open | in_progress | resolved | closed
    status: text("status").notNull().default("open"),
    // low | normal | high | urgent (set by admins)
    priority: text("priority").notNull().default("normal"),
    // Reply shown to the reporter.
    adminNote: text("admin_note"),
    resolvedBy: text("resolved_by"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdIdx: index("issue_reports_user_id_idx").on(t.userId),
    statusIdx: index("issue_reports_status_idx").on(t.status),
  })
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Admin user who performed the action.
    actorId: text("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    action: auditActionEnum("action").notNull(),
    // Which table/entity was affected.
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    // JSON snapshots for diff display in backoffice.
    before: jsonb("before"),
    after: jsonb("after"),
    // Freeform metadata (e.g. IP address, reason for action).
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    actorIdx: index("audit_log_actor_id_idx").on(t.actorId),
    entityIdx: index("audit_log_entity_idx").on(t.entityType, t.entityId),
    createdAtIdx: index("audit_log_created_at_idx").on(t.createdAt),
  })
);

// ─── Relations ───────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ one, many }) => ({
  subscription: one(subscriptions, {
    fields: [users.id],
    references: [subscriptions.userId],
  }),
  sessions: many(sessions),
  authAccounts: many(accounts),
  modules: many(userModules),
  ledgerAccounts: many(ledgerAccounts),
  categories: many(categories),
  transactions: many(transactions),
  budgetPeriods: many(budgetPeriods),
  debts: many(debts),
  debtPlan: one(debtPlans, {
    fields: [users.id],
    references: [debtPlans.userId],
  }),
  goals: many(goals),
  sinkingFunds: many(sinkingFunds),
  insights: many(insights),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  user: one(users, {
    fields: [categories.userId],
    references: [users.id],
  }),
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: "category_hierarchy",
  }),
  children: many(categories, {
    relationName: "category_hierarchy",
  }),
  transactions: many(transactions),
  budgetAllocations: many(budgetAllocations),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
  account: one(ledgerAccounts, {
    fields: [transactions.accountId],
    references: [ledgerAccounts.id],
  }),
  category: one(categories, {
    fields: [transactions.categoryId],
    references: [categories.id],
  }),
}));

export const budgetPeriodsRelations = relations(
  budgetPeriods,
  ({ one, many }) => ({
    user: one(users, {
      fields: [budgetPeriods.userId],
      references: [users.id],
    }),
    allocations: many(budgetAllocations),
    insights: many(insights),
  })
);

export const budgetAllocationsRelations = relations(
  budgetAllocations,
  ({ one }) => ({
    period: one(budgetPeriods, {
      fields: [budgetAllocations.periodId],
      references: [budgetPeriods.id],
    }),
    category: one(categories, {
      fields: [budgetAllocations.categoryId],
      references: [categories.id],
    }),
  })
);

export const debtsRelations = relations(debts, ({ one, many }) => ({
  user: one(users, {
    fields: [debts.userId],
    references: [users.id],
  }),
  payments: many(debtPayments),
}));

export const debtPaymentsRelations = relations(debtPayments, ({ one }) => ({
  debt: one(debts, {
    fields: [debtPayments.debtId],
    references: [debts.id],
  }),
  user: one(users, {
    fields: [debtPayments.userId],
    references: [users.id],
  }),
}));
