// packages/core/src/money/money.test.ts
//
// Property-based tests using fast-check.
// Laws tested: commutativity, associativity, identity, round-trip,
// currency mismatch, multiply distributivity, bigint correctness.

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  abs,
  add,
  eq,
  format,
  fromMinorUnits,
  gt,
  gte,
  isNegative,
  isPositive,
  isZero,
  lt,
  lte,
  multiply,
  negate,
  safeSub,
  subtract,
  sum,
  toMinorUnits,
  zero,
} from "./money.js";

// ─── Arbitraries ─────────────────────────────────────────────────────────────

/** Generates a single Money value. */
const moneyArb = fc
  .record({
    amount: fc.bigInt({ min: -10_000_000_000n, max: 10_000_000_000n }),
    currency: fc.constantFrom("GBP", "USD", "EUR"),
  })
  .map(({ amount, currency }) => fromMinorUnits(amount, currency));

/** Generates a bigint in a safe personal-finance range. */
const safeAmount = fc.bigInt({ min: -10_000_000_000n, max: 10_000_000_000n });

/** Generates two Money values in the SAME currency. */
const sameCurrencyPair = fc
  .record({
    a: safeAmount,
    b: safeAmount,
    currency: fc.constantFrom("GBP", "USD", "EUR"),
  })
  .map(({ a, b, currency }) => ({
    a: fromMinorUnits(a, currency),
    b: fromMinorUnits(b, currency),
    currency,
  }));

/** Generates three Money values in the SAME currency. */
const sameCurrencyTriple = fc
  .record({
    a: safeAmount,
    b: safeAmount,
    c: safeAmount,
    currency: fc.constantFrom("GBP", "USD", "EUR"),
  })
  .map(({ a, b, c, currency }) => ({
    a: fromMinorUnits(a, currency),
    b: fromMinorUnits(b, currency),
    c: fromMinorUnits(c, currency),
    currency,
  }));

// ─── Constructor ─────────────────────────────────────────────────────────────

describe("fromMinorUnits", () => {
  it("round-trips through toMinorUnits", () => {
    fc.assert(
      fc.property(safeAmount, (n) => {
        const m = fromMinorUnits(n, "GBP");
        expect(toMinorUnits(m)).toBe(n);
      }),
    );
  });

  it("uppercases the currency code", () => {
    const m = fromMinorUnits(100n, "gbp");
    expect(m.currency).toBe("GBP");
  });

  it("throws on non-bigint amount", () => {
    // @ts-expect-error — intentional type error for runtime guard test
    expect(() => fromMinorUnits(100, "GBP")).toThrow(TypeError);
  });

  it("throws on invalid currency code", () => {
    expect(() => fromMinorUnits(100n, "GBPX")).toThrow(RangeError);
    expect(() => fromMinorUnits(100n, "")).toThrow(RangeError);
    expect(() => fromMinorUnits(100n, "12")).toThrow(RangeError);
  });

  it("handles amounts past MAX_SAFE_INTEGER exactly", () => {
    const huge = BigInt(Number.MAX_SAFE_INTEGER) + 1n;
    const m = fromMinorUnits(huge, "GBP");
    expect(toMinorUnits(m)).toBe(huge);
  });
});

// ─── Arithmetic laws ──────────────────────────────────────────────────────────

describe("add — commutativity", () => {
  it("a + b === b + a", () => {
    fc.assert(
      fc.property(sameCurrencyPair, ({ a, b }) => {
        expect(eq(add(a, b), add(b, a))).toBe(true);
      }),
    );
  });
});

describe("add — associativity", () => {
  it("(a + b) + c === a + (b + c)", () => {
    fc.assert(
      fc.property(sameCurrencyTriple, ({ a, b, c }) => {
        expect(eq(add(add(a, b), c), add(a, add(b, c)))).toBe(true);
      }),
    );
  });
});

