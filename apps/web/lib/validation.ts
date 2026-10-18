// Shared form validation. Every form uses these so rules and wording stay consistent:
// show the message under the field (Field `error` + aria-invalid), and block the save.

import { currencyExponent, majorToMinor, minorToMajor } from "@ledger/core";

export type Check<T> = { ok: true; value: T } | { ok: false; error: string };

/** Largest amount any money field accepts (major units). Keeps values far below BigInt/JS-number limits. */
export const MAX_AMOUNT = 1_000_000_000;

export interface AmountRules {
  /** Allow 0 (e.g. a budget envelope set to nothing). Default: false. */
  allowZero?: boolean | undefined;
  /** Field may be left empty. Returns ok with value 0 / minor 0n. Default: false. */
  optional?: boolean | undefined;
  /** Smallest accepted amount (inclusive). */
  min?: number | undefined;
  /** Largest accepted amount (inclusive). Default MAX_AMOUNT. */
  max?: number | undefined;
}

export interface AmountValue {
  /** Amount in major units, rounded to the currency's decimals. */
  major: number;
  /** Integer minor units for the API. */
  minor: bigint;
}

const fmt = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: currencyExponent(currency) }).format(n);
  } catch {
    return `${n} ${currency}`;
  }
};

/** Validates a money input using the currency's real decimals (2 for USD, 0 for JPY…). */
export function checkAmount(raw: string | number | null | undefined, currency: string, rules: AmountRules = {}): Check<AmountValue> {
  const text = raw === null || raw === undefined ? "" : String(raw).trim().replace(/\s/g, "");
  if (text === "") {
    return rules.optional ? { ok: true, value: { major: 0, minor: 0n } } : { ok: false, error: "Enter an amount." };
  }
  // Accept a decimal comma ("12,50") but not thousands separators or letters.
  const normalised = /^-?\d+,\d+$/.test(text) ? text.replace(",", ".") : text;
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(normalised)) return { ok: false, error: "Enter a number, like 12.50." };

  const n = Number(normalised);
  if (!Number.isFinite(n)) return { ok: false, error: "Enter a number, like 12.50." };
  if (n < 0) return { ok: false, error: "Amounts can't be negative." };
  if (n === 0 && !rules.allowZero) return { ok: false, error: "Enter an amount above zero." };

  const exponent = currencyExponent(currency);
  const decimals = normalised.includes(".") ? normalised.split(".")[1]!.length : 0;
  if (decimals > exponent) {
    return {
      ok: false,
      error: exponent === 0 ? `${currency} amounts are whole numbers.` : `Use at most ${exponent} decimal places.`,
    };
  }

  const max = rules.max ?? MAX_AMOUNT;
  if (n > max) return { ok: false, error: `That's too large — the maximum is ${fmt(max, currency)}.` };
  if (rules.min !== undefined && n < rules.min) return { ok: false, error: `The minimum is ${fmt(rules.min, currency)}.` };

  const minor = majorToMinor(n, currency);
  return { ok: true, value: { major: Number(minor) / 10 ** exponent, minor } };
}

/** Required, trimmed text with a length limit (matches the API's 100-character name limit). */
export function checkName(raw: string | null | undefined, { label = "a name", max = 100 } = {}): Check<string> {
  const value = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!value) return { ok: false, error: `Enter ${label}.` };
  if (value.length > max) return { ok: false, error: `Keep it under ${max} characters.` };
  return { ok: true, value };
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date in YYYY-MM-DD (what <input type="date"> produces). */
export function checkDate(raw: string | null | undefined, { label = "a date" } = {}): Check<string> {
  const value = (raw ?? "").trim();
  if (!value) return { ok: false, error: `Pick ${label}.` };
  if (!YMD.test(value)) return { ok: false, error: "Use a valid date." };
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return { ok: false, error: "Use a valid date." };
  if (y < 1970 || y > 2100) return { ok: false, error: "Pick a date between 1970 and 2100." };
  return { ok: true, value };
}

/** Both dates valid and the end not before the start. Errors are keyed so each field can show its own. */
export function checkDateRange(start: string, end: string): { ok: boolean; errors: { start?: string; end?: string } } {
  const s = checkDate(start, { label: "a start date" });
  const e = checkDate(end, { label: "an end date" });
  const errors: { start?: string; end?: string } = {};
  if (!s.ok) errors.start = s.error;
  if (!e.ok) errors.end = e.error;
  if (s.ok && e.ok && e.value < s.value) errors.end = "The end date must be on or after the start date.";
  return { ok: !errors.start && !errors.end, errors };
}

/** Integer in a range (e.g. a day of the month). */
export function checkInt(raw: string | number | null | undefined, min: number, max: number, message?: string): Check<number> {
  const n = Number(String(raw ?? "").trim());
  if (String(raw ?? "").trim() === "" || !Number.isInteger(n) || n < min || n > max) {
    return { ok: false, error: message ?? `Enter a whole number from ${min} to ${max}.` };
  }
  return { ok: true, value: n };
}

/** Moves keyboard focus to the first field with an error (ids must match the inputs). */
export function focusFirstError(errors: Record<string, string | undefined>, idFor: (key: string) => string) {
  const first = Object.keys(errors).find((k) => errors[k]);
  if (!first) return;
  requestAnimationFrame(() => document.getElementById(idFor(first))?.focus());
}

/** Stored minor units → text for an amount input, with the currency's decimals ("2500.50", "1000" for JPY). */
export function toAmountInput(minor: bigint | number | string | null | undefined, currency: string): string {
  return minorToMajor(minor ?? 0, currency).toFixed(currencyExponent(currency));
}
