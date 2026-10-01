// apps/api/src/routes/v1/users.ts — User Profile & Preferences Settings API

import type { FastifyInstance } from "fastify";
import { db, users, userModules, subscriptions, ledgerAccounts, eq, and } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";

const UpdateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  baseCurrency: z.string().length(3).optional(),
  paydayAnchorDay: z.number().int().min(1).max(28).optional(),
  baselineIncomeMinor: z.coerce.bigint().optional(),
  locale: z.string().optional(),
});

const ModuleToggleSchema = z.object({
  moduleKey: z.enum(["debt", "goals", "sinking_funds", "reports", "insights", "multi_currency", "attachments"]),
  isEnabled: z.boolean(),
});

const PlanUpdateSchema = z.object({
  planTier: z.enum(["free", "pro"]),
});

export async function usersRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/users/me — Fetch authenticated user profile & settings
  app.get("/me", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, authReq.user.id))
      .limit(1);

    if (!user) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "User not found." } });
    }

    let modules: any[] = [];
    try {
      modules = await db
        .select()
        .from(userModules)
        .where(eq(userModules.userId, authReq.user.id));
    } catch (_) {
      modules = [];
    }

    // Get plan tier — always read from subscriptions table (source of truth)
    let planTier: "free" | "pro" = "free";
    try {
      const [sub] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, authReq.user.id))
        .limit(1);
      if (sub?.plan === "pro") {
        planTier = "pro";
      }
    } catch (_) {}

    const isPro = planTier === "pro";
    const moduleKeys = ["debt", "subscriptions", "insights", "multi_currency", "reports", "goals", "sinking_funds", "attachments"] as const;
    const computedModules = moduleKeys.map((key) => {
      const explicit = modules.find((m: any) => m.moduleKey === key);
      const isCore = key === "debt" || key === "subscriptions";
      const defaultState = isCore || isPro;
      return {
        moduleKey: key,
        isEnabled: explicit ? explicit.isEnabled : defaultState,
      };
    });

    return {
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        locale: user.locale,
        baseCurrency: user.baseCurrency,
        paydayAnchorDay: user.paydayAnchorDay,
        baselineIncomeMinor: user.baselineIncomeMinor ? user.baselineIncomeMinor.toString() : "0",
        planTier,
        modules: computedModules,
      },
    };
  });

  // PATCH /v1/users/me/plan — Upgrade / Downgrade self user subscription plan
  app.patch("/me/plan", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = PlanUpdateSchema.parse(req.body);

    const [existing] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, authReq.user.id))
      .limit(1);

    if (existing) {
      await db
        .update(subscriptions)
        .set({
          plan: body.planTier,
          status: "active",
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.userId, authReq.user.id));
    } else {
      await db.insert(subscriptions).values({
        userId: authReq.user.id,
        plan: body.planTier,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    return { success: true, message: `Plan updated to ${body.planTier}`, planTier: body.planTier };
  });

  // PATCH /v1/users/me — Update user profile & general settings (Currency, Payday Anchor, Baseline Income)
  app.patch("/me", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = UpdateUserSchema.parse(req.body);

    const updatePayload: Record<string, any> = {};
    if (body.name !== undefined) updatePayload["name"] = body.name;
    if (body.baseCurrency !== undefined) updatePayload["baseCurrency"] = body.baseCurrency.toUpperCase();
    if (body.paydayAnchorDay !== undefined) updatePayload["paydayAnchorDay"] = body.paydayAnchorDay;
    if (body.baselineIncomeMinor !== undefined) updatePayload["baselineIncomeMinor"] = body.baselineIncomeMinor;
    if (body.locale !== undefined) updatePayload["locale"] = body.locale;

    updatePayload["updatedAt"] = new Date();

    const [updated] = await db
      .update(users)
      .set(updatePayload)
      .where(eq(users.id, authReq.user.id))
      .returning();

    return {
      data: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        locale: updated.locale,
        baseCurrency: updated.baseCurrency,
        paydayAnchorDay: updated.paydayAnchorDay,
        baselineIncomeMinor: updated.baselineIncomeMinor ? updated.baselineIncomeMinor.toString() : "0",
      },
    };
  });

  // POST /v1/users/modules — Toggle specific module
  app.post("/modules", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const body = ModuleToggleSchema.parse(req.body);

    await db
      .insert(userModules)
      .values({
        userId: authReq.user.id,
        moduleKey: body.moduleKey,
        isEnabled: body.isEnabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [userModules.userId, userModules.moduleKey],
        set: { isEnabled: body.isEnabled, updatedAt: new Date() },
      });

    return { success: true };
  });
}
