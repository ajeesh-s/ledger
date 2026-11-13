// apps/api/src/routes/v1/dashboard.ts
import type { FastifyInstance } from "fastify";
import {
  db,
  users,
  transactions,
  categories,
  debts,
  budgetAllocations,
  budgetPeriods,
  userSubscriptions,
  eq,
  and,
  gte,
  lte,
  desc,
} from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { loadMoneyLeaks } from "./insights.js";
import {
  generatePeriod,
  computeSafeToSpend,
  fromMinorUnits,
  toMinorUnits,
} from "@ledger/core";

export async function dashboardRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user.id;
    const query = (req.query as any) || {};
    const timeframe = query.timeframe || "this_month";

    const [userRecord] = await db.select().from(users).where(eq(users.id, userId));
    const currency = userRecord?.baseCurrency ?? "GBP";
    const anchorDay = userRecord?.paydayAnchorDay ?? 1;

    // Calculate the date range (inclusive, as local calendar dates) for the timeframe.
    // Never mutate `now` — earlier code did `now.setDate()` for "this_week", which also
    // moved the end date back to Monday.
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let startDate: Date;
    let endDate: Date = today;

    if (timeframe === "today") {
      startDate = today;
    } else if (timeframe === "this_week") {
      const day = today.getDay();
      const sinceMonday = day === 0 ? 6 : day - 1;
      startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - sinceMonday);
    } else if (timeframe === "payday_cycle") {
      // generatePeriod returns UTC-midnight dates; convert to local calendar dates.
      const curPeriod = generatePeriod(anchorDay, utcToday(today));
      startDate = utcToLocal(curPeriod.start);
      endDate = utcToLocal(curPeriod.end);
    } else if (timeframe === "custom" && isYmd(query.startDate) && isYmd(query.endDate)) {
      startDate = parseYmd(query.startDate);
      endDate = parseYmd(query.endDate);
      if (endDate < startDate) [startDate, endDate] = [endDate, startDate];
    } else {
      // Default: this_month
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
    }

    const startStr = ymd(startDate);
    const endStr = ymd(endDate);
    const todayStr = ymd(today);

    // Fetch transactions in timeframe
    const periodTx = await db
      .select({
        id: transactions.id,
        amountMinor: transactions.amountMinor,
        occurredOn: transactions.occurredOn,
        categoryId: transactions.categoryId,
        categoryName: categories.name,
        categoryColour: categories.colour,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.occurredOn, startStr),
          lte(transactions.occurredOn, endStr)
        )
      )
      .orderBy(desc(transactions.occurredOn));

    // Calculate Metrics
    let periodIncomeMinor = 0n;
    let periodExpenseMinor = 0n;
    let todaySpentMinor = 0n;
    let todayTxCount = 0;

    const categoryMap = new Map<string, { name: string; colour: string; spentMinor: bigint }>();

    for (const tx of periodTx) {
      const amt = BigInt(tx.amountMinor);
      if (amt > 0n) {
        periodIncomeMinor += amt;
      } else {
        const absAmt = -amt;
        periodExpenseMinor += absAmt;

        const catId = tx.categoryId || "uncategorized";
        const catName = tx.categoryName || "Uncategorized";
        const catColour = tx.categoryColour || "#94A3B8";

        const cur = categoryMap.get(catId) || { name: catName, colour: catColour, spentMinor: 0n };
        cur.spentMinor += absAmt;
        categoryMap.set(catId, cur);
      }
    }

    // "Spent today" is always about today, whatever window is selected.
    const todayTx = await db
      .select({ amountMinor: transactions.amountMinor })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.occurredOn, todayStr)));
    for (const tx of todayTx) {
      const amt = BigInt(tx.amountMinor);
      if (amt < 0n) {
        todaySpentMinor += -amt;
        todayTxCount++;
      }
    }

    const netCashflowMinor = periodIncomeMinor - periodExpenseMinor;
    const netCashflowPercentage =
      periodIncomeMinor > 0n ? Math.round(Number((netCashflowMinor * 100n) / periodIncomeMinor)) : 0;

    // Days in the window (inclusive). Burn rate uses only the days that have elapsed so far,
    // so a pay cycle that runs into the future isn't diluted by days that haven't happened.
    const dayCount = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
    const diffDays = Math.max(1, dayCount(startDate, endDate));
    const elapsedDays = Math.max(1, Math.min(diffDays, dayCount(startDate, today)));
    const dailyBurnRateMinor = (periodExpenseMinor / BigInt(elapsedDays)).toString();

    const categorySpending = Array.from(categoryMap.values()).map((c) => ({
      name: c.name,
      colour: c.colour,
      spentMinor: c.spentMinor.toString(),
    }));

    // Active Debts & Safe-To-Spend
    const activeDebts = await db
      .select()
      .from(debts)
      .where(and(eq(debts.userId, userId), eq(debts.isSettled, false)));

    const debtReservedMinor = activeDebts.reduce((sum: bigint, d: any) => sum + BigInt(d.minPaymentMinor), 0n);

    // Current Period Budget Allocations
    const curPeriod = generatePeriod(anchorDay, utcToday(today));
    const pStartStr = curPeriod.start.toISOString().split("T")[0]!;
    const [budgetPeriodRecord] = await db
      .select()
      .from(budgetPeriods)
      .where(and(eq(budgetPeriods.userId, userId), eq(budgetPeriods.startDate, pStartStr)));

    let categoryBudgetedMinor = 0n;
    if (budgetPeriodRecord) {
      const allocs = await db
        .select()
        .from(budgetAllocations)
        .where(eq(budgetAllocations.periodId, budgetPeriodRecord.id));
      categoryBudgetedMinor = allocs.reduce((sum: bigint, a: any) => sum + BigInt(a.amountMinor), 0n);
    }

    const baselineIncomeMinor = userRecord?.baselineIncomeMinor ? BigInt(userRecord.baselineIncomeMinor) : 0n;

    const sts = computeSafeToSpend({
      income: fromMinorUnits(baselineIncomeMinor, currency),
      debtReserved: fromMinorUnits(debtReservedMinor, currency),
      totalBudgeted: fromMinorUnits(categoryBudgetedMinor, currency),
    });

    // Subscriptions
    const activeSubs = await db
      .select()
      .from(userSubscriptions)
      .where(and(eq(userSubscriptions.userId, userId), eq(userSubscriptions.status, "active")));

    // Monthly-equivalent cost: yearly / 12, weekly × 52 / 12.
    const monthlyEquivalent = (s: any) => {
      const amt = BigInt(s.amountMinor);
      if (s.frequency === "yearly") return amt / 12n;
      if (s.frequency === "weekly") return (amt * 52n) / 12n;
      return amt;
    };
    const recurringMonthlyMinor = activeSubs.reduce((sum: bigint, s: any) => sum + monthlyEquivalent(s), 0n);

    // "Where your money leaks" always looks at the current pay cycle, whatever window is selected.
    const moneyLeaks = userRecord ? await loadMoneyLeaks(userRecord, now) : null;

    return {
      data: {
        currency,
        windowDays: diffDays,
        safeToSpend: {
          safeToSpendMinor: toMinorUnits(sts.safeToSpend).toString(),
          incomeMinor: baselineIncomeMinor.toString(),
          debtReservedMinor: debtReservedMinor.toString(),
          categoryBudgetedMinor: categoryBudgetedMinor.toString(),
        },
        todaySpentMinor: todaySpentMinor.toString(),
        todayTxCount,
        periodIncomeMinor: periodIncomeMinor.toString(),
        periodExpenseMinor: periodExpenseMinor.toString(),
        netCashflowMinor: netCashflowMinor.toString(),
        netCashflowPercentage,
        dailyBurnRateMinor,
        categorySpending,
        recurringMonthlyMinor: recurringMonthlyMinor.toString(),
        subscriptions: activeSubs.map((s: any) => ({
          id: s.id,
          name: s.name,
          amountMinor: s.amountMinor,
          frequency: s.frequency,
          billingDay: s.billingDay,
          categoryId: s.categoryId ?? null,
          nextBillingDate: s.nextBillingDate,
          monthlyMinor: monthlyEquivalent(s).toString(),
        })),
        moneyLeaks,
      },
    };
  });
}

/** Local calendar date as YYYY-MM-DD (toISOString would shift to UTC and can return the previous day). */
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isYmd(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(parseYmd(v).getTime());
}

function parseYmd(v: string): Date {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

/** The local calendar day expressed as a UTC-midnight Date (what generatePeriod expects). */
function utcToday(localDay: Date): Date {
  return new Date(Date.UTC(localDay.getFullYear(), localDay.getMonth(), localDay.getDate()));
}

function utcToLocal(d: Date): Date {
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
