// apps/api/src/routes/v1/validation.ts
// Shared Zod building blocks for request validation. They mirror the web app's form rules
// (apps/web/lib/validation.ts) so bad data can't get in through the API either.
//
// `parseBody` turns a failed parse into a 400 with a single human-readable message, in the same
// `{ error: { code, message } }` shape the error handler already sends for every other error.

import { z } from "zod";
import { KNOWN_CURRENCIES } from "@ledger/core";

/** Largest absolute amount in minor units (10^14 — far below bigint / Postgres limits). */
export const MAX_MINOR = 10n ** 14n;

const MESSAGE_FIELD_NAMES: Record<string, string> = {
  amountMinor: "amount",
  balanceMinor: "balance",
  minPaymentMinor: "minimum payment",
  extraPaymentMinor: "extra payment",
  baselineIncomeMinor: "usual monthly income",
  occurredOn: "date",
  nextBillingDate: "next billing date",
  billingDay: "billing day",
  dueDayOfMonth: "due day",
  paydayStartDay: "payday",
  paydayAnchorDay: "payday",
  accountId: "account",
  categoryId: "category",
  parentId: "parent category",
  periodId: "budget period",
  iconKey: "icon",
  sortOrder: "sort order",
  autoLog: "auto-log",
  isArchived: "archived flag",
  isSettled: "settled flag",
  customOrderIds: "custom order",
};

function fieldLabel(path: (string | number)[]): string {
  const key = [...path].reverse().find((p): p is string => typeof p === "string");
  if (!key) return "request";
  return MESSAGE_FIELD_NAMES[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Human message for the first problem. Our own rules carry their own wording; Zod defaults get a plain fallback. */
export function humanZodMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Some of the details aren't valid.";
  // Messages we wrote end in a period; Zod's defaults ("Required", "Invalid uuid"…) don't.
  if (/\.$/.test(issue.message)) return issue.message;
  const label = fieldLabel(issue.path);
  if (issue.code === "invalid_type") {
    if (issue.received === "undefined" || issue.received === "null") return `${capitalise(label)} is required.`;
    return `${capitalise(label)} is invalid.`;
  }
  if (issue.code === "invalid_enum_value") {
    return `${capitalise(label)} must be one of: ${issue.options.join(", ")}.`;
  }
  if (issue.code === "invalid_string" && issue.validation === "uuid") {
    return `Pick a valid ${label}.`;
  }
  return `${capitalise(label)} is invalid.`;
}

export class ValidationError extends Error {
  statusCode = 400;
  code = "VALIDATION_ERROR";
  constructor(message: string, readonly issues: z.ZodIssue[] = []) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Parses request data, throwing a 400 ValidationError with a human message on failure. */
export function parseBody<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  throw new ValidationError(humanZodMessage(result.error), result.error.issues);
}

/** Trimmed text (inner whitespace collapsed), required, at most `max` characters. */
export function nameField(label = "a name", max = 100) {
  return z
    .string({ required_error: `Enter ${label}.`, invalid_type_error: `Enter ${label}.` })
    .transform((s) => s.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(1, `Enter ${label}.`)
        .max(max, `Keep ${label.replace(/^(a|an|your) /, "the ")} under ${max} characters.`)
    );
}

/** Optional free text: trimmed, at most `max` characters; empty becomes null. */
export function noteField(max = 500) {
  return z
    .string({ invalid_type_error: "The note must be text." })
    .transform((s) => s.trim())
    .pipe(z.string().max(max, `Keep the note under ${max} characters.`))
    .transform((s) => (s === "" ? null : s))
    .nullable()
    .optional();
}

/** ISO currency code: 3 letters (case-insensitive input, stored upper-case). `known` restricts to the app's list. */
export function currencyField({ known = false } = {}) {
  return z
    .string({ invalid_type_error: "Pick a currency." })
    .transform((s) => s.trim().toUpperCase())
    .pipe(
      z
        .string()
        .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, like GBP.")
        .refine((c) => !known || KNOWN_CURRENCIES.includes(c), "Pick a currency from the list.")
    );
}

/** True for a real calendar date in YYYY-MM-DD between 1970 and 2100 (same rule as the web checkDate). */
export function isValidYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return false;
  return y >= 1970 && y <= 2100;
}

