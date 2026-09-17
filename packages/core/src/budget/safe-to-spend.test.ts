// packages/core/src/budget/safe-to-spend.test.ts

import { describe, expect, it } from "vitest";
import { fromMinorUnits, toMinorUnits, isNegative } from "../money/money.js";
import { computeSafeToSpend } from "./safe-to-spend.js";

function gbp(minor: bigint) {
  return fromMinorUnits(minor, "GBP");
}

describe("computeSafeToSpend", () => {
  it("standard case: income 3000, debt 500, budgeted 1800 → 700", () => {
    const result = computeSafeToSpend({
      income: gbp(300_000n),       // £3000.00
      debtReserved: gbp(50_000n),  // £500.00
      totalBudgeted: gbp(180_000n), // £1800.00
    });
    expect(toMinorUnits(result.safeToSpend)).toBe(70_000n); // £700.00
    expect(toMinorUnits(result.afterDebt)).toBe(250_000n);  // £2500.00
  });

  it("returns negative when over-allocated", () => {
    const result = computeSafeToSpend({
      income: gbp(100_000n),       // £1000
      debtReserved: gbp(20_000n),  // £200
      totalBudgeted: gbp(100_000n), // £1000 — more than income after debt
    });
    expect(isNegative(result.safeToSpend)).toBe(true);
  });

  it("no debt: income − budgeted = safe-to-spend", () => {
    const result = computeSafeToSpend({
      income: gbp(200_000n),
      debtReserved: gbp(0n),
      totalBudgeted: gbp(150_000n),
    });
    expect(toMinorUnits(result.safeToSpend)).toBe(50_000n);
  });

  it("no allocations: income − debt = safe-to-spend", () => {
    const result = computeSafeToSpend({
      income: gbp(200_000n),
      debtReserved: gbp(30_000n),
      totalBudgeted: gbp(0n),
    });
    expect(toMinorUnits(result.safeToSpend)).toBe(170_000n);
  });
});