describe("add — identity", () => {
  it("a + zero === a", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(eq(add(m, zero(m.currency)), m)).toBe(true);
      }),
    );
  });

  it("zero + a === a", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(eq(add(zero(m.currency), m), m)).toBe(true);
      }),
    );
  });
});

describe("subtract", () => {
  it("a - a === zero", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(isZero(subtract(m, m))).toBe(true);
      }),
    );
  });

  it("a - zero === a", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(eq(subtract(m, zero(m.currency)), m)).toBe(true);
      }),
    );
  });

  it("(a + b) - b === a", () => {
    fc.assert(
      fc.property(sameCurrencyPair, ({ a, b }) => {
        expect(eq(subtract(add(a, b), b), a)).toBe(true);
      }),
    );
  });
});

describe("negate", () => {
  it("negate(negate(a)) === a", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(eq(negate(negate(m)), m)).toBe(true);
      }),
    );
  });

  it("a + negate(a) === zero", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(isZero(add(m, negate(m)))).toBe(true);
      }),
    );
  });
});

describe("multiply — distributivity", () => {
  it("m * (a + b) === m * a + m * b (via amount sums)", () => {
    fc.assert(
      fc.property(
        safeAmount,
        fc.bigInt({ min: -100n, max: 100n }),
        fc.bigInt({ min: -100n, max: 100n }),
        (base, fa, fb) => {
          const m = fromMinorUnits(base, "GBP");
          const left = multiply(m, fa + fb);
          const right = add(multiply(m, fa), multiply(m, fb));
          expect(eq(left, right)).toBe(true);
        },
      ),
    );
  });

  it("m * 1n === m", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(eq(multiply(m, 1n), m)).toBe(true);
      }),
    );
  });

  it("m * 0n === zero", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(isZero(multiply(m, 0n))).toBe(true);
      }),
    );
  });

  it("throws on non-bigint factor", () => {
    const m = fromMinorUnits(100n, "GBP");
    // @ts-expect-error — intentional
    expect(() => multiply(m, 2)).toThrow(TypeError);
  });
});

describe("safeSub", () => {
  it("returns Ok when a >= b", () => {
    fc.assert(
      fc.property(
        safeAmount.filter((n) => n >= 0n),
        safeAmount.filter((n) => n >= 0n),
        (na, nb) => {
          const a = fromMinorUnits(na >= nb ? na : nb, "GBP");
          const b = fromMinorUnits(na >= nb ? nb : na, "GBP");
          const result = safeSub(a, b);
          expect(result.ok).toBe(true);
          if (result.ok) {
            expect(toMinorUnits(result.value)).toBe(
              toMinorUnits(a) - toMinorUnits(b),
            );
          }
        },
      ),
    );
  });

  it("returns Err('INSUFFICIENT') when a < b", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 1n, max: 10_000n }),
        fc.bigInt({ min: 1n, max: 10_000n }),
        (na, nb) => {
          const small = fromMinorUnits(na < nb ? na : nb - 1n, "GBP");
          const big = fromMinorUnits(na < nb ? nb : na, "GBP");
          // Only test when small is strictly less than big
          if (toMinorUnits(small) < toMinorUnits(big)) {
            const result = safeSub(small, big);
            expect(result.ok).toBe(false);
            if (!result.ok) {
              expect(result.error).toBe("INSUFFICIENT");
            }
          }
        },
      ),
    );
  });
});

// ─── Currency mismatch ────────────────────────────────────────────────────────

describe("currency mismatch", () => {
  it("add throws on different currencies", () => {
    const gbp = fromMinorUnits(100n, "GBP");
    const usd = fromMinorUnits(100n, "USD");
    expect(() => add(gbp, usd)).toThrow(/currency mismatch/i);
  });

  it("subtract throws on different currencies", () => {
    const gbp = fromMinorUnits(100n, "GBP");
    const usd = fromMinorUnits(100n, "USD");
    expect(() => subtract(gbp, usd)).toThrow(/currency mismatch/i);
  });

  it("eq throws on different currencies", () => {
    const gbp = fromMinorUnits(100n, "GBP");
    const usd = fromMinorUnits(100n, "USD");
    expect(() => eq(gbp, usd)).toThrow(/currency mismatch/i);
  });
});

