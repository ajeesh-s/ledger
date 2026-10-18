// apps/api/src/routes/v1/debts.ts
// Debts CRUD & Payoff Strategy Simulation API

import type { FastifyInstance } from "fastify";
import { db, debts, debtPlans, eq, and, desc } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { simulatePayoff, toMinorUnits, type DebtInput } from "@ledger/core";
import { z } from "zod";
import { currencyField, intField, minorField, nameField, parseBody, uuidField } from "./validation.js";

const aprField = z.preprocess(
  (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
  z
    .number({ required_error: "Enter the APR.", invalid_type_error: "APR must be a number from 0 to 100." })
    .finite("APR must be a number from 0 to 100.")
    .min(0, "APR must be a number from 0 to 100.")
    .max(100, "APR must be a number from 0 to 100.")
); // e.g. 18.5 for 18.5%

const debtFields = {
  name: nameField("a name"),
  currency: currencyField().default("GBP"),
  apr: aprField,
  minPaymentMinor: minorField("minimum payment", "positive"),
  dueDayOfMonth: intField(1, 31, "Due day must be a whole number from 1 to 31.").nullable().optional(),
};

const CreateDebtSchema = z.object({
  ...debtFields,
  balanceMinor: minorField("balance", "positive"),
});

// A balance of 0 is allowed on update: paying a debt down to zero settles it.
const UpdateDebtSchema = z
  .object({
    ...debtFields,
    balanceMinor: minorField("balance", "nonnegative"),
  })
  .partial()
  .extend({
    isSettled: z.boolean({ invalid_type_error: "Settled must be true or false." }).optional(),
  });

const SavePlanSchema = z.object({
  strategy: z.enum(["snowball", "avalanche", "custom"], {
    errorMap: () => ({ message: "Strategy must be snowball, avalanche or custom." }),
  }),
  extraPaymentMinor: minorField("extra payment", "nonnegative"),
  customOrderIds: z.array(uuidField("debt")).max(500).optional(),
});

export async function debtsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/debts — List active & settled debts
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;

    const userDebts = await db
      .select()
      .from(debts)
      .where(eq(debts.userId, authReq.user.id))
      .orderBy(desc(debts.createdAt));

    return { data: userDebts };
  });

  // POST /v1/debts — Create a new debt obligation
  app.post("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = parseBody(CreateDebtSchema, req.body);

    const [newDebt] = await db
      .insert(debts)
      .values({
        userId: authReq.user.id,
        name: body.name,
        currency: body.currency.toUpperCase(),
        balanceMinor: body.balanceMinor,
        apr: body.apr.toString(),
        minPaymentMinor: body.minPaymentMinor,
        openedOn: new Date().toISOString().split("T")[0]!,
      })
      .returning();

    return reply.status(201).send({ data: newDebt });
  });

  // PATCH /v1/debts/:id — Update debt details
  app.patch("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };
    const body = parseBody(UpdateDebtSchema, req.body);

    // A balance paid down to zero marks the debt as settled (unless the caller says otherwise);
    // raising the balance again re-opens it.
    let isSettled = body.isSettled;
    if (isSettled === undefined && body.balanceMinor !== undefined) {
      isSettled = body.balanceMinor <= 0n;
    }

    const [updated] = await db
      .update(debts)
      .set({
        ...body,
        isSettled,
        currency: body.currency ? body.currency.toUpperCase() : undefined,
        apr: body.apr !== undefined ? body.apr.toString() : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(debts.id, id), eq(debts.userId, authReq.user.id)))
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Debt not found." } });
    }

    return { data: updated };
  });

  // DELETE /v1/debts/:id — Delete debt obligation
  app.delete("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };

    const [deleted] = await db
      .delete(debts)
      .where(and(eq(debts.id, id), eq(debts.userId, authReq.user.id)))
      .returning();

    if (!deleted) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Debt not found." } });
    }

    return { success: true };
  });

  // GET /v1/debts/plan — Get user's saved payoff plan
  app.get("/plan", async (req) => {
    const authReq = req as AuthenticatedRequest;

    const [plan] = await db
      .select()
      .from(debtPlans)
      .where(eq(debtPlans.userId, authReq.user.id));

    return { data: plan ?? { strategy: "avalanche", extraPaymentMinor: "0" } };
  });

  // PUT /v1/debts/plan — Save payoff plan strategy & extra payment
  app.put("/plan", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const body = parseBody(SavePlanSchema, req.body);

    const [existing] = await db
      .select()
      .from(debtPlans)
      .where(eq(debtPlans.userId, authReq.user.id));

    if (existing) {
      const [updated] = await db
        .update(debtPlans)
        .set({
          strategy: body.strategy,
          extraPaymentMinor: body.extraPaymentMinor,
          customOrderIds: body.customOrderIds ?? null,
          updatedAt: new Date(),
        })
        .where(eq(debtPlans.id, existing.id))
        .returning();
      return { data: updated };
    } else {
      const [inserted] = await db
        .insert(debtPlans)
        .values({
          userId: authReq.user.id,
          strategy: body.strategy,
          extraPaymentMinor: body.extraPaymentMinor,
          customOrderIds: body.customOrderIds ?? null,
        })
        .returning();
      return { data: inserted };
    }
  });

  // POST /v1/debts/simulate — Simulate payoff timelines (Snowball vs Avalanche comparison)
  app.post("/simulate", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const { extraPaymentMinor = "0" } = (req.body ?? {}) as { extraPaymentMinor?: string };

    const activeDebts = await db
      .select()
      .from(debts)
      .where(and(eq(debts.userId, authReq.user.id), eq(debts.isSettled, false)));

    if (activeDebts.length === 0) {
      return {
        data: {
          hasDebts: false,
          snowball: null,
          avalanche: null,
        },
      };
    }

    const currency = activeDebts[0]?.currency ?? "GBP";
    let extraMinor = 0n;
    try {
      extraMinor = BigInt(String(extraPaymentMinor));
    } catch {
      extraMinor = 0n;
    }
    if (extraMinor < 0n) extraMinor = 0n;

    const formattedDebts: DebtInput[] = activeDebts.map((d: any) => ({
      id: d.id,
      name: d.name,
      balanceMinor: BigInt(d.balanceMinor),
      apr: Number(d.apr),
      minPaymentMinor: BigInt(d.minPaymentMinor),
    }));

    // Run core engine simulation for both strategies
    const snowballRes = simulatePayoff(formattedDebts, "snowball", extraMinor, currency);
    const avalancheRes = simulatePayoff(formattedDebts, "avalanche", extraMinor, currency);

    const totalBalanceMinor = activeDebts.reduce((sum: bigint, d: any) => sum + BigInt(d.balanceMinor), 0n).toString();
    const totalMinPaymentMinor = activeDebts.reduce((sum: bigint, d: any) => sum + BigInt(d.minPaymentMinor), 0n).toString();

    return {
      data: {
        hasDebts: true,
        summary: {
          totalBalanceMinor,
          totalMinPaymentMinor,
          currency,
          debtCount: activeDebts.length,
        },
        snowball: {
          strategy: "snowball",
          payoffMonths: snowballRes.payoffMonths,
          paidOff: snowballRes.paidOff,
          totalInterestPaidMinor: toMinorUnits(snowballRes.totalInterestPaid).toString(),
          months: snowballRes.months.slice(0, 120).map((m) => ({
            month: m.month,
            totalPaidMinor: toMinorUnits(m.totalPaid).toString(),
          })),
        },
        avalanche: {
          strategy: "avalanche",
          payoffMonths: avalancheRes.payoffMonths,
          paidOff: avalancheRes.paidOff,
          totalInterestPaidMinor: toMinorUnits(avalancheRes.totalInterestPaid).toString(),
          months: avalancheRes.months.slice(0, 120).map((m) => ({
            month: m.month,
            totalPaidMinor: toMinorUnits(m.totalPaid).toString(),
          })),
        },
      },
    };
  });
}
