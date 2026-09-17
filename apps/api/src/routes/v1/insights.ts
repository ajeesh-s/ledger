// apps/api/src/routes/v1/insights.ts
// Financial Insights & Analytics API

import type { FastifyInstance } from "fastify";
import { db, users, budgetPeriods, budgetAllocations, categories, debts, transactions, eq, and, desc, gte, lte } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import {
  runInsightRules,
  defaultInsightRules,
  generatePeriod,
  computeSafeToSpend,
  fromMinorUnits,
  toMinorUnits,
  type FinancialSummaryInput,
} from "@ledger/core";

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

    return { data: activeInsights };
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
