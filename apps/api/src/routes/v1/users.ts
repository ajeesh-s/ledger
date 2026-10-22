// apps/api/src/routes/v1/users.ts — User Profile & Preferences Settings API

import type { FastifyInstance } from "fastify";
import { db, users, userModules, ledgerAccounts, eq, and } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { isDemoEmail } from "./demo.js";
import { currencyField, intField, minorField, nameField, parseBody } from "./validation.js";

const UpdateUserSchema = z.object({
  name: nameField("your name").optional(),
  baseCurrency: currencyField({ known: true }).optional(),
  paydayAnchorDay: intField(1, 28, "Payday must be a whole number from 1 to 28.").optional(),
  baselineIncomeMinor: minorField("usual monthly income", "nonnegative").optional(),
  locale: z.string().trim().max(35, "Locale is too long.").optional(),
});

const ModuleToggleSchema = z.object({
  moduleKey: z.enum(["debt", "subscriptions", "goals", "sinking_funds", "reports", "insights", "multi_currency", "attachments"]),
  isEnabled: z.boolean(),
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

    // Calm Coins is completely free: every module is on unless the user switched it off.
    const moduleKeys = ["debt", "subscriptions", "insights", "multi_currency", "reports", "goals", "sinking_funds", "attachments"] as const;
    const computedModules = moduleKeys.map((key) => {
      const explicit = modules.find((m: any) => m.moduleKey === key);
      return {
        moduleKey: key,
        isEnabled: explicit ? explicit.isEnabled : true,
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
        tourCompleted: !!user.tourCompletedAt,
        // Throwaway "Try the demo" account (deleted after 24 h).
        isDemo: isDemoEmail(user.email),
        modules: computedModules,
      },
    };
  });

  // POST /v1/users/me/tour — Remember that the user finished or dismissed the product tour
  app.post("/me/tour", async (req) => {
    const authReq = req as AuthenticatedRequest;
    await db.update(users).set({ tourCompletedAt: new Date() }).where(eq(users.id, authReq.user.id));
    return { data: { tourCompleted: true } };
  });

  // PATCH /v1/users/me — Update user profile & general settings (Currency, Payday Anchor, Baseline Income)
  app.patch("/me", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = parseBody(UpdateUserSchema, req.body);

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
    const body = parseBody(ModuleToggleSchema, req.body);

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
