// packages/core/src/debt/amortisation.test.ts

import { describe, expect, it } from "vitest";
import { fromMinorUnits, toMinorUnits } from "../money/money.js";
import { amortise } from "./amortisation.js";

function gbp(minor: bigint) {
  return fromMinorUnits(minor, "GBP");
}

describe("amortise", () => {
  it("0% APR: all payment is principal", () => {
    // £1000 balance, 0% APR, £100/month → 10 months, zero interest
    const schedule = amortise(100_000n, 0, gbp(10_000n), "GBP");
    expect(schedule.payoffMonths).toBe(10);
    expect(toMinorUnits(schedule.totalInterest)).toBe(0n);
    expect(toMinorUnits(schedule.totalPaid)).toBe(100_000n);
  });

  it("balance reaches zero — does not overshoot", () => {
    const schedule = amortise(100_000n, 19.9, gbp(15_000n), "GBP");
    const lastRow = schedule.rows[schedule.rows.length - 1]!;
    expect(toMinorUnits(lastRow.balance)).toBe(0n);
  });

  it("higher APR → more total interest paid", () => {
    const low = amortise(100_000n, 5, gbp(5_000n), "GBP");
    const high = amortise(100_000n, 25, gbp(5_000n), "GBP");
    expect(
      toMinorUnits(high.totalInterest) > toMinorUnits(low.totalInterest),
    ).toBe(true);
  });

  it("higher payment → fewer months", () => {
    const slow = amortise(100_000n, 19.9, gbp(3_000n), "GBP");
    const fast = amortise(100_000n, 19.9, gbp(10_000n), "GBP");
    expect(fast.payoffMonths).toBeLessThan(slow.payoffMonths);
  });

  it("payment barely covers interest → balance barely decreases", () => {
    // £10,000 balance, 24% APR → monthly interest = £200
    // Payment of £201 → very slow payoff
    const schedule = amortise(1_000_000n, 24, gbp(20_100n), "GBP");
    expect(schedule.payoffMonths).toBeGreaterThan(100);
  });

  it("throws on zero or negative balance", () => {
    expect(() => amortise(0n, 19.9, gbp(10_000n), "GBP")).toThrow(RangeError);
    expect(() => amortise(-1n, 19.9, gbp(10_000n), "GBP")).toThrow(RangeError);
  });

  it("throws on negative APR", () => {
    expect(() => amortise(100_000n, -1, gbp(10_000n), "GBP")).toThrow(
      RangeError,
    );
  });

  it("rows are sequential months", () => {
    const schedule = amortise(100_000n, 12, gbp(8_000n), "GBP");
    schedule.rows.forEach((row, i) => {
      expect(row.month).toBe(i + 1);
    });
  });
});
