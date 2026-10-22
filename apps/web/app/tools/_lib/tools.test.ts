import { describe, expect, it } from "vitest";
import { checkApr, comparePayoff, validateDebtRows, type DebtRow } from "./debt-payoff";
import { computeSafeToSpendTool } from "./safe-to-spend";
import { durationLabel } from "./money";

const rows: DebtRow[] = [
  { id: "store", name: "Store card", balance: "650", apr: "19.9", minPayment: "25" },
  { id: "card", name: "Credit card", balance: "4800", apr: "27.9", minPayment: "140" },
  { id: "car", name: "Car loan", balance: "7900", apr: "7.4", minPayment: "245" },
];

describe("validateDebtRows", () => {
  it("returns debts in minor units when every row is valid", () => {
    const v = validateDebtRows(rows, "150", "USD");
    expect(v.debts).toHaveLength(3);
    expect(v.debts![1]).toMatchObject({ id: "card", balanceMinor: 480_000n, apr: 27.9, minPaymentMinor: 14_000n });
    expect(v.extraMinor).toBe(15_000n);
  });

  it("reports per-field errors and withholds debts", () => {
    const v = validateDebtRows([{ id: "x", name: " ", balance: "abc", apr: "120", minPayment: "0" }], "-5", "USD");
    expect(v.debts).toBeNull();
    expect(Object.keys(v.errors.x!)).toEqual(["name", "balance", "apr", "minPayment"]);
    expect(v.extraError).toBeDefined();
  });

  it("treats an empty extra payment as zero", () => {
    expect(validateDebtRows(rows, "", "USD").extraMinor).toBe(0n);
  });

  it("checkApr accepts empty as 0% and rejects too many decimals", () => {
    expect(checkApr("")).toEqual({ ok: true, value: 0 });
    expect(checkApr("19.999").ok).toBe(false);
  });
});

describe("comparePayoff", () => {
  it("avalanche saves interest on the example debts and both clear", () => {
    const { debts, extraMinor } = validateDebtRows(rows, "150", "USD");
    const c = comparePayoff(debts!, extraMinor, "USD");
    expect(c.snowball.paidOff && c.avalanche.paidOff).toBe(true);
    expect(c.better).toBe("avalanche");
    expect(c.interestSavedMinor > 0n).toBe(true);
    expect(c.monthlyBudgetMinor).toBe(2_500n + 14_000n + 24_500n + 15_000n);
    // Balance series starts at today's total and ends at zero.
    expect(c.avalanche.totalBalance[0]).toBe(1_335_000n);
    expect(c.avalanche.totalBalance.at(-1)).toBe(0n);
    expect(c.avalanche.totalBalance).toHaveLength(c.avalanche.months + 1);
    // Snowball clears the smallest balance first; avalanche the highest rate.
    expect(c.snowball.clearOrder[0]!.id).toBe("store");
    expect(c.avalanche.clearOrder.map((d) => d.month)).toEqual(
      [...c.avalanche.clearOrder.map((d) => d.month)].sort((a, b) => a! - b!),
    );
  });

  it("flags debts that never clear and picks no winner", () => {
    const c = comparePayoff([{ id: "x", name: "Card", balanceMinor: 1_000_000n, apr: 24, minPaymentMinor: 10_000n }], 0n, "USD");
    expect(c.avalanche.paidOff).toBe(false);
    expect(c.snowball.paidOff).toBe(false);
    expect(c.better).toBeNull();
    expect(c.avalanche.clearOrder[0]!.month).toBeNull();
  });

  it("calls it even when both strategies target the same order", () => {
    const c = comparePayoff([{ id: "a", name: "A", balanceMinor: 100_000n, apr: 0, minPaymentMinor: 10_000n }], 0n, "USD");
    expect(c.better).toBeNull();
    expect(c.avalanche.months).toBe(10);
  });
});

describe("computeSafeToSpendTool", () => {
  const base = {
    takeHomeMinor: 320_000n,
    billsMinor: 145_000n,
    debtMinimumsMinor: 31_000n,
    savingsMinor: 30_000n,
    spentMinor: 42_000n,
    currency: "USD",
  };

  it("splits what's left across the days until payday", () => {
    // Paid on the 25th; today is 22 Oct → cycle 25 Sep–24 Oct, 3 days left including today.
    const r = computeSafeToSpendTool({ ...base, payday: 25, today: new Date(2026, 9, 22) });
    expect(r.spendableMinor).toBe(114_000n);
    expect(r.remainingMinor).toBe(72_000n);
    expect(r.daysLeft).toBe(3);
    expect(r.perDayMinor).toBe(24_000n);
    expect(r.nextPayday.getDate()).toBe(25);
    expect(r.nextPayday.getMonth()).toBe(9);
    expect(r.cycleStart.getMonth()).toBe(8);
  });

  it("on payday the whole cycle is ahead", () => {
    const r = computeSafeToSpendTool({ ...base, payday: 1, today: new Date(2026, 1, 1) });
    expect(r.daysLeft).toBe(28);
    expect(r.nextPayday.getMonth()).toBe(2);
  });

  it("clamps payday 31 to short months", () => {
    const r = computeSafeToSpendTool({ ...base, payday: 31, today: new Date(2026, 1, 27) });
    // Cycle 31 Jan – 27 Feb; next payday clamps to 28 Feb.
    expect(r.daysLeft).toBe(1);
    expect(r.nextPayday.getDate()).toBe(28);
  });

  it("flags over-commitment and overspending without a negative daily amount", () => {
    const over = computeSafeToSpendTool({ ...base, billsMinor: 400_000n, payday: 25, today: new Date(2026, 9, 1) });
    expect(over.overCommitted).toBe(true);
    expect(over.perDayMinor).toBe(0n);
    const spent = computeSafeToSpendTool({ ...base, spentMinor: 200_000n, payday: 25, today: new Date(2026, 9, 1) });
    expect(spent.overspent).toBe(true);
    expect(spent.remainingMinor).toBe(-86_000n);
    expect(spent.perDayMinor).toBe(0n);
  });
});

describe("durationLabel", () => {
  it("reads naturally", () => {
    expect(durationLabel(11)).toBe("11 months");
    expect(durationLabel(12)).toBe("1 year");
    expect(durationLabel(27)).toBe("2 years 3 months");
  });
});
