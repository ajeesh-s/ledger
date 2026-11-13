// apps/api/src/routes/v1/demo.ts
// "Try the demo — no sign-up": creates a throwaway user with ~3 pay cycles of realistic sample data,
// signs it in (real Better Auth session cookie) and deletes it again after 24 hours.

import type { FastifyInstance } from "fastify";
import { randomBytes, randomUUID } from "crypto";
import { z } from "zod";
import {
  db,
  users,
  accounts as authAccounts,
  sessions,
  verifications,
  ledgerAccounts,
  categories,
  transactions,
  budgetPeriods,
  budgetAllocations,
  debts,
  debtPlans,
  debtPayments,
  userSubscriptions,
  userModules,
  subscriptions,
  goals,
  sinkingFunds,
  insights,
  issueReports,
  idempotencyKeys,
  eq,
  and,
  inArray,
  isNull,
  isNotNull,
  sql,
} from "@ledger/db";
import { generatePeriod, majorToMinor } from "@ledger/core";
import { auth } from "../../auth.js";
import { parseBody } from "./validation.js";

/** Every demo account lives on this reserved (never deliverable) domain — see RFC 2606. */
export const DEMO_EMAIL_DOMAIN = "demo.calmcoins.invalid";
/** Demo accounts and all their data are deleted this long after creation. */
export const DEMO_TTL_HOURS = 24;

