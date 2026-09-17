import { z } from "zod";
import { DateStringSchema, MoneySchema, UuidSchema } from "./common.js";

export const CreateTransactionSchema = z.object({
  clientId: UuidSchema,
  accountId: UuidSchema,
  categoryId: UuidSchema.optional(),
  amount: MoneySchema,
  occurredOn: DateStringSchema,
  note: z.string().max(500).optional(),
});

export const UpdateTransactionSchema = CreateTransactionSchema.partial().extend({
  updatedAt: z.string().datetime({ offset: true }),
});

export const TransactionResponseSchema = z.object({
  id: UuidSchema,
  clientId: UuidSchema,
  accountId: UuidSchema,
  categoryId: UuidSchema.nullable(),
  amount: MoneySchema,
  occurredOn: DateStringSchema,
  note: z.string().nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export type CreateTransactionDto = z.infer<typeof CreateTransactionSchema>;
export type TransactionDto = z.infer<typeof TransactionResponseSchema>;