export function dateField(label = "date") {
  return z
    .string({ required_error: `Pick a ${label}.`, invalid_type_error: `Use a valid ${label} (YYYY-MM-DD).` })
    .transform((s) => s.trim())
    .refine(isValidYmd, `Use a valid ${label} (YYYY-MM-DD, between 1970 and 2100).`);
}

/** Whole number in [min, max] (accepts numeric strings too, as forms often send them). */
export function intField(min: number, max: number, message: string) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
    z.number({ invalid_type_error: message, required_error: message }).int(message).min(min, message).max(max, message)
  );
}

type Sign = "nonzero" | "positive" | "nonnegative";

/**
 * Integer minor units (bigint). Accepts a bigint, a safe integer number, or an integer string.
 * Never throws (z.coerce.bigint throws a SyntaxError on "abc", which surfaced as a 500).
 */
export function minorField(label: string, sign: Sign) {
  const notWhole = `Enter the ${label} as a whole number of minor units (e.g. pence).`;
  return z
    .union([z.bigint(), z.number(), z.string()], {
      errorMap: (issue) =>
        issue.code === "invalid_union" || issue.code === "invalid_type"
          ? { message: (issue as any).received === "undefined" ? `Enter the ${label}.` : notWhole }
          : { message: notWhole },
    })
    .transform((v, ctx): bigint => {
      let n: bigint;
      if (typeof v === "bigint") n = v;
      else if (typeof v === "number") {
        if (!Number.isSafeInteger(v)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: notWhole });
          return z.NEVER;
        }
        n = BigInt(v);
      } else {
        const s = v.trim();
        if (!/^[-+]?\d+$/.test(s)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: notWhole });
          return z.NEVER;
        }
        n = BigInt(s);
      }
      if (sign === "nonzero" && n === 0n) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `The ${label} can't be zero.` });
        return z.NEVER;
      }
      if (sign === "positive" && n <= 0n) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Enter a ${label} above zero.` });
        return z.NEVER;
      }
      if (sign === "nonnegative" && n < 0n) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `The ${label} can't be negative.` });
        return z.NEVER;
      }
      if (n > MAX_MINOR || n < -MAX_MINOR) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `That ${label} is too large.` });
        return z.NEVER;
      }
      return n;
    });
}

/** Category icon key, e.g. "IconTag". */
/** "Icon<Name>" from the icon library (lucide; older rows may hold legacy keys the UI aliases). */
export const ICON_KEY_RE = /^Icon[A-Za-z0-9]{1,48}$/;
/**
 * "emoji:" + exactly one emoji: a flag (two regional indicators) or a pictograph with an optional
 * variation selector / skin tone / tag sequence, joined (ZWJ) to at most four more pictographs.
 */
export const EMOJI_KEY_RE =
  /^emoji:(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?[\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?){0,4})$/u;
export const MAX_ICON_KEY_LENGTH = 32;

const ICON_MESSAGE = "Pick an icon or emoji from the list.";
export const iconKeyField = z
  .string({ invalid_type_error: ICON_MESSAGE })
  .refine(
    (v) => ICON_KEY_RE.test(v) || (v.length <= MAX_ICON_KEY_LENGTH && EMOJI_KEY_RE.test(v)),
    ICON_MESSAGE
  );

/** Hex colour, #RGB or #RRGGBB. */
export const colourField = z
  .string({ invalid_type_error: "Pick a colour." })
  .transform((s) => s.trim())
  .pipe(z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Pick a valid colour, like #10B981."));

export function uuidField(label: string) {
  return z.string({ invalid_type_error: `Pick a valid ${label}.` }).uuid(`Pick a valid ${label}.`);
}