export function isDemoEmail(email: string | null | undefined): boolean {
  return !!email && email.trim().toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`);
}

const DEMO_CURRENCIES = ["USD", "EUR", "GBP", "SEK", "INR"] as const;
type DemoCurrency = (typeof DEMO_CURRENCIES)[number];

/** Rough local price level, so sample amounts look plausible in each currency. */
const PRICE_SCALE: Record<DemoCurrency, number> = { USD: 1, EUR: 0.9, GBP: 0.8, SEK: 10, INR: 25 };
const LOCALE: Record<DemoCurrency, string> = { USD: "en-US", EUR: "en-IE", GBP: "en-GB", SEK: "sv-SE", INR: "en-IN" };

const DemoSchema = z.object({
  currency: z
    .enum(DEMO_CURRENCIES, { errorMap: () => ({ message: `Pick one of ${DEMO_CURRENCIES.join(", ")}.` }) })
    .default("USD"),
});

// Long enough that the current pay cycle always has two full earlier cycles to compare against
// (money leaks: "Food Delivery is up 80% this pay cycle").
const DEMO_DAYS = 95;
const PAYDAY = 25;

// ─── Sample data ──────────────────────────────────────────────────────────────

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pickOne = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;

type Cat = { id: string; name: string; kind: string; parentId: string | null };

/** Finds a visible (system default) category by name, falling back to a top-level one of the same kind. */
function categoryFinder(cats: Cat[]) {
  const byName = new Map(cats.map((c) => [`${c.kind}:${c.name.toLowerCase()}`, c]));
  return (kind: "income" | "expense", ...names: string[]): Cat | null => {
    for (const n of names) {
      const hit = byName.get(`${kind}:${n.toLowerCase()}`);
      if (hit) return hit;
    }
    // Admins can rename system categories; match loosely on the first word before giving up.
    for (const n of names) {
      const word = n.split(/[\s&]/)[0]!.toLowerCase();
      const hit = cats.find((c) => c.kind === kind && c.name.toLowerCase().includes(word));
      if (hit) return hit;
    }
    return null;
  };
}

/**
 * Inserts the demo user's sample data. Fast: a handful of batched inserts.
 * Exported for tests.
 */
export async function seedDemoData(userId: string, currency: DemoCurrency) {
  const scale = PRICE_SCALE[currency];
  const wholeUnits = currency === "SEK" || currency === "INR";
  /** Major amount in USD terms → minor units in `currency`, rounded to something a person would pay. */
  const m = (usd: number) => {
    const v = usd * scale;
    return majorToMinor(wholeUnits ? Math.round(v) : Math.round(v * 100) / 100, currency);
  };

  const now = new Date();
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const first = addDays(today, -(DEMO_DAYS - 1));
  const period = generatePeriod(PAYDAY, today);
  const periodStart = iso(period.start);

  const cats: Cat[] = await db
    .select({ id: categories.id, name: categories.name, kind: categories.kind, parentId: categories.parentId })
    .from(categories)
    .where(and(isNull(categories.userId), eq(categories.isArchived, false)));
  const find = categoryFinder(cats);
  // Names from the default taxonomy (STATIC_DEFAULT_CATEGORIES); later names are fallbacks for databases
  // whose system categories were renamed by an admin.
  const C = {
    salary: find("income", "Salary & Wages", "Salary & Employment Wages", "Salary"),
    freelance: find("income", "Freelance Projects", "Freelance & Business", "Freelance"),
    rent: find("expense", "Rent & Mortgage", "Housing"),
    electricity: find("expense", "Electricity & Heating", "Utilities & Bills"),
    internet: find("expense", "Internet & Broadband", "Utilities & Bills"),
    mobile: find("expense", "Mobile & Phone", "Utilities & Bills"),
    groceries: find("expense", "Supermarket", "Groceries"),
    dining: find("expense", "Restaurants & Takeaway", "Food & Drinks Out", "Restaurants"),
    coffee: find("expense", "Coffee & Snacks", "Food & Drinks Out", "Coffee"),
    delivery: find("expense", "Food Delivery", "Food & Drinks Out", "Delivery"),
    bankFees: find("expense", "Bank Fees", "Financial & Fees", "Bank"),
    interest: find("expense", "Interest Charges", "Financial & Fees", "Interest"),
    lateFees: find("expense", "Late Fees & Penalties", "Financial & Fees", "Late"),
    streaming: find("expense", "TV & Video Streaming", "Subscriptions & Digital", "Streaming"),
    music: find("expense", "Music & Audio", "Subscriptions & Digital", "Streaming"),
    cloud: find("expense", "Cloud Storage", "Subscriptions & Digital"),
    fuel: find("expense", "Fuel & EV Charging", "Car & Vehicle", "Fuel"),
    transit: find("expense", "Public Transport", "Transport"),
    gym: find("expense", "Gym & Fitness", "Health & Fitness", "Gym"),
    pharmacy: find("expense", "Pharmacy & Prescriptions", "Health & Fitness", "Pharmacy"),
    cardPayment: find("expense", "Credit Card Payment", "Debt Payments", "Debt"),
    carLoan: find("expense", "Car Loan & Lease", "Debt Payments", "Debt"),
  };

  // Accounts
  const [everyday, savings, card] = await db
    .insert(ledgerAccounts)
    .values([
      { userId, name: "Everyday account", currency, sortOrder: 0 },
      { userId, name: "Savings", currency, sortOrder: 1 },
      { userId, name: "Credit card", currency, sortOrder: 2 },
    ])
    .returning({ id: ledgerAccounts.id });

  type Tx = { accountId: string; categoryId: string | null; amountMinor: bigint; occurredOn: string; note: string | null };
  const txs: Tx[] = [];
  const add = (day: Date, accountId: string, cat: Cat | null, minor: bigint, note: string, sign: 1 | -1 = -1) =>
    txs.push({ accountId, categoryId: cat?.id ?? null, amountMinor: sign === 1 ? minor : -minor, occurredOn: iso(day), note });

  // Starting balances, so the accounts don't open in the red.
  add(first, everyday.id, null, m(1250), "Opening balance", 1);
  add(first, savings.id, null, m(3400), "Opening balance", 1);

  const groceryNotes = ["Weekly shop", "Supermarket", "Top-up shop", "Farmers market", "Bulk buy"];
  const diningNotes = ["Lunch with colleagues", "Pizza night", "Takeaway", "Dinner out", "Brunch"];
  const coffeeNotes = ["Coffee and cake", "Flat white", "Coffee with a friend", "Bakery snack", "Iced latte", "Snack on the go"];
  const deliveryNotes = ["Thai takeaway delivery", "Burrito delivery", "Sushi delivery", "Pizza delivery", "Curry night delivery"];
  const fuelNotes = ["Fuel", "Petrol station", "EV charging"];

  for (let i = 0; i < DEMO_DAYS; i++) {
    const day = addDays(first, i);
    const dom = day.getUTCDate();
    const dow = day.getUTCDay();

    if (dom === PAYDAY) add(day, everyday.id, C.salary, m(4200), "Salary", 1);
    if (dom === 1) add(day, everyday.id, C.rent, m(1450), "Rent");
    if (dom === 2) add(day, everyday.id, C.bankFees, m(4.95), "Monthly account fee");
    if (dom === 3) add(day, everyday.id, C.electricity, m(rand(78, 118)), "Electricity bill");
    if (dom === 5) add(day, everyday.id, C.gym, m(40), "Gym membership");
    if (dom === 8) add(day, card.id, C.streaming, m(15.49), "Netflix");
    if (dom === 10) add(day, everyday.id, C.mobile, m(25), "Mobile phone bill");
    if (dom === 12) add(day, everyday.id, C.internet, m(55), "Broadband");
    if (dom === 15) {
      add(day, everyday.id, C.cardPayment, m(75), "Credit card payment");
      add(day, everyday.id, C.carLoan, m(245), "Car loan payment");
    }
    if (dom === 18) add(day, card.id, C.music, m(11.99), "Spotify");
    if (dom === 20) add(day, card.id, C.interest, m(rand(38, 46)), "Credit card interest");
    if (i === DEMO_DAYS - 34) add(day, card.id, C.lateFees, m(12), "Late payment fee");
    if (i === 20) add(day, everyday.id, C.freelance, m(380), "Logo design project", 1);
    if (i === 9 || i === 33) add(day, everyday.id, C.pharmacy, m(rand(9, 26)), "Pharmacy");

    // Groceries every 3 days or so, bigger shop at the weekend.
    if (i % 3 === 1) add(day, everyday.id, C.groceries, m(dow === 6 || dow === 0 ? rand(95, 145) : rand(28, 70)), pickOne(groceryNotes));
    // Eating out: Fridays, Saturdays and the odd weekday lunch.
    if (dow === 5 || dow === 6 || (dow === 3 && i % 2 === 0)) {
      add(day, Math.random() < 0.6 ? card.id : everyday.id, C.dining, m(rand(14, 62)), pickOne(diningNotes));
    }
    // A coffee or snack most weekdays — small buys that add up.
    if (dow >= 1 && dow <= 5 && i % 4 !== 0) add(day, card.id, C.coffee, m(rand(3.2, 6.8)), pickOne(coffeeNotes));
    // Food delivery: Sunday nights, creeping up to Wednesdays too this pay cycle.
    const thisCycle = iso(day) >= periodStart;
    if (dow === 0 || (thisCycle && dow === 3)) {
      add(day, card.id, C.delivery, m(thisCycle ? rand(24, 34) : rand(18, 26)), pickOne(deliveryNotes));
    }
    // Commute on weekdays, fuel once a week.
    if (dow >= 1 && dow <= 5 && i % 2 === 0) add(day, everyday.id, C.transit, m(rand(2.5, 6.5)), "Train ticket");
    if (dow === 2) add(day, card.id, C.fuel, m(rand(42, 68)), pickOne(fuelNotes));
  }

  await db.insert(transactions).values(txs.map((t) => ({ ...t, clientId: randomUUID(), userId, currency })));

  // Budget for the current payday cycle. Envelopes are sized from what's been spent so far, so a few
  // land near or over their limit and the page has something to show.
  const [budget] = await db
    .insert(budgetPeriods)
    .values({ userId, startDate: periodStart, endDate: iso(period.end), incomeActualMinor: m(4200) })
    .returning({ id: budgetPeriods.id });

  const spent = new Map<string, bigint>();
  for (const t of txs) {
    if (t.amountMinor < 0n && t.categoryId && t.occurredOn >= periodStart) {
      spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0n) - t.amountMinor);
    }
  }
  const unit = majorToMinor(wholeUnits ? 10 : 1, currency); // round envelopes to whole amounts
  const roundUp = (v: bigint) => ((v + unit - 1n) / unit) * unit;
  const plan: [Cat | null, number, "over" | "near" | "room"][] = [
    [C.rent, 1450, "room"],
    [C.groceries, 520, "near"],
    [C.dining, 160, "over"],
    [C.coffee, 35, "near"],
    [C.mobile, 25, "room"],
    [C.electricity, 110, "room"],
    [C.internet, 55, "room"],
    [C.transit, 60, "room"],
    [C.fuel, 200, "near"],
    [C.streaming, 16, "room"],
    [C.music, 12, "room"],
    [C.gym, 40, "room"],
    [C.cardPayment, 75, "room"],
    [C.carLoan, 245, "room"],
  ];
  const allocations = new Map<string, bigint>();
  for (const [cat, usd, mood] of plan) {
    if (!cat || allocations.has(cat.id)) continue;
    const s = spent.get(cat.id) ?? 0n;
    const planned = m(usd);
    let amount = planned;
    if (s > 0n && mood === "over") amount = roundUp((s * 85n) / 100n);
    else if (s > 0n && mood === "near") amount = roundUp((s * 108n) / 100n);
    else if (s > planned) amount = roundUp((s * 120n) / 100n);
    allocations.set(cat.id, amount < unit ? unit : amount);
  }
  if (budget && allocations.size > 0) {
    await db
      .insert(budgetAllocations)
      .values([...allocations].map(([categoryId, amountMinor]) => ({ periodId: budget.id, categoryId, amountMinor })));
  }

  // Subscriptions & recurring bills
  const nextOn = (dom: number) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), dom));
    if (d < today) d.setUTCMonth(d.getUTCMonth() + 1);
    return iso(d);
  };
  await db.insert(userSubscriptions).values([
    { userId, name: "Netflix", amountMinor: m(15.49), currency, frequency: "monthly", billingDay: 8, categoryId: C.streaming?.id ?? null, accountId: card.id, nextBillingDate: nextOn(8) },
    { userId, name: "Spotify", amountMinor: m(11.99), currency, frequency: "monthly", billingDay: 18, categoryId: C.music?.id ?? null, accountId: card.id, nextBillingDate: nextOn(18) },
    { userId, name: "Gym membership", amountMinor: m(40), currency, frequency: "monthly", billingDay: 5, categoryId: C.gym?.id ?? null, accountId: everyday.id, nextBillingDate: nextOn(5) },
    { userId, name: "Cloud storage", amountMinor: m(29.99), currency, frequency: "yearly", billingDay: 14, categoryId: C.cloud?.id ?? null, accountId: card.id, nextBillingDate: iso(addDays(today, 64)) },
  ]);

  // Debts, with last month's payments
  const debtRows = await db
    .insert(debts)
    .values([
      { userId, name: "Credit card", balanceMinor: m(2350), currency, apr: "22.90", minPaymentMinor: m(75), openedOn: iso(addDays(today, -700)) },
      { userId, name: "Car loan", balanceMinor: m(8900), currency, apr: "6.40", minPaymentMinor: m(245), openedOn: iso(addDays(today, -420)) },
    ])
    .returning({ id: debts.id, minPaymentMinor: debts.minPaymentMinor });
  const paidOn = txs.filter((t) => t.note === "Car loan payment").at(-1)?.occurredOn;
  if (paidOn) {
    await db.insert(debtPayments).values(debtRows.map((d: { id: string; minPaymentMinor: bigint }) => ({ debtId: d.id, userId, amountMinor: d.minPaymentMinor, paidOn })));
  }
  await db.insert(debtPlans).values({ userId, strategy: "avalanche", extraPaymentMinor: m(100) });
}

// ─── Cleanup ──────────────────────────────────────────────────────────────────

/**
 * Deletes demo users created more than `olderThanHours` ago, with all their data. Only ever touches
 * users on the demo domain. Dependent rows are deleted explicitly (children first), because not every
 * database has ON DELETE CASCADE everywhere (e.g. idempotency_keys has no foreign key in the startup
 * DDL, and drizzle-created tables use RESTRICT between transactions and accounts).
 * Returns the number of users deleted.
 */
export async function cleanupDemoUsers(olderThanHours = DEMO_TTL_HOURS): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanHours * 3_600_000).toISOString();
  const old: { id: string; email: string }[] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(and(sql`lower(${users.email}) like ${`%@${DEMO_EMAIL_DOMAIN}`}`, sql`${users.createdAt} < ${cutoff}::timestamptz`));

  let deleted = 0;
  // Small batches keep each transaction short.
  for (let i = 0; i < old.length; i += 50) {
    const batch = old.slice(i, i + 50).filter((u) => isDemoEmail(u.email));
    if (batch.length === 0) continue;
    const ids = batch.map((u) => u.id);
    try {
      await db.transaction(async (tx: typeof db) => {
        await tx.delete(insights).where(inArray(insights.userId, ids));
        await tx.delete(debtPayments).where(inArray(debtPayments.userId, ids));
        await tx.delete(debtPlans).where(inArray(debtPlans.userId, ids));
        await tx.delete(debts).where(inArray(debts.userId, ids));
        await tx.execute(
          sql`DELETE FROM budget_allocations WHERE period_id IN (SELECT id FROM budget_periods WHERE user_id IN (${sql.join(
            ids.map((id) => sql`${id}`),
            sql`, `
          )}))`
        );
        await tx.delete(budgetPeriods).where(inArray(budgetPeriods.userId, ids));
        await tx.delete(transactions).where(inArray(transactions.userId, ids));
        await tx.delete(userSubscriptions).where(inArray(userSubscriptions.userId, ids));
        await tx.delete(idempotencyKeys).where(inArray(idempotencyKeys.userId, ids));
        await tx.delete(goals).where(inArray(goals.userId, ids));
        await tx.delete(sinkingFunds).where(inArray(sinkingFunds.userId, ids));
        await tx.delete(ledgerAccounts).where(inArray(ledgerAccounts.userId, ids));
        await tx.delete(issueReports).where(inArray(issueReports.userId, ids));
        await tx.delete(userModules).where(inArray(userModules.userId, ids));
        await tx.delete(subscriptions).where(inArray(subscriptions.userId, ids));
        // Subcategories before their parents.
        await tx.delete(categories).where(and(inArray(categories.userId, ids), isNotNull(categories.parentId)));
        await tx.delete(categories).where(inArray(categories.userId, ids));
        await tx.delete(sessions).where(inArray(sessions.userId, ids));
        await tx.delete(authAccounts).where(inArray(authAccounts.userId, ids));
        await tx.delete(verifications).where(inArray(verifications.identifier, batch.map((u) => u.email)));
        await tx.delete(users).where(inArray(users.id, ids));
      });
      deleted += ids.length;
    } catch (err: any) {
      console.error("Demo cleanup failed for a batch:", err?.message ?? err);
    }
  }
  return deleted;
}

/** Runs the cleanup now and then every hour. The timer never keeps the process alive. */
export function scheduleDemoCleanup(log: (msg: string) => void = console.log) {
  const run = () =>
    cleanupDemoUsers()
      .then((n) => n > 0 && log(`🧹 Deleted ${n} expired demo account${n === 1 ? "" : "s"}`))
      .catch((err) => console.error("Demo cleanup failed:", err?.message ?? err));
  void run();
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref();
  return timer;
}

// ─── Guards ───────────────────────────────────────────────────────────────────

/**
 * Registered on the whole /v1 scope (runs before each route's own auth): a demo account can never be
 * given admin rights, even by a super admin. Demoting to "user" stays allowed.
 */
export function registerDemoGuards(app: FastifyInstance) {
  app.addHook("preHandler", async (req, reply) => {
    if (req.method !== "PATCH" || !req.url.split("?")[0]!.endsWith("/admin/users/role")) return;
    const body = (req.body ?? {}) as { userId?: unknown; role?: unknown };
    if (typeof body.userId !== "string" || body.role === "user") return;
    const [target] = await db.select({ email: users.email }).from(users).where(eq(users.id, body.userId)).limit(1);
    if (target && isDemoEmail(target.email)) {
      return reply.status(400).send({
        error: { code: "DEMO_ACCOUNT", message: "Demo accounts can't be given admin rights." },
      });
    }
  });
}

// ─── Route ────────────────────────────────────────────────────────────────────

const IS_PRODUCTION = process.env.NODE_ENV === "production";
/** Demos per IP per hour. Production: 5. Local dev is more lenient so testing doesn't lock you out. */
const DEMO_RATE_LIMIT = Number(process.env["DEMO_RATE_LIMIT_MAX"] ?? (IS_PRODUCTION ? 5 : 30));

export async function demoRoutes(app: FastifyInstance) {
  // POST /v1/demo — Public: create a demo account with sample data and sign the browser in.
  app.post(
    "/",
    {
      config: {
        rateLimit: {
          max: DEMO_RATE_LIMIT,
          timeWindow: "1 hour",
          keyGenerator: (req: any) => `demo:${req.ip}`,
          errorResponseBuilder: (_req: any, context: any) => ({
            statusCode: 429,
            code: "RATE_LIMITED",
            message: `You've started a few demos already. Please try again in ${context.after}, or create a free account.`,
          }),
        },
      },
    },
    async (req, reply) => {
      const body = parseBody(DemoSchema, req.body);
      const currency = body.currency;

      const userId = randomUUID();
      const email = `demo-${randomBytes(9).toString("hex")}@${DEMO_EMAIL_DOMAIN}`;
      const password = randomBytes(24).toString("base64url");
      const ctx = await auth.$context;
      const passwordHash = await ctx.password.hash(password);

      // Inserted directly (not via Better Auth sign-up), so no verification email is sent.
      await db.insert(users).values({
        id: userId,
        email,
        name: "Demo user",
        emailVerified: true,
        role: "user",
        locale: LOCALE[currency],
        baseCurrency: currency,
        paydayAnchorDay: PAYDAY,
        baselineIncomeMinor: majorToMinor(Math.round(4200 * PRICE_SCALE[currency]), currency),
        tourCompletedAt: null,
      });
      await db.insert(authAccounts).values({
        id: randomUUID(),
        userId,
        accountId: userId,
        providerId: "credential",
        password: passwordHash,
      });

      try {
        await seedDemoData(userId, currency);
      } catch (err) {
        // Don't leave a half-built demo behind.
        await db.delete(users).where(eq(users.id, userId)).catch(() => {});
        throw err;
      }

      // Sign in server-side and hand the session cookie(s) to the browser.
      const headers = new Headers();
      const ua = req.headers["user-agent"];
      if (typeof ua === "string") headers.set("user-agent", ua);
      headers.set("x-forwarded-for", req.ip);
      const res = (await auth.api.signInEmail({ body: { email, password }, headers, asResponse: true })) as Response;
      if (!res.ok) {
        req.log.error({ status: res.status }, "Demo sign-in failed");
        return reply.status(500).send({ error: { code: "DEMO_FAILED", message: "We couldn't start the demo. Please try again." } });
      }
      const cookies = res.headers.getSetCookie();
      if (cookies.length > 0) reply.header("set-cookie", cookies);

      return reply.status(200).send({ data: { ok: true } });
    }
  );
}
