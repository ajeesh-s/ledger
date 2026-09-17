import { z } from "zod";

// ─── Money ───────────────────────────────────────────────────────────────────
// Wire format: { amount: number, currency: string }
// amount is in minor units but sent as a plain JS number (safe for personal finance).

export const MoneySchema = z.object({
  amount: z.number().int("Money amount must be an integer (minor units)."),
  currency: z.string().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO 4217 code."),
});

export type MoneyDto = z.infer<typeof MoneySchema>;

// ─── Pagination ───────────────────────────────────────────────────────────────

export const CursorSchema = z.string().uuid().optional();

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    data: z.array(itemSchema),
    nextCursor: z.string().uuid().nullable(),
    hasMore: z.boolean(),
  });

// ─── Common fields ───────────────────────────────────────────────────────────

export const UuidSchema = z.string().uuid();
export const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD");
export const IsoTimestampSchema = z.string().datetime({ offset: true });
