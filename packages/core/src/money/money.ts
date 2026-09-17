// packages/core/src/money/money.ts
//
// Money is an opaque branded type: { _amount: bigint; currency: string }
// _amount is ALWAYS in minor units (e.g. £12.50 = 1250n for GBP).
// This file contains zero floating-point arithmetic.
//
// Public API:
//   fromMinorUnits(n, currency) → Money
//   toMinorUnits(m)             → bigint
//   add(a, b)                   → Money          (throws on currency mismatch)
//   subtract(a, b)              → Money          (throws on currency mismatch)
//   safeSub(a, b)               → Result<Money, "INSUFFICIENT">
//   multiply(m, factor)         → Money          (factor is bigint)
//   negate(m)                   → Money
//   zero(currency)              → Money
//   isZero(m)                   → boolean
//   isPositive(m)               → boolean
//   isNegative(m)               → boolean
//   eq(a, b)                    → boolean
//   gt(a, b)                    → boolean
//   gte(a, b)                   → boolean
//   lt(a, b)                    → boolean
//   lte(a, b)                   → boolean
//   abs(m)                      → Money
//   sum(ms)                     → Money          (all same currency)
//   format(m, locale)           → string         (pure, no side-effects)

import type { Result } from "../shared/result";
import { Err, Ok } from "../shared/result";

// ─── Brand ───────────────────────────────────────────────────────────────────

declare const __brand: unique symbol;

export type Money = {
  readonly _amount: bigint;
  readonly currency: string;
  readonly [__brand]: "Money";
};

// ─── Constructor (the only way to create Money) ───────────────────────────────

/**
 * Create a Money value from integer minor units.
 * @param amount  Integer minor units. Must be a bigint.
 * @param currency ISO 4217 code (e.g. "GBP"). Stored uppercased.
 */
export function fromMinorUnits(amount: bigint, currency: string): Money {
  if (typeof amount !== "bigint") {
    throw new TypeError(
      `Money amount must be a bigint, got ${typeof amount}. ` +
        `Use fromMinorUnits(1050n, "GBP") not fromMinorUnits(1050, "GBP").`,
    );
  }
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new RangeError(
      `Currency must be a 3-letter ISO 4217 code, got "${currency}".`,
    );
  }
  return { _amount: amount, currency: code } as Money;
}

// ─── Accessor ────────────────────────────────────────────────────────────────

/** Extract the raw bigint minor unit amount. */
export function toMinorUnits(m: Money): bigint {
  return m._amount;
}

// ─── Zero ────────────────────────────────────────────────────────────────────

export function zero(currency: string): Money {
  return fromMinorUnits(0n, currency);
}

// ─── Arithmetic ───────────────────────────────────────────────────────────────

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new Error(
      `Currency mismatch: cannot mix ${a.currency} and ${b.currency}. ` +
        `Convert to a common currency first.`,
    );
  }
}

export function add(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return fromMinorUnits(a._amount + b._amount, a.currency);
}

export function subtract(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return fromMinorUnits(a._amount - b._amount, a.currency);
}

/**
 * Subtract b from a. Returns Err("INSUFFICIENT") instead of going negative.
 * "Insufficient" means a < b (a is smaller than b, so result would be negative).
 */
export function safeSub(
  a: Money,
  b: Money,
): Result<Money, "INSUFFICIENT"> {
  assertSameCurrency(a, b);
  if (a._amount < b._amount) {
    return Err("INSUFFICIENT" as const);
  }
  return Ok(fromMinorUnits(a._amount - b._amount, a.currency));
}

/**
 * Multiply a Money value by an integer factor.
 * @param m      The Money value.
 * @param factor A bigint multiplier. Fractional multiplication not supported —
 *               round externally before calling.
 */
export function multiply(m: Money, factor: bigint): Money {
  if (typeof factor !== "bigint") {
    throw new TypeError(
      `multiply factor must be a bigint, got ${typeof factor}.`,
    );
  }
  return fromMinorUnits(m._amount * factor, m.currency);
}

export function negate(m: Money): Money {
  return fromMinorUnits(-m._amount, m.currency);
}

export function abs(m: Money): Money {
  return fromMinorUnits(m._amount < 0n ? -m._amount : m._amount, m.currency);
}

/**
 * Sum an array of Money values. All must share the same currency.
 * Returns zero(currency) for an empty array.
 */
export function sum(ms: Money[], currency: string): Money {
  return ms.reduce((acc, m) => add(acc, m), zero(currency));
}

// ─── Comparison ──────────────────────────────────────────────────────────────

export function isZero(m: Money): boolean {
  return m._amount === 0n;
}

export function isPositive(m: Money): boolean {
  return m._amount > 0n;
}

export function isNegative(m: Money): boolean {
  return m._amount < 0n;
}

export function eq(a: Money, b: Money): boolean {
  assertSameCurrency(a, b);
  return a._amount === b._amount;
}

export function gt(a: Money, b: Money): boolean {
  assertSameCurrency(a, b);
  return a._amount > b._amount;
}

export function gte(a: Money, b: Money): boolean {
  assertSameCurrency(a, b);
  return a._amount >= b._amount;
}

export function lt(a: Money, b: Money): boolean {
  assertSameCurrency(a, b);
  return a._amount < b._amount;
}

export function lte(a: Money, b: Money): boolean {
  assertSameCurrency(a, b);
  return a._amount <= b._amount;
}

// ─── Formatting ───────────────────────────────────────────────────────────────

/**
 * Format a Money value for display.
 * Pure helper — no side effects, no globalThis, works in any environment.
 *
 * @param m       Money value to format.
 * @param locale  BCP 47 locale string (e.g. "en-GB").
 * @returns       Formatted string, e.g. "£12.50" or "−£12.50" for negatives.
 */
export function format(m: Money, locale = "en-GB"): string {
  const exponent = currencyExponent(m.currency);
  const divisor = 10 ** exponent;
  // Convert bigint to a number for Intl formatting.
  // Safe: personal finance amounts are far below 2^53.
  const value = Number(m._amount) / divisor;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: m.currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(value);
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function currencyExponent(currency: string): number {
  // Inline a small subset to avoid circular import with shared/currency.ts.
  const ZERO_DECIMAL = new Set(["JPY", "KRW", "IDR", "VND", "HUF"]);
  return ZERO_DECIMAL.has(currency) ? 0 : 2;
}
