// apps/api/src/routes/v1/transactions.ts
// Transactions CRUD — idempotency handling, filters, pagination, bigint minor-unit storage

import type { FastifyInstance } from "fastify";
import { db, transactions, idempotencyKeys, eq, and, gte, lte, desc, sql, ledgerAccounts } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";

const TransactionQuerySchema = z.object({
  accountId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(5000).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const CreateTransactionSchema = z.object({
  clientId: z.string().uuid().optional(),
  accountId: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional(),
  amountMinor: z.coerce.bigint(),
  currency: z.string().length(3).optional(),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).nullable().optional(),
  idempotencyKey: z.string().optional(),
});

const UpdateTransactionSchema = CreateTransactionSchema.partial();

/** True when the account exists and belongs to the user (prevents logging against someone else's account). */
async function ownsAccount(userId: string, accountId: string) {
  const [acc] = await db
    .select({ id: ledgerAccounts.id })
    .from(ledgerAccounts)
    .where(and(eq(ledgerAccounts.id, accountId), eq(ledgerAccounts.userId, userId)))
    .limit(1);
  return !!acc;
}

const ACCOUNT_NOT_FOUND = { error: { code: "NOT_FOUND", message: "Account not found." } };

export async function transactionsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/transactions — List user transactions with filters & pagination
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const query = TransactionQuerySchema.parse(req.query);

    const conditions = [eq(transactions.userId, authReq.user.id)];

    if (query.accountId) {
      conditions.push(eq(transactions.accountId, query.accountId));
    }
    if (query.categoryId) {
      conditions.push(eq(transactions.categoryId, query.categoryId));
    }
    if (query.startDate) {
      conditions.push(gte(transactions.occurredOn, query.startDate));
    }
    if (query.endDate) {
      conditions.push(lte(transactions.occurredOn, query.endDate));
    }
    if (query.search) {
      conditions.push(sql`LOWER(${transactions.note}) LIKE ${`%${query.search.toLowerCase()}%`}`);
    }

    const data = await db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
      .limit(query.limit)
      .offset(query.offset);

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(transactions)
      .where(and(...conditions));

    const total = countResult[0]?.count ?? 0;

    return {
      data,
      meta: {
        total,
        limit: query.limit,
        offset: query.offset,
        hasMore: query.offset + data.length < total,
      },
    };
  });

  // POST /v1/transactions — Create transaction (idempotency key safety)
  app.post("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const headerIdempotencyKey = req.headers["x-idempotency-key"] as string | undefined;
    const body = CreateTransactionSchema.parse(req.body);
    const key = headerIdempotencyKey || body.idempotencyKey;

    if (!(await ownsAccount(authReq.user.id, body.accountId))) {
      return reply.status(404).send(ACCOUNT_NOT_FOUND);
    }

    if (key) {
      // Check existing idempotency key
      const [existingKey] = await db
        .select()
        .from(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.key, key),
            eq(idempotencyKeys.userId, authReq.user.id)
          )
        );

      if (existingKey) {
        // Return existing resource
        const [existingTx] = await db
          .select()
          .from(transactions)
          .where(eq(transactions.id, existingKey.resourceId));

        if (existingTx) {
          return reply.status(200).send({ data: existingTx, idempotencyReplay: true });
        }
      }
    }

    // Insert new transaction
    const txClientId = body.clientId ?? crypto.randomUUID();
    const txCurrency = (body.currency || authReq.user.baseCurrency || "USD").toUpperCase();

    const [newTx] = await db
      .insert(transactions)
      .values({
        clientId: txClientId,
        userId: authReq.user.id,
        accountId: body.accountId,
        categoryId: body.categoryId ?? null,
        amountMinor: body.amountMinor,
        currency: txCurrency,
        occurredOn: body.occurredOn,
        note: body.note ?? null,
      })
      .returning();

    if (key && newTx) {
      // Record idempotency key (expires in 24 hours)
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await db.insert(idempotencyKeys).values({
        key,
        userId: authReq.user.id,
        resourceId: newTx.id,
        resourceType: "transaction",
        expiresAt,
      });
    }

    return reply.status(201).send({ data: newTx });
  });

  // PATCH /v1/transactions/:id — Update transaction
  app.patch("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };
    const body = UpdateTransactionSchema.parse(req.body);

    if (body.accountId && !(await ownsAccount(authReq.user.id, body.accountId))) {
      return reply.status(404).send(ACCOUNT_NOT_FOUND);
    }

    const [updated] = await db
      .update(transactions)
      .set({
        ...body,
        currency: body.currency ? body.currency.toUpperCase() : undefined,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, authReq.user.id)
        )
      )
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Transaction not found." } });
    }

    return { data: updated };
  });

  // DELETE /v1/transactions/:id — Delete transaction
  app.delete("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };

    const [deleted] = await db
      .delete(transactions)
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, authReq.user.id)
        )
      )
      .returning();

    if (!deleted) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Transaction not found." } });
    }

    return { success: true };
  });
}
