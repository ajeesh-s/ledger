// apps/api/src/routes/v1/subscriptions.ts
// Subscriptions & Recurring Bills API

import type { FastifyInstance } from "fastify";
import { db, userSubscriptions, transactions, eq, and, desc, lte } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";

const CreateSubscriptionSchema = z.object({
  name: z.string().min(1).max(100),
  amountMinor: z.coerce.bigint(),
  currency: z.string().length(3).default("GBP"),
  frequency: z.enum(["monthly", "yearly", "weekly"]).default("monthly"),
  billingDay: z.number().int().min(1).max(31).nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  accountId: z.string().uuid().nullable().optional(),
  nextBillingDate: z.string().nullable().optional(),
  autoLog: z.boolean().default(false),
});

const UpdateSubscriptionSchema = CreateSubscriptionSchema.partial().extend({
  status: z.enum(["active", "paused", "cancelled"]).optional(),
});

export async function subscriptionsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/subscriptions — List active & paused recurring subscriptions
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;

    const items = await db
      .select()
      .from(userSubscriptions)
      .where(eq(userSubscriptions.userId, authReq.user.id))
      .orderBy(desc(userSubscriptions.createdAt));

    const formatted = items.map((item: any) => ({
      ...item,
      amountMinor: item.amountMinor.toString(),
    }));

    return { data: formatted };
  });

  // POST /v1/subscriptions — Add a new subscription / recurring bill
  app.post("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = CreateSubscriptionSchema.parse(req.body);

    const [inserted] = await db
      .insert(userSubscriptions)
      .values({
        userId: authReq.user.id,
        name: body.name,
        amountMinor: body.amountMinor,
        currency: body.currency.toUpperCase(),
        frequency: body.frequency,
        billingDay: body.billingDay ?? null,
        categoryId: body.categoryId ?? null,
        accountId: body.accountId ?? null,
        nextBillingDate: body.nextBillingDate ?? null,
        autoLog: body.autoLog,
        status: "active",
      })
      .returning();

    return reply.status(201).send({ data: inserted });
  });

  // PATCH /v1/subscriptions/:id — Update subscription or status
  app.patch("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };
    const body = UpdateSubscriptionSchema.parse(req.body);

    const [updated] = await db
      .update(userSubscriptions)
      .set({
        ...body,
        currency: body.currency ? body.currency.toUpperCase() : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(userSubscriptions.id, id), eq(userSubscriptions.userId, authReq.user.id)))
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Subscription not found." } });
    }

    return { data: updated };
  });

  // DELETE /v1/subscriptions/:id — Delete subscription tracking
  app.delete("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };

    const [deleted] = await db
      .delete(userSubscriptions)
      .where(and(eq(userSubscriptions.id, id), eq(userSubscriptions.userId, authReq.user.id)))
      .returning();

    if (!deleted) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Subscription not found." } });
    }

    return { success: true };
  });

  // POST /v1/subscriptions/detect — Auto-detect recurring subscriptions from transaction notes
  app.post("/detect", async (req) => {
    const authReq = req as AuthenticatedRequest;

    const userTx = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, authReq.user.id), lte(transactions.amountMinor, 0n)));

    // Simple frequency detection by matching repeating note & amount
    const frequencyMap = new Map<string, { count: number; name: string; amountMinor: string; categoryId: string | null }>();

    for (const tx of userTx) {
      if (!tx.note) continue;
      const key = `${tx.note.toLowerCase().trim()}_${tx.amountMinor}`;
      const existing = frequencyMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        frequencyMap.set(key, {
          count: 1,
          name: tx.note,
          amountMinor: tx.amountMinor.toString(),
          categoryId: tx.categoryId,
        });
      }
    }

    const detected = Array.from(frequencyMap.values())
      .filter((item) => item.count >= 2)
      .map((item) => ({
        name: item.name,
        amountMinor: item.amountMinor,
        suggestedFrequency: "monthly",
        categoryId: item.categoryId,
      }));

    return { data: detected };
  });
}
