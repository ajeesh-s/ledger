// packages/core/src/debt/simulator.test.ts

import { describe, expect, it } from "vitest";
import { toMinorUnits } from "../money/money.js";
import { simulatePayoff } from "./simulator.js";
import type { DebtInput } from "./strategies.js";

const card: DebtInput = { id: "card", balanceMinor: 300_000n, apr: 24, minPaymentMinor: 9_000n };
const loan: DebtInput = { id: "loan", balanceMinor: 100_000n, apr: 6, minPaymentMinor: 5_000n };

describe("simulatePayoff", () => {
  it("0% APR, single debt: months = balance / payment and no interest", () => {
    const res = simulatePayoff([{ id: "a", balanceMinor: 100_000n, apr: 0, minPaymentMinor: 10_000n }], "avalanche", 0n, "GBP");
    expect(res.payoffMonths).toBe(10);
    expect(res.paidOff).toBe(true);
    expect(toMinorUnits(res.totalInterestPaid)).toBe(0n);
  });

  it("rolls freed-up minimums into the next debt (0% APR → total / combined payment)", () => {
    // £1,000 + £500 at 0%, minimums £100 + £100 → £200/month budget → 7.5 → 8 months.
    // Without roll-over the £1,000 debt alone would take 10 months.
    const res = simulatePayoff(
      [
        { id: "big", balanceMinor: 100_000n, apr: 0, minPaymentMinor: 10_000n },
        { id: "small", balanceMinor: 50_000n, apr: 0, minPaymentMinor: 10_000n },
      ],
      "snowball",
      0n,
      "GBP",
    );
    expect(res.payoffMonths).toBe(8);
  });

  it("avalanche never pays more interest than snowball", () => {
    const av = simulatePayoff([card, loan], "avalanche", 10_000n, "GBP");
    const sb = simulatePayoff([card, loan], "snowball", 10_000n, "GBP");
    expect(toMinorUnits(av.totalInterestPaid) <= toMinorUnits(sb.totalInterestPaid)).toBe(true);
    expect(toMinorUnits(av.totalInterestPaid) < toMinorUnits(sb.totalInterestPaid)).toBe(true);
  });

  it("extra monthly amount clears debts sooner with less interest", () => {
    const base = simulatePayoff([card, loan], "avalanche", 0n, "GBP");
    const extra = simulatePayoff([card, loan], "avalanche", 20_000n, "GBP");
    expect(extra.payoffMonths).toBeLessThan(base.payoffMonths);
    expect(toMinorUnits(extra.totalInterestPaid) < toMinorUnits(base.totalInterestPaid)).toBe(true);
  });

  it("monthly total paid never exceeds minimums + extra", () => {
    const res = simulatePayoff([card, loan], "snowball", 5_000n, "GBP");
    for (const m of res.months) {
      expect(toMinorUnits(m.totalPaid) <= 9_000n + 5_000n + 5_000n).toBe(true);
    }
  });

  it("flags debts whose minimum doesn't cover interest as not paid off", () => {
    // £10,000 at 24% → £200 interest/month; £100 minimum never clears it.
    const res = simulatePayoff([{ id: "x", balanceMinor: 1_000_000n, apr: 24, minPaymentMinor: 10_000n }], "avalanche", 0n, "GBP", undefined, 120);
    expect(res.paidOff).toBe(false);
    expect(res.payoffMonths).toBe(120);
  });
});
