// apps/api/src/routes/v1/accounts.ts
// Ledger accounts CRUD — user-defined labels (Cash, Card, Savings)

import type { FastifyInstance } from "fastify";
import { db, ledgerAccounts, eq, and, desc } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { currencyField, intField, nameField, parseBody } from "./validation.js";

const CreateAccountSchema = z.object({
  name: nameField("an account name"),
  currency: currencyField().optional(),
  sortOrder: intField(-1_000_000, 1_000_000, "Sort order must be a whole number.").optional(),
});

const UpdateAccountSchema = CreateAccountSchema.partial().extend({
  isArchived: z.boolean({ invalid_type_error: "Archived must be true or false." }).optional(),
});

export async function accountsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/accounts — List active user accounts
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const userAccounts = await db
      .select()
      .from(ledgerAccounts)
      .where(
        and(
          eq(ledgerAccounts.userId, authReq.user.id),
          eq(ledgerAccounts.isArchived, false)
        )
      )
      .orderBy(ledgerAccounts.sortOrder, desc(ledgerAccounts.createdAt));

    return { data: userAccounts };
  });

  // POST /v1/accounts — Create account label (inherits single baseCurrency)
  app.post("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = parseBody(CreateAccountSchema, req.body);
    const accountCurrency = (body.currency || authReq.user.baseCurrency || "USD").toUpperCase();

    const [newAccount] = await db
      .insert(ledgerAccounts)
      .values({
        userId: authReq.user.id,
        name: body.name,
        currency: accountCurrency,
        sortOrder: body.sortOrder ?? 0,
      })
      .returning();

    return reply.status(201).send({ data: newAccount });
  });

  // PATCH /v1/accounts/:id — Update account label
  app.patch("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };
    const body = parseBody(UpdateAccountSchema, req.body);

    const [updated] = await db
      .update(ledgerAccounts)
      .set({
        ...body,
        currency: body.currency ? body.currency.toUpperCase() : undefined,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(ledgerAccounts.id, id),
          eq(ledgerAccounts.userId, authReq.user.id)
        )
      )
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Account not found." } });
    }

    return { data: updated };
  });

  // DELETE /v1/accounts/:id — Soft-delete (archive) account
  app.delete("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };

    const [archived] = await db
      .update(ledgerAccounts)
      .set({ isArchived: true, updatedAt: new Date() })
      .where(
        and(
          eq(ledgerAccounts.id, id),
          eq(ledgerAccounts.userId, authReq.user.id)
        )
      )
      .returning();

    if (!archived) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Account not found." } });
    }

    return { success: true };
  });
}
