// apps/api/src/routes/v1/transactions.ts
// Transactions CRUD — idempotency handling, filters, pagination, bigint minor-unit storage

import type { FastifyInstance } from "fastify";
import { db, transactions, idempotencyKeys, categories, eq, and, or, gte, lte, desc, sql, isNull, inArray, ledgerAccounts } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { currencyField, dateField, humanZodMessage, minorField, noteField, parseBody, uuidField, ValidationError } from "./validation.js";

const TransactionQuerySchema = z.object({
  accountId: uuidField("account").optional(),
  categoryId: uuidField("category").optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid start date (YYYY-MM-DD).").optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid end date (YYYY-MM-DD).").optional(),
  search: z.string().max(200, "Keep the search under 200 characters.").optional(),
  limit: z.coerce.number().int().min(1).max(5000).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const CreateTransactionSchema = z.object({
  clientId: z.string().uuid("Client id must be a UUID.").optional(),
  accountId: uuidField("account"),
  categoryId: uuidField("category").nullable().optional(),
  amountMinor: minorField("amount", "nonzero"),
  currency: currencyField().optional(),
  occurredOn: dateField("date"),
  note: noteField(500),
  idempotencyKey: z.string().max(200, "Idempotency key is too long.").optional(),
});

const UpdateTransactionSchema = CreateTransactionSchema.partial();

/** Max rows per statement import (one request, one database transaction). */
export const IMPORT_MAX_ROWS = 5000;

const ImportRowSchema = z.object({
  // Stable per row so a retried import never creates duplicates (unique per user).
  clientId: z.string().uuid("Each row needs a valid client id."),
  occurredOn: dateField("date"),
  amountMinor: minorField("amount", "nonzero"),
  note: noteField(500),
  categoryId: uuidField("category").nullable().optional(),
});

const ImportSchema = z.object({
  accountId: uuidField("account"),
  rows: z
    .array(ImportRowSchema)
    .min(1, "There's nothing to import.")
    .max(IMPORT_MAX_ROWS, `Import at most ${IMPORT_MAX_ROWS} rows at a time.`),
});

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
    const query = parseBody(TransactionQuerySchema, req.query);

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
    const body = parseBody(CreateTransactionSchema, req.body);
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

  // POST /v1/transactions/import — Save a reviewed bank statement in one go.
  // All rows are validated first; then everything is written in a single database transaction,
  // so either every row is saved or none is. Rows whose clientId already exists are skipped (safe retry).
  app.post("/import", { bodyLimit: 10 * 1024 * 1024 }, async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = ImportSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      // Point at the statement row so the message is actionable ("Row 12: Use a valid date.").
      const issue = parsed.error.issues[0];
      const rowIndex = issue?.path[0] === "rows" && typeof issue.path[1] === "number" ? issue.path[1] : null;
      const message = humanZodMessage(parsed.error);
      throw new ValidationError(rowIndex === null ? message : `Row ${rowIndex + 1}: ${message}`, parsed.error.issues);
    }
    const body = parsed.data;
    const userId = authReq.user.id;

    const [account] = await db
      .select()
      .from(ledgerAccounts)
      .where(and(eq(ledgerAccounts.id, body.accountId), eq(ledgerAccounts.userId, userId)))
      .limit(1);
    if (!account) return reply.status(404).send(ACCOUNT_NOT_FOUND);

    // Every category must be the user's own or a shared default.
    const categoryIds = [...new Set(body.rows.map((r) => r.categoryId).filter((id): id is string => !!id))];
    if (categoryIds.length) {
      const visible = await db
        .select({ id: categories.id })
        .from(categories)
        .where(and(inArray(categories.id, categoryIds), or(eq(categories.userId, userId), isNull(categories.userId))));
      const ok = new Set(visible.map((c: { id: string }) => c.id));
      const missing = categoryIds.filter((id) => !ok.has(id));
      if (missing.length) {
        return reply.status(400).send({
          error: { code: "VALIDATION_ERROR", message: "Some rows use a category that doesn't exist. Pick the category again." },
        });
      }
    }

    // Duplicate client ids inside the same request would violate the unique index.
    const seen = new Set<string>();
    for (const r of body.rows) {
      if (seen.has(r.clientId)) {
        return reply.status(400).send({ error: { code: "VALIDATION_ERROR", message: "Two rows share the same id." } });
      }
      seen.add(r.clientId);
    }

    const already = await db
      .select({ clientId: transactions.clientId })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), inArray(transactions.clientId, [...seen])));
    const alreadySet = new Set(already.map((t: { clientId: string }) => t.clientId));
    const toInsert = body.rows.filter((r) => !alreadySet.has(r.clientId));

    const currency = (account.currency || authReq.user.baseCurrency || "USD").toUpperCase();
    await db.transaction(async (tx: typeof db) => {
      // Insert in chunks to keep each statement a reasonable size.
      for (let i = 0; i < toInsert.length; i += 500) {
        await tx.insert(transactions).values(
          toInsert.slice(i, i + 500).map((r) => ({
            clientId: r.clientId,
            userId,
            accountId: account.id,
            categoryId: r.categoryId ?? null,
            amountMinor: r.amountMinor,
            currency,
            occurredOn: r.occurredOn,
            note: r.note ?? null,
          }))
        );
      }
    });

    return reply.status(201).send({
      data: { created: toInsert.length, skipped: body.rows.length - toInsert.length, currency },
    });
  });

  // PATCH /v1/transactions/:id — Update transaction
  app.patch("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };
    const body = parseBody(UpdateTransactionSchema, req.body);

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
