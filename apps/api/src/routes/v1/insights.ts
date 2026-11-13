// apps/api/src/routes/v1/insights.ts
// Financial Insights & Analytics API

import type { FastifyInstance } from "fastify";
import {
  db,
  users,
  budgetPeriods,
  budgetAllocations,
  categories,
  debts,
  transactions,
  userSubscriptions,
  eq,
  and,
  or,
  desc,
  gte,
  lte,
  isNull,
  sql,
} from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import {
  runInsightRules,
  defaultInsightRules,
  generatePeriod,
  computeSafeToSpend,
  fromMinorUnits,
  toMinorUnits,
  computeMoneyLeaks,
  type FinancialSummaryInput,
  type MoneyLeaksReport,
} from "@ledger/core";

type UserRow = {
  id: string;
  baseCurrency?: string | null;
  paydayAnchorDay?: number | null;
  baselineIncomeMinor?: bigint | null;
};

/** Local calendar date as YYYY-MM-DD (same convention as the dashboard). */
function localYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * "Money leaks" for a user: loads the current pay cycle plus the three before it (the window the rules
 * compare against), the user's categories and active subscriptions, and runs the pure leak rules.
 * Four small queries; transactions are limited to the user's base currency and the ~4-cycle window.
 */
export async function loadMoneyLeaks(user: UserRow, now: Date = new Date()): Promise<MoneyLeaksReport> {
  const currency = user.baseCurrency ?? "GBP";
  const anchorDay = user.paydayAnchorDay ?? 1;
  const today = localYmd(now);
  // generatePeriod expects the local calendar day as a UTC-midnight date.
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  let start = generatePeriod(anchorDay, todayUtc).start;
  for (let i = 0; i < 3; i++) start = generatePeriod(anchorDay, new Date(start.getTime() - 86_400_000)).start;
  const since = start.toISOString().slice(0, 10);

  const [txRows, catRows, subRows, firstRows] = await Promise.all([
    db
      .select({
        amountMinor: transactions.amountMinor,
        occurredOn: transactions.occurredOn,
        categoryId: transactions.categoryId,
        note: transactions.note,
        currency: transactions.currency,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, user.id),
          eq(transactions.currency, currency),
          gte(transactions.occurredOn, since),
          lte(transactions.occurredOn, today)
        )
      ),
    db
      .select({
        id: categories.id,
        name: categories.name,
        parentId: categories.parentId,
        kind: categories.kind,
        iconKey: categories.iconKey,
        colour: categories.colour,
      })
      .from(categories)
      .where(or(eq(categories.userId, user.id), isNull(categories.userId))),
    db
      .select({
        id: userSubscriptions.id,
        name: userSubscriptions.name,
        amountMinor: userSubscriptions.amountMinor,
        frequency: userSubscriptions.frequency,
        categoryId: userSubscriptions.categoryId,
        status: userSubscriptions.status,
        currency: userSubscriptions.currency,
      })
      .from(userSubscriptions)
      .where(and(eq(userSubscriptions.userId, user.id), eq(userSubscriptions.status, "active"))),
    db
      .select({ first: sql<string | null>`min(${transactions.occurredOn})` })
      .from(transactions)
      .where(eq(transactions.userId, user.id)),
  ]);

  const firstRaw = firstRows[0]?.first as unknown;
  const firstActivityOn =
    firstRaw instanceof Date ? firstRaw.toISOString().slice(0, 10) : typeof firstRaw === "string" ? firstRaw.slice(0, 10) : null;

  return computeMoneyLeaks({
    currency,
    today,
    paydayAnchorDay: anchorDay,
    baselineIncomeMinor: user.baselineIncomeMinor ? BigInt(user.baselineIncomeMinor) : 0n,
    firstActivityOn,
    transactions: txRows.map((t: any) => ({
      amountMinor: BigInt(t.amountMinor),
      occurredOn: String(t.occurredOn).slice(0, 10),
      categoryId: t.categoryId ?? null,
      note: t.note ?? null,
      currency: t.currency ?? null,
    })),
    categories: catRows.map((c: any) => ({
      id: c.id,
      name: c.name,
      parentId: c.parentId ?? null,
      kind: c.kind,
      iconKey: c.iconKey ?? null,
      colour: c.colour ?? null,
    })),
    subscriptions: subRows.map((s: any) => ({
      id: s.id,
      name: s.name,
      amountMinor: BigInt(s.amountMinor),
      frequency: s.frequency,
      categoryId: s.categoryId ?? null,
      status: s.status,
      currency: s.currency ?? null,
    })),
  });
}

