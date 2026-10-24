import { describe, expect, it } from "vitest";
import {
  billOccurrences,
  clampedDate,
  generatePaydays,
  nextFriday,
  planPaychecks,
  shortfallAdvice,
  toYmd,
  validatePaycheckForm,
  type Bill,
  type PaycheckForm,
} from "./paycheck-budget";
import { computeSplit, roundDiv, splitAmount, validateSplitForm, type SplitForm } from "./budget-split";
import { monthlyCost, summariseSubscriptions, validateSubscriptionRows, yearlyCost, type SubscriptionRow } from "./subscriptions";

const ymd = (d: Date) => toYmd(d);
const ymds = (ds: Date[]) => ds.map(ymd);

/* ── Paycheck budget ─────────────────────────────────────────────────── */

describe("clampedDate", () => {
  it("clamps late days to short months and handles month overflow", () => {
    expect(ymd(clampedDate(2026, 1, 31))).toBe("2026-02-28");
    expect(ymd(clampedDate(2028, 1, 30))).toBe("2028-02-29");
    expect(ymd(clampedDate(2026, 12, 31))).toBe("2027-01-31");
    expect(ymd(clampedDate(2026, 3, 31))).toBe("2026-04-30");
  });
});

describe("generatePaydays", () => {
  it("steps weekly and every two weeks from the next payday, across DST changes", () => {
    // 2026-10-25 is the EU clocks-back Sunday and 2026-11-01 the US one.
    const weekly = generatePaydays({ frequency: "weekly", nextPayday: new Date(2026, 9, 23) }, new Date(2026, 10, 13));
    expect(ymds(weekly)).toEqual(["2026-10-23", "2026-10-30", "2026-11-06", "2026-11-13"]);
    const biweekly = generatePaydays({ frequency: "biweekly", nextPayday: new Date(2026, 9, 23) }, new Date(2026, 11, 31));
    expect(ymds(biweekly)).toEqual(["2026-10-23", "2026-11-06", "2026-11-20", "2026-12-04", "2026-12-18"]);
  });

  it("keeps a month-end monthly payday on the anchor day after short months", () => {
    const d = generatePaydays({ frequency: "monthly", nextPayday: new Date(2027, 0, 31) }, new Date(2027, 4, 31));
    expect(ymds(d)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
  });

  it("twice a month starts at the next payday on or after today and de-duplicates clamped days", () => {
    const d = generatePaydays({ frequency: "semimonthly", days: [15, 31], from: new Date(2026, 9, 24) }, new Date(2026, 11, 31));
    expect(ymds(d)).toEqual(["2026-10-31", "2026-11-15", "2026-11-30", "2026-12-15", "2026-12-31"]);
    const feb = generatePaydays({ frequency: "semimonthly", days: [30, 31], from: new Date(2027, 1, 1) }, new Date(2027, 1, 28));
    expect(ymds(feb)).toEqual(["2027-02-28"]);
    // Today is payday.
    const today = generatePaydays({ frequency: "semimonthly", days: [1, 15], from: new Date(2026, 9, 15) }, new Date(2026, 10, 1));
    expect(ymds(today)).toEqual(["2026-10-15", "2026-11-01"]);
  });
});

describe("billOccurrences", () => {
  it("lists every due date in range, clamped and sorted", () => {
    const bills: Bill[] = [
      { id: "rent", name: "Rent", amountMinor: 100_000n, dueDay: 1 },
      { id: "card", name: "Card", amountMinor: 5_000n, dueDay: 31 },
    ];
    const occ = billOccurrences(bills, new Date(2027, 0, 15), new Date(2027, 2, 1));
    expect(occ.map((o) => `${o.id}@${ymd(o.due)}`)).toEqual(["card@2027-01-31", "rent@2027-02-01", "card@2027-02-28", "rent@2027-03-01"]);
  });
});

describe("planPaychecks", () => {
  const bills: Bill[] = [
    { id: "rent", name: "Rent", amountMinor: 120_000n, dueDay: 1 },
    { id: "phone", name: "Phone", amountMinor: 4_500n, dueDay: 12 },
    { id: "car", name: "Car insurance", amountMinor: 11_000n, dueDay: 20 },
    { id: "card", name: "Credit card", amountMinor: 8_000n, dueDay: 31 },
  ];

  it("assigns each bill to the paycheck on or before its due date", () => {
    const plan = planPaychecks({
      schedule: { frequency: "biweekly", nextPayday: new Date(2026, 9, 30) },
      payMinor: 160_000n,
      savingsMinor: 10_000n,
      bills,
      today: new Date(2026, 9, 24),
    });
    // 30 Oct + 2 months → paychecks before 30 Dec.
    expect(ymds(plan.paychecks.map((p) => p.date))).toEqual(["2026-10-30", "2026-11-13", "2026-11-27", "2026-12-11", "2026-12-25"]);
    const names = plan.paychecks.map((p) => p.bills.map((b) => `${b.id}@${ymd(b.due)}`));
    expect(names).toEqual([
      ["card@2026-10-31", "rent@2026-11-01", "phone@2026-11-12"],
      ["car@2026-11-20"],
      ["card@2026-11-30", "rent@2026-12-01"],
      ["phone@2026-12-12", "car@2026-12-20"],
      // Last paycheck covers 25 Dec – 7 Jan (next payday 8 Jan).
      ["card@2026-12-31", "rent@2027-01-01"],
    ]);
    expect(ymd(plan.paychecks[4]!.coversUntil)).toBe("2027-01-07");
    expect(plan.paychecks[0]!.billsMinor).toBe(132_500n);
    expect(plan.paychecks[0]!.leftMinor).toBe(160_000n - 132_500n - 10_000n);
    expect(plan.paychecks[2]!.leftMinor).toBe(160_000n - 128_000n - 10_000n);
    // Bills due before the first payday are listed separately.
    expect(plan.dueBeforeFirst).toEqual([]);
    expect(plan.totalPayMinor).toBe(800_000n);
    expect(plan.totalLeftMinor).toBe(plan.totalPayMinor - plan.totalBillsMinor - plan.totalSavingsMinor);
  });

  it("flags short paychecks and suggests saving ahead from an earlier one", () => {
    const plan = planPaychecks({
      schedule: { frequency: "biweekly", nextPayday: new Date(2026, 9, 23) },
      payMinor: 100_000n,
      savingsMinor: 0n,
      bills,
      today: new Date(2026, 9, 20),
    });
    // 23 Oct covers 23 Oct–5 Nov: card 31 Oct + rent 1 Nov = 1,280 > 1,000.
    expect(plan.shortIndexes).toContain(0);
    const first = shortfallAdvice(plan, 0)!;
    expect(first.shortMinor).toBe(28_000n);
    expect(first.saveAheadFrom).toBeNull();
    expect(first.biggestBill!.id).toBe("rent");
    // Bills between today (20 Oct) and the first payday come from current money.
    expect(plan.dueBeforeFirst.map((b) => b.id)).toEqual(["car"]);
    // A later short paycheck can be covered by the spare money from the one before it.
    const later = plan.shortIndexes.find((i) => i > 0);
    if (later !== undefined) {
      const advice = shortfallAdvice(plan, later)!;
      if (advice.saveAheadFrom) expect(plan.paychecks[advice.saveAheadFrom.index]!.leftMinor >= advice.shortMinor).toBe(true);
    }
    expect(shortfallAdvice(plan, 1)).toBeNull();
  });

  it("monthly pay covers one month per paycheck; twice a month gives four paychecks", () => {
    const monthly = planPaychecks({
      schedule: { frequency: "monthly", nextPayday: new Date(2026, 9, 31) },
      payMinor: 300_000n,
      savingsMinor: 0n,
      bills,
    });
    expect(ymds(monthly.paychecks.map((p) => p.date))).toEqual(["2026-10-31", "2026-11-30"]);
    expect(monthly.paychecks.map((p) => p.bills.length)).toEqual([4, 4]);
    const semi = planPaychecks({
      schedule: { frequency: "semimonthly", days: [1, 15], from: new Date(2026, 9, 24) },
      payMinor: 150_000n,
      savingsMinor: 0n,
      bills,
    });
    expect(ymds(semi.paychecks.map((p) => p.date))).toEqual(["2026-11-01", "2026-11-15", "2026-12-01", "2026-12-15"]);
    expect(semi.paychecks[0]!.bills.map((b) => b.id)).toEqual(["rent", "phone"]);
    expect(semi.paychecks[1]!.bills.map((b) => b.id)).toEqual(["car", "card"]);
  });

  it("weekly pay over two months gives eight or nine paychecks, some with no bills", () => {
    const plan = planPaychecks({
      schedule: { frequency: "weekly", nextPayday: new Date(2026, 9, 30) },
      payMinor: 80_000n,
      savingsMinor: 5_000n,
      bills,
    });
    expect(plan.paychecks.length).toBeGreaterThanOrEqual(8);
    expect(plan.paychecks.some((p) => p.bills.length === 0)).toBe(true);
    expect(plan.paychecks.every((p, i, a) => i === 0 || a[i - 1]!.coversUntil.getTime() < p.date.getTime())).toBe(true);
  });
});

describe("nextFriday", () => {
  it("returns today on a Friday and the coming Friday otherwise", () => {
    expect(ymd(nextFriday(new Date(2026, 9, 23)))).toBe("2026-10-23");
    expect(ymd(nextFriday(new Date(2026, 9, 24)))).toBe("2026-10-30");
  });
});

describe("validatePaycheckForm", () => {
  const today = new Date(2026, 9, 24);
  const form: PaycheckForm = {
    pay: "1600",
    savings: "100",
    frequency: "biweekly",
    nextPayday: "2026-10-30",
    semiDays: ["1", "15"],
    bills: [{ id: "b1", name: "Rent", amount: "1200", dueDay: "1" }],
  };

  it("accepts a valid form", () => {
    const v = validatePaycheckForm(form, "USD", today);
    expect(v.input).not.toBeNull();
    expect(v.input!.payMinor).toBe(160_000n);
    expect(v.input!.bills[0]).toMatchObject({ amountMinor: 120_000n, dueDay: 1 });
  });

  it("reports field errors", () => {
    const v = validatePaycheckForm(
      { ...form, pay: "", nextPayday: "2026-10-01", bills: [{ id: "b1", name: "", amount: "-3", dueDay: "32" }] },
      "USD",
      today,
    );
    expect(v.input).toBeNull();
    expect(v.errors.pay).toBeDefined();
    expect(v.errors.nextPayday).toMatch(/future/);
    expect(Object.keys(v.errors.bills.b1!)).toEqual(["name", "amount", "dueDay"]);
    expect(validatePaycheckForm({ ...form, nextPayday: "2027-03-01" }, "USD", today).errors.nextPayday).toMatch(/two months/);
  });

  it("checks twice-a-month days and ignores the date field for them", () => {
    const ok = validatePaycheckForm({ ...form, frequency: "semimonthly", nextPayday: "" }, "USD", today);
    expect(ok.input?.schedule).toMatchObject({ frequency: "semimonthly", days: [1, 15] });
    const bad = validatePaycheckForm({ ...form, frequency: "semimonthly", semiDays: ["20", "5"] }, "USD", today);
    expect(bad.input).toBeNull();
    expect(bad.errors.semiSecond).toBeDefined();
  });
});

/* ── 50/30/20 ────────────────────────────────────────────────────────── */

describe("splitAmount / roundDiv", () => {
  it("always adds back to the amount", () => {
    const s = splitAmount(333_333n, { needs: 50, wants: 30, savings: 20 });
    expect(s.needs + s.wants + s.savings).toBe(333_333n);
    expect(s).toEqual({ needs: 166_666n, wants: 99_999n, savings: 66_668n });
  });

  it("rounds halves up", () => {
    expect(roundDiv(18n, 12n)).toBe(2n);
    expect(roundDiv(17n, 12n)).toBe(1n);
    expect(roundDiv(0n, 12n)).toBe(0n);
  });
});

describe("computeSplit", () => {
  it("works out monthly and yearly targets", () => {
    const r = computeSplit({ incomeMinor: 400_000n, period: "monthly", split: { needs: 50, wants: 30, savings: 20 } });
    expect(r.buckets.needs.targetMinor).toBe(200_000n);
    expect(r.buckets.wants.targetMinor).toBe(120_000n);
    expect(r.buckets.savings.targetMinor).toBe(80_000n);
    expect(r.buckets.savings.targetYearlyMinor).toBe(960_000n);
    expect(r.buckets.needs.status).toBeNull();
  });

  it("converts yearly income to monthly", () => {
    const r = computeSplit({ incomeMinor: 5_000_000n, period: "yearly", split: { needs: 60, wants: 20, savings: 20 } });
    expect(r.monthlyMinor).toBe(416_667n);
    expect(r.buckets.needs.targetYearlyMinor).toBe(3_000_000n);
    expect(r.yearlyMinor).toBe(5_000_000n);
  });

  it("compares actual spending and derives savings from what's left", () => {
    const r = computeSplit({
      incomeMinor: 400_000n,
      period: "monthly",
      split: { needs: 50, wants: 30, savings: 20 },
      actualNeedsMinor: 230_000n,
      actualWantsMinor: 121_000n,
    });
    expect(r.buckets.needs).toMatchObject({ status: "over", diffMinor: 30_000n, actualPercent: 58 });
    // Within 1% of income counts as on target.
    expect(r.buckets.wants.status).toBe("on-target");
    expect(r.buckets.savings).toMatchObject({ actualMinor: 49_000n, status: "under" });
    expect(r.overspending).toBe(false);

    const partial = computeSplit({ incomeMinor: 400_000n, period: "monthly", split: { needs: 50, wants: 30, savings: 20 }, actualNeedsMinor: 100_000n });
    expect(partial.buckets.needs.status).toBe("under");
    expect(partial.buckets.savings.actualMinor).toBeNull();

    const over = computeSplit({ incomeMinor: 100_000n, period: "monthly", split: { needs: 50, wants: 30, savings: 20 }, actualNeedsMinor: 80_000n, actualWantsMinor: 40_000n });
    expect(over.overspending).toBe(true);
  });
});

describe("validateSplitForm", () => {
  const form: SplitForm = { income: "4000", period: "monthly", split: { needs: "50", wants: "30", savings: "20" }, actualNeeds: "", actualWants: "" };

  it("accepts a valid form with optional actuals left empty", () => {
    const v = validateSplitForm(form, "USD");
    expect(v.input).toMatchObject({ incomeMinor: 400_000n, actualNeedsMinor: null, actualWantsMinor: null });
  });

  it("requires the split to add up to 100", () => {
    const v = validateSplitForm({ ...form, split: { needs: "60", wants: "30", savings: "20" } }, "USD");
    expect(v.input).toBeNull();
    expect(v.errors.splitTotal).toMatch(/110%/);
    const bad = validateSplitForm({ ...form, split: { needs: "50.5", wants: "30", savings: "20" } }, "USD");
    expect(bad.errors.needs).toBeDefined();
    expect(bad.errors.splitTotal).toBeUndefined();
  });

  it("validates income and actual amounts", () => {
    const v = validateSplitForm({ ...form, income: "0", actualNeeds: "abc", actualWants: "0" }, "USD");
    expect(v.errors.income).toBeDefined();
    expect(v.errors.actualNeeds).toBeDefined();
    expect(v.errors.actualWants).toBeUndefined();
  });
});

/* ── Subscriptions ───────────────────────────────────────────────────── */

describe("subscription costs", () => {
  it("converts billing cycles to yearly and monthly", () => {
    expect(yearlyCost(1_000n, "weekly")).toBe(52_000n);
    expect(yearlyCost(3_000n, "quarterly")).toBe(12_000n);
    expect(monthlyCost(1_000n, "weekly")).toBe(4_333n);
    expect(monthlyCost(2_999n, "yearly")).toBe(250n);
    expect(monthlyCost(1_549n, "monthly")).toBe(1_549n);
  });

  it("ranks by yearly cost and totals everything", () => {
    const s = summariseSubscriptions([
      { id: "a", name: "Music", priceMinor: 1_099n, cycle: "monthly" },
      { id: "b", name: "Gym", priceMinor: 4_500n, cycle: "monthly" },
      { id: "c", name: "Cloud", priceMinor: 2_999n, cycle: "yearly" },
      { id: "d", name: "Same as music", priceMinor: 1_099n, cycle: "monthly" },
    ]);
    expect(s.ranked.map((r) => r.id)).toEqual(["b", "a", "d", "c"]);
    expect(s.yearlyMinor).toBe(13_188n + 54_000n + 2_999n + 13_188n);
    expect(s.longRunMinor).toBe(s.yearlyMinor * 5n);
    expect(s.ranked.reduce((t, r) => t + r.share, 0)).toBeCloseTo(100);
    expect(s.savedYearlyMinor).toBe(0n);
    expect(s.keptYearlyMinor).toBe(s.yearlyMinor);
  });

  it("shows what cancelling saves", () => {
    const s = summariseSubscriptions(
      [
        { id: "a", name: "Music", priceMinor: 1_099n, cycle: "monthly" },
        { id: "b", name: "Gym", priceMinor: 4_500n, cycle: "monthly" },
      ],
      new Set(["b"]),
    );
    expect(s.savedYearlyMinor).toBe(54_000n);
    expect(s.savedMonthlyMinor).toBe(4_500n);
    expect(s.savedLongRunMinor).toBe(270_000n);
    expect(s.keptYearlyMinor).toBe(13_188n);
    expect(s.cancelledCount).toBe(1);
    expect(s.ranked[0]!.cancelled).toBe(true);
  });

  it("validates rows", () => {
    const rows: SubscriptionRow[] = [
      { id: "a", name: "Music", price: "10.99", cycle: "monthly" },
      { id: "b", name: " ", price: "1.999", cycle: "yearly" },
    ];
    const v = validateSubscriptionRows(rows, "USD");
    expect(v.subs).toBeNull();
    expect(Object.keys(v.errors.b!)).toEqual(["name", "price"]);
    expect(validateSubscriptionRows(rows.slice(0, 1), "USD").subs![0]!.priceMinor).toBe(1_099n);
    expect(validateSubscriptionRows([], "USD").subs).toBeNull();
  });
});
