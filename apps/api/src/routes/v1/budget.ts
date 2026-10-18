// apps/api/src/routes/v1/budget.ts
// Budget Periods, Allocations & Safe-To-Spend API routes

import type { FastifyInstance } from "fastify";
import { db, budgetPeriods, budgetAllocations, categories, debts, users, eq, and, gte, lte } from "@ledger/db";
import { generatePeriod, computeSafeToSpend, fromMinorUnits, toMinorUnits, type Money } from "@ledger/core";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { minorField, parseBody, uuidField } from "./validation.js";

const SaveAllocationsSchema = z.object({
  periodId: uuidField("budget period"),
  allocations: z
    .array(
      z.object({
        categoryId: uuidField("category"),
        // 0 is fine: an envelope set to nothing.
        amountMinor: minorField("budget amount", "nonnegative"),
        rollover: z.boolean({ invalid_type_error: "Rollover must be true or false." }).default(false),
      }),
      { required_error: "Send the budget allocations.", invalid_type_error: "Send the budget allocations as a list." }
    )
    .max(1000, "Too many budget allocations in one request."),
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

    const paydayAnchor = user.paydayAnchorDay ?? 1;

    // The period is always derived from the *current* payday anchor, so changing the
    // anchor in Settings moves the cycle immediately. (Previously any stored period
    // covering today was reused, so the old dates stuck around until it expired.)
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const todayStr = todayUtc.toISOString().split("T")[0]!;
    const generated = generatePeriod(paydayAnchor, todayUtc);
    const startStr = generated.start.toISOString().split("T")[0]!;
    const endStr = generated.end.toISOString().split("T")[0]!;

    const [existingPeriod] = await db
      .select()
      .from(budgetPeriods)
      .where(and(eq(budgetPeriods.userId, user.id), eq(budgetPeriods.startDate, startStr)));

    if (existingPeriod) {
      if (existingPeriod.endDate === endStr) return { data: existingPeriod };
      const [fixed] = await db
        .update(budgetPeriods)
        .set({ endDate: endStr })
        .where(eq(budgetPeriods.id, existingPeriod.id))
        .returning();
      return { data: fixed ?? existingPeriod };
    }

    // A period from a previous anchor that still covers today: carry its envelopes
    // over so changing payday doesn't wipe the user's budget.
    const [overlapping] = await db
      .select()
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, user.id),
          lte(budgetPeriods.startDate, todayStr),
          gte(budgetPeriods.endDate, todayStr)
        )
      );

    const [newPeriod] = await db
      .insert(budgetPeriods)
      .values({
        userId: user.id,
        startDate: startStr,
        endDate: endStr,
        incomeActualMinor: user.baselineIncomeMinor ?? null,
      })
      .returning();

    if (overlapping && newPeriod) {
      const prevAllocs = await db
        .select()
        .from(budgetAllocations)
        .where(eq(budgetAllocations.periodId, overlapping.id));
      if (prevAllocs.length > 0) {
        await db.insert(budgetAllocations).values(
          prevAllocs.map((a: any) => ({
            periodId: newPeriod.id,
            categoryId: a.categoryId,
            amountMinor: a.amountMinor,
            rollover: a.rollover,
          }))
        );
      }
    }

    return { data: newPeriod };
  });

  // GET /v1/budget/allocations — Get allocations for a specific period (with category metadata)
  app.get("/allocations", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const { periodId } = req.query as { periodId: string };

    if (!periodId) {
      return { data: [] };
    }

    const [ownPeriod] = await db
      .select({ id: budgetPeriods.id })
      .from(budgetPeriods)
      .where(and(eq(budgetPeriods.id, periodId), eq(budgetPeriods.userId, authReq.user.id)));
    if (!ownPeriod) {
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
  app.put("/allocations", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = parseBody(SaveAllocationsSchema, req.body);

    // Only allow writing to the caller's own budget period.
    const [ownPeriod] = await db
      .select({ id: budgetPeriods.id })
      .from(budgetPeriods)
      .where(and(eq(budgetPeriods.id, body.periodId), eq(budgetPeriods.userId, authReq.user.id)));
    if (!ownPeriod) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Budget period not found." } });
    }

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
        .innerJoin(budgetPeriods, eq(budgetAllocations.periodId, budgetPeriods.id))
        .where(and(eq(budgetAllocations.periodId, periodId), eq(budgetPeriods.userId, user.id)));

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
