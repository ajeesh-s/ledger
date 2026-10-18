// apps/api/src/routes/v1/settings.ts — User General Settings & Preferences API

import type { FastifyInstance } from "fastify";
import { db, users, eq } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { currencyField, intField, minorField, parseBody } from "./validation.js";

const PAYDAY_MESSAGE = "Payday must be a whole number from 1 to 28.";

const UpdateSettingsSchema = z.object({
  currency: currencyField({ known: true }).optional(),
  baseCurrency: currencyField({ known: true }).optional(),
  paydayStartDay: intField(1, 28, PAYDAY_MESSAGE).optional(),
  paydayAnchorDay: intField(1, 28, PAYDAY_MESSAGE).optional(),
  baselineIncomeMinor: minorField("usual monthly income", "nonnegative").optional(),
  locale: z.string().trim().max(35, "Locale is too long.").optional(),
});

export async function settingsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/settings — Fetch settings for the current authenticated user
  app.get("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, authReq.user.id))
      .limit(1);

    if (!user) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "User settings not found." } });
    }

    return {
      data: {
        id: user.id,
        currency: user.baseCurrency,
        baseCurrency: user.baseCurrency,
        paydayStartDay: user.paydayAnchorDay,
        paydayAnchorDay: user.paydayAnchorDay,
        baselineIncomeMinor: user.baselineIncomeMinor ? user.baselineIncomeMinor.toString() : "0",
        locale: user.locale,
        name: user.name,
        email: user.email,
      },
    };
  });

  // PATCH /v1/settings — Update user settings (currency, payday start day, etc)
  app.patch("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = parseBody(UpdateSettingsSchema, req.body);

    const updatePayload: Record<string, any> = {};

    const chosenCurrency = body.currency ?? body.baseCurrency;
    if (chosenCurrency !== undefined) {
      updatePayload["baseCurrency"] = chosenCurrency.trim().toUpperCase();
    }

    const chosenPayday = body.paydayStartDay ?? body.paydayAnchorDay;
    if (chosenPayday !== undefined) {
      updatePayload["paydayAnchorDay"] = Math.min(Math.max(chosenPayday, 1), 28);
    }

    if (body.baselineIncomeMinor !== undefined) {
      updatePayload["baselineIncomeMinor"] = body.baselineIncomeMinor;
    }

    if (body.locale !== undefined) {
      updatePayload["locale"] = body.locale;
    }

    updatePayload["updatedAt"] = new Date();

    const [updated] = await db
      .update(users)
      .set(updatePayload)
      .where(eq(users.id, authReq.user.id))
      .returning();

    return {
      data: {
        id: updated.id,
        currency: updated.baseCurrency,
        baseCurrency: updated.baseCurrency,
        paydayStartDay: updated.paydayAnchorDay,
        paydayAnchorDay: updated.paydayAnchorDay,
        baselineIncomeMinor: updated.baselineIncomeMinor ? updated.baselineIncomeMinor.toString() : "0",
        locale: updated.locale,
      },
    };
  });
}
