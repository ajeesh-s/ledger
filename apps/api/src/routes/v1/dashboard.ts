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

    // Calculate Date Range based on timeframe
    const now = new Date();
    let startDate: Date;
    let endDate: Date = now;

    if (timeframe === "today") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (timeframe === "this_week") {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      startDate = new Date(now.setDate(diff));
    } else if (timeframe === "payday_cycle") {
      const curPeriod = generatePeriod(anchorDay, now);
      startDate = curPeriod.start;
      endDate = curPeriod.end;
    } else if (timeframe === "custom" && query.startDate && query.endDate) {
      startDate = new Date(query.startDate);
      endDate = new Date(query.endDate);
    } else {
      // Default: this_month
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const startStr = startDate.toISOString().split("T")[0]!;
    const endStr = endDate.toISOString().split("T")[0]!;
    const todayStr = new Date().toISOString().split("T")[0]!;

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
      if (tx.occurredOn === todayStr && amt < 0n) {
        todaySpentMinor += -amt;
        todayTxCount++;
      }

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

    const netCashflowMinor = periodIncomeMinor - periodExpenseMinor;
    const netCashflowPercentage =
      periodIncomeMinor > 0n ? Math.round(Number((netCashflowMinor * 100n) / periodIncomeMinor)) : 0;

    const diffDays = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
    const dailyBurnRateMinor = (periodExpenseMinor / BigInt(diffDays)).toString();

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
    const curPeriod = generatePeriod(anchorDay, now);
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

    const recurringMonthlyMinor = activeSubs.reduce((sum: bigint, s: any) => sum + BigInt(s.amountMinor), 0n);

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
        })),
      },
    };
  });
}