// ─── Predicates ───────────────────────────────────────────────────────────────

describe("predicates", () => {
  it("isZero on zero()", () => {
    expect(isZero(zero("GBP"))).toBe(true);
    expect(isZero(fromMinorUnits(1n, "GBP"))).toBe(false);
  });

  it("isPositive / isNegative are mutually exclusive", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        if (isZero(m)) {
          expect(isPositive(m)).toBe(false);
          expect(isNegative(m)).toBe(false);
        } else {
          expect(isPositive(m)).toBe(!isNegative(m));
        }
      }),
    );
  });

  it("abs always returns non-negative", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(isNegative(abs(m))).toBe(false);
      }),
    );
  });
});

// ─── Comparison ───────────────────────────────────────────────────────────────

describe("comparison", () => {
  it("gt/lt are asymmetric", () => {
    fc.assert(
      fc.property(sameCurrencyPair, ({ a, b }) => {
        if (gt(a, b)) expect(lt(b, a)).toBe(true);
        if (lt(a, b)) expect(gt(b, a)).toBe(true);
      }),
    );
  });

  it("gte and lte include equality", () => {
    fc.assert(
      fc.property(moneyArb, (m) => {
        expect(gte(m, m)).toBe(true);
        expect(lte(m, m)).toBe(true);
      }),
    );
  });
});

// ─── sum ─────────────────────────────────────────────────────────────────────

describe("sum", () => {
  it("sum of empty array is zero", () => {
    expect(isZero(sum([], "GBP"))).toBe(true);
  });

  it("sum([a, b]) === add(a, b)", () => {
    fc.assert(
      fc.property(sameCurrencyPair, ({ a, b, currency }) => {
        expect(eq(sum([a, b], currency), add(a, b))).toBe(true);
      }),
    );
  });
});

// ─── format ──────────────────────────────────────────────────────────────────

describe("format", () => {
  it("formats GBP correctly", () => {
    const m = fromMinorUnits(1250n, "GBP");
    expect(format(m, "en-GB")).toBe("£12.50");
  });

  it("formats zero-decimal JPY correctly", () => {
    const m = fromMinorUnits(1250n, "JPY");
    expect(format(m, "ja-JP")).toContain("1,250");
  });

  it("formats negative amounts", () => {
    const m = fromMinorUnits(-500n, "GBP");
    const result = format(m, "en-GB");
    // The result should contain 5 (for £5.00) and indicate negativity
    expect(result).toContain("5");
    expect(Number(result.replace(/[^0-9.-]/g, ""))).toBeLessThan(0);
  });
});

import { currencyExponent, majorToMinor, minorToMajor } from "./money";

describe("currency-aware major/minor conversion", () => {
  it("uses each currency's real decimals", () => {
    expect(currencyExponent("USD")).toBe(2);
    expect(currencyExponent("JPY")).toBe(0);
    expect(currencyExponent("huf")).toBe(0);
  });

  it("converts typed amounts to minor units", () => {
    expect(majorToMinor(12.5, "USD")).toBe(1250n);
    expect(majorToMinor(1000, "JPY")).toBe(1000n); // not 100000
    expect(majorToMinor(-3.2, "EUR")).toBe(-320n);
  });

  it("rounds half away from zero without float noise", () => {
    expect(majorToMinor(1.005, "USD")).toBe(101n);
    expect(majorToMinor(0.1 + 0.2, "USD")).toBe(30n);
    expect(majorToMinor(-1.005, "USD")).toBe(-101n);
  });

  it("converts minor units back for display/inputs", () => {
    expect(minorToMajor(1250n, "USD")).toBe(12.5);
    expect(minorToMajor("1000", "JPY")).toBe(1000);
  });
});