export async function insightsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/insights — Evaluates financial state & returns active rules-based insights
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;

    const [userRecord] = await db
      .select()
      .from(users)
      .where(eq(users.id, authReq.user.id));

    const anchorDay = userRecord?.paydayAnchorDay ?? 1;
    const curPeriod = generatePeriod(anchorDay, new Date());
    const startDateStr = curPeriod.start.toISOString().split("T")[0]!;
    const endDateStr = curPeriod.end.toISOString().split("T")[0]!;

    const [period] = await db
      .select()
      .from(budgetPeriods)
      .where(and(eq(budgetPeriods.userId, authReq.user.id), eq(budgetPeriods.startDate, startDateStr)));

    // Fetch allocations
    const allocs = period
      ? await db
          .select({
            categoryId: budgetAllocations.categoryId,
            amountMinor: budgetAllocations.amountMinor,
            categoryName: categories.name,
          })
          .from(budgetAllocations)
          .innerJoin(categories, eq(budgetAllocations.categoryId, categories.id))
          .where(eq(budgetAllocations.periodId, period.id))
      : [];

    // Fetch transactions in this period
    const periodTx = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, authReq.user.id),
          gte(transactions.occurredOn, startDateStr),
          lte(transactions.occurredOn, endDateStr)
        )
      );

    // Compute spent per category (expense transactions have negative amountMinor or category linked)
    const categorySpendsMap = new Map<string, bigint>();
    for (const tx of periodTx) {
      const amt = BigInt(tx.amountMinor);
      if (amt < 0n && tx.categoryId) {
        const absAmt = amt < 0n ? -amt : amt;
        const cur = categorySpendsMap.get(tx.categoryId) ?? 0n;
        categorySpendsMap.set(tx.categoryId, cur + absAmt);
      }
    }

    const categorySpends = allocs.map((a: any) => ({
      categoryId: a.categoryId,
      categoryName: a.categoryName,
      budgetedMinor: BigInt(a.amountMinor),
      spentMinor: categorySpendsMap.get(a.categoryId) ?? 0n,
    }));

    // Fetch active debts
    const activeDebts = await db
      .select()
      .from(debts)
      .where(and(eq(debts.userId, authReq.user.id), eq(debts.isSettled, false)));

    const highestApr = activeDebts.reduce((max: number, d: any) => Math.max(max, Number(d.apr)), 0);

    const baselineIncomeMinor = userRecord?.baselineIncomeMinor ? BigInt(userRecord.baselineIncomeMinor) : 0n;
    const debtReservedMinor = activeDebts.reduce((sum: bigint, d: any) => sum + BigInt(d.minPaymentMinor), 0n);
    const totalAllocatedMinor = allocs.reduce((sum: bigint, a: any) => sum + BigInt(a.amountMinor), 0n);
    const currency = userRecord?.baseCurrency ?? "GBP";

    const stsResult = computeSafeToSpend({
      income: fromMinorUnits(baselineIncomeMinor, currency),
      debtReserved: fromMinorUnits(debtReservedMinor, currency),
      totalBudgeted: fromMinorUnits(totalAllocatedMinor, currency),
    });

    const safeToSpendMinor = toMinorUnits(stsResult.safeToSpend);

    const inputPayload: FinancialSummaryInput = {
      safeToSpendMinor,
      baselineIncomeMinor,
      currency,
      categorySpends,
      activeDebtCount: activeDebts.length,
      highestApr,
    };

    const activeInsights = runInsightRules(defaultInsightRules, inputPayload);

    // Added field (backward compatible): "money leaks" with their own summary and cycle context.
    const moneyLeaks = userRecord ? await loadMoneyLeaks(userRecord) : null;

    return { data: activeInsights, moneyLeaks };
  });

  // GET /v1/insights/trends — Monthly cashflow & category breakdown analytics
  app.get("/trends", async (req) => {
    const authReq = req as AuthenticatedRequest;

    const userTx = await db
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
      .where(eq(transactions.userId, authReq.user.id))
      .orderBy(desc(transactions.occurredOn));

    const categoryTotals: Record<string, { name: string; colour: string; totalMinor: bigint }> = {};
    let totalIncomeMinor = 0n;
    let totalExpenseMinor = 0n;

    for (const tx of userTx) {
      const amt = BigInt(tx.amountMinor);
      if (amt > 0n) {
        totalIncomeMinor += amt;
      } else {
        const absAmt = -amt;
        totalExpenseMinor += absAmt;
        const catId = tx.categoryId ?? "uncategorized";
        const catName = tx.categoryName ?? "Uncategorized";
        const catColour = tx.categoryColour ?? "#94A3B8";

        if (!categoryTotals[catId]) {
          categoryTotals[catId] = { name: catName, colour: catColour, totalMinor: 0n };
        }
        categoryTotals[catId].totalMinor += absAmt;
      }
    }

    const categoryBreakdown = Object.entries(categoryTotals).map(([id, data]) => ({
      categoryId: id,
      name: data.name,
      colour: data.colour,
      totalMinor: data.totalMinor.toString(),
    }));

    return {
      data: {
        summary: {
          totalIncomeMinor: totalIncomeMinor.toString(),
          totalExpenseMinor: totalExpenseMinor.toString(),
          netCashflowMinor: (totalIncomeMinor - totalExpenseMinor).toString(),
        },
        categoryBreakdown,
      },
    };
  });
}
