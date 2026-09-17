// apps/api/src/routes/v1/budget.ts
// Budget Periods, Allocations & Safe-To-Spend API routes

import type { FastifyInstance } from "fastify";
import { db, budgetPeriods, budgetAllocations, categories, debts, users, eq, and, gte, lte } from "@ledger/db";
import { generatePeriod, computeSafeToSpend, fromMinorUnits, toMinorUnits, type Money } from "@ledger/core";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";

const SaveAllocationsSchema = z.object({
  periodId: z.string().uuid(),
  allocations: z.array(
    z.object({
      categoryId: z.string().uuid(),
      amountMinor: z.coerce.bigint(),
      rollover: z.boolean().default(false),
    })
  ),
});

export async function budgetRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/budget/periods/current — Get or generate the current active budget period
  app.get("/periods/current", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, authReq.user.id));

    if (!user) {
      throw new Error("User not found");
    }

    const todayStr = new Date().toISOString().split("T")[0]!;
    const paydayAnchor = user.paydayAnchorDay ?? 1;

    // Check if there is an existing period covering today
    const [existingPeriod] = await db
      .select()
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, user.id),
          lte(budgetPeriods.startDate, todayStr),
          gte(budgetPeriods.endDate, todayStr)
        )
      );

    if (existingPeriod) {
      return { data: existingPeriod };
    }

    // Generate new budget period based on payday anchor
    const generated = generatePeriod(paydayAnchor, new Date());

    const [newPeriod] = await db
      .insert(budgetPeriods)
      .values({
        userId: user.id,
        startDate: generated.start.toISOString().split("T")[0]!,
        endDate: generated.end.toISOString().split("T")[0]!,
        incomeActualMinor: user.baselineIncomeMinor ?? null,
      })
      .returning();

    return { data: newPeriod };
  });

  // GET /v1/budget/allocations — Get allocations for a specific period (with category metadata)
  app.get("/allocations", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const { periodId } = req.query as { periodId: string };

    if (!periodId) {
      return { data: [] };
    }

    const allocations = await db
      .select({
        id: budgetAllocations.id,
        periodId: budgetAllocations.periodId,
        categoryId: budgetAllocations.categoryId,
        amountMinor: budgetAllocations.amountMinor,
        rollover: budgetAllocations.rollover,
        categoryName: categories.name,
        categoryKind: categories.kind,
        categoryColour: categories.colour,
        categoryIconKey: categories.iconKey,
      })
      .from(budgetAllocations)
      .innerJoin(categories, eq(budgetAllocations.categoryId, categories.id))
      .where(eq(budgetAllocations.periodId, periodId));

    return { data: allocations };
  });

  // PUT /v1/budget/allocations — Upsert allocations for a period
  app.put("/allocations", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const body = SaveAllocationsSchema.parse(req.body);

    for (const alloc of body.allocations) {
      const [existing] = await db
        .select()
        .from(budgetAllocations)
        .where(
          and(
            eq(budgetAllocations.periodId, body.periodId),
            eq(budgetAllocations.categoryId, alloc.categoryId)
          )
        );

      if (existing) {
        await db
          .update(budgetAllocations)
          .set({
            amountMinor: alloc.amountMinor,
            rollover: alloc.rollover,
          })
          .where(eq(budgetAllocations.id, existing.id));
      } else {
        await db.insert(budgetAllocations).values({
          periodId: body.periodId,
          categoryId: alloc.categoryId,
          amountMinor: alloc.amountMinor,
          rollover: alloc.rollover,
        });
      }
    }

    return { success: true };
  });

  // GET /v1/budget/safe-to-spend — Compute real-time Safe-To-Spend figure
  app.get("/safe-to-spend", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const { periodId } = req.query as { periodId?: string };

    const [user] = await db.select().from(users).where(eq(users.id, authReq.user.id));
    if (!user) throw new Error("User not found");

    const currency = user.baseCurrency ?? "GBP";

    // 1. Current income (baseline or actual)
    const incomeMinor = user.baselineIncomeMinor ?? 0n;

    // 2. Minimum debt obligations total
    const userDebts = await db
      .select({ minPayment: debts.minPaymentMinor })
      .from(debts)
      .where(and(eq(debts.userId, user.id), eq(debts.isSettled, false)));

    const debtReservedMinor = userDebts.reduce((sum: bigint, d: any) => sum + BigInt(d.minPayment), 0n);

    // 3. Total budgeted allocations for period
    let budgetedMinor = 0n;
    if (periodId) {
      const allocs = await db
        .select({ amount: budgetAllocations.amountMinor })
        .from(budgetAllocations)
        .where(eq(budgetAllocations.periodId, periodId));

      budgetedMinor = allocs.reduce((sum: bigint, a: any) => sum + BigInt(a.amount), 0n);
    }

    const income: Money = fromMinorUnits(incomeMinor, currency);
    const debtReserved: Money = fromMinorUnits(debtReservedMinor, currency);
    const totalBudgeted: Money = fromMinorUnits(budgetedMinor, currency);

    const result = computeSafeToSpend({
      income,
      debtReserved,
      totalBudgeted,
    });

    return {
      data: {
        safeToSpendMinor: toMinorUnits(result.safeToSpend).toString(),
        afterDebtMinor: toMinorUnits(result.afterDebt).toString(),
        incomeMinor: incomeMinor.toString(),
        debtReservedMinor: debtReservedMinor.toString(),
        budgetedMinor: budgetedMinor.toString(),
        currency,
      },
    };
  });
}
