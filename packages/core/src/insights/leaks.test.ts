// packages/core/src/insights/leaks.test.ts

import { describe, expect, it } from "vitest";
import { runInsightRules } from "./engine";
import {
  computeMoneyLeaks,
  moneyLeakRules,
  leakGroupForName,
  feeKindForName,
  leakThresholds,
  formatLeakAmount,
  roundYearly,
  usdEquivalentMinor,
  type LeakCategory,
  type LeakPayload,
  type LeakTransaction,
  type MoneyLeaksInput,
} from "./leaks";
import { STATIC_DEFAULT_CATEGORIES } from "../shared/categories";

// Today is day 20 of the pay cycle 2026-10-25 → 2026-11-24 (payday 25).
// Earlier cycles: 09-25 → 10-24, 08-25 → 09-24, 07-25 → 08-24.
const TODAY = "2026-11-13";
const CUR = "2026-10-25";
const P1 = "2026-09-25";
const P2 = "2026-08-25";
const P3 = "2026-07-25";

const DEFAULTS: LeakCategory[] = STATIC_DEFAULT_CATEGORIES.map((c) => ({
  id: c.id,
  name: c.name,
  parentId: c.parentId,
  kind: c.kind,
  iconKey: c.iconKey,
  colour: c.colour,
}));

const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Expense of `major` USD on day `offset` (0-based) of the cycle starting `start`. */
const spend = (start: string, offset: number, major: number, categoryId: string | null, note?: string): LeakTransaction => ({
  occurredOn: addDays(start, offset),
  amountMinor: -BigInt(Math.round(major * 100)),
  categoryId,
  note: note ?? null,
});

const income = (on: string, major: number): LeakTransaction => ({
  occurredOn: on,
  amountMinor: BigInt(Math.round(major * 100)),
  categoryId: "cat_inc_salary",
});

/** Salary on each payday from July, so earlier cycles count as tracked. */
const salaries = [P3, P2, P1, CUR].map((d) => income(d, 4200));

function input(over: Partial<MoneyLeaksInput> = {}): MoneyLeaksInput {
  return {
    currency: "USD",
    today: TODAY,
    paydayAnchorDay: 25,
    baselineIncomeMinor: 420000n,
    transactions: [],
    categories: DEFAULTS,
    subscriptions: [],
    ...over,
  };
}

const byKind = (report: ReturnType<typeof computeMoneyLeaks>, kind: LeakPayload["kind"]) =>
  report.insights.map((i) => i.payload as unknown as LeakPayload).filter((p) => p.kind === kind);

describe("money leaks — category matching", () => {
  it("recognises the default leak-prone categories", () => {
    expect(leakGroupForName("Coffee & Snacks")).toBe("coffee");
    expect(leakGroupForName("Fast Food")).toBe("fast_food");
    expect(leakGroupForName("Food Delivery")).toBe("food_delivery");
    expect(leakGroupForName("Department & Variety Stores")).toBe("convenience");
    expect(leakGroupForName("Online Shopping")).toBe("online_shopping");
    expect(leakGroupForName("Alcohol & Tobacco")).toBe("alcohol_tobacco");
    expect(leakGroupForName("Bars & Nightlife")).toBe("nightlife");
    expect(leakGroupForName("Video Games")).toBe("video_games");
  });

  it("matches renamed / user-made names and ignores look-alikes", () => {
    expect(leakGroupForName("  Café runs ")).toBe("coffee");
    expect(leakGroupForName("UberEats")).toBe("food_delivery");
    expect(leakGroupForName("Takeout")).toBe("food_delivery");
    expect(leakGroupForName("Delivery")).toBe("food_delivery");
    expect(leakGroupForName("Grocery Delivery")).toBeNull();
    expect(leakGroupForName("Online Learning")).toBeNull();
    expect(leakGroupForName("Toys & Games")).toBeNull();
    expect(leakGroupForName("Restaurants & Takeaway")).toBeNull();
    expect(leakGroupForName(null)).toBeNull();
  });

  it("recognises fee categories but not fees that pay for something", () => {
    expect(feeKindForName("Bank Fees")).toBe("bank_fees");
    expect(feeKindForName("Interest Charges")).toBe("interest");
    expect(feeKindForName("Late Fees & Penalties")).toBe("late_fees");
    expect(feeKindForName("Cash & ATM")).toBe("atm");
    expect(feeKindForName("FX & Transfer Fees")).toBe("fx_fees");
    expect(feeKindForName("Fines & Tickets")).toBe("fines");
    expect(feeKindForName("Overdraft")).toBe("interest");
    expect(feeKindForName("Union & Professional Fees")).toBeNull();
    expect(feeKindForName("Tuition & School Fees")).toBeNull();
    expect(feeKindForName("Financial & Fees")).toBeNull();
  });
});

describe("money leaks — thresholds & currencies", () => {
  it("sizes thresholds from income, clamped to sensible local amounts", () => {
    const t = leakThresholds("USD", 420000n);
    expect(t.smallMaxMinor).toBe(5000n); // 2% of 4,200 = 84 → capped at ~$50
    expect(t.meaningfulMinor).toBe(2100n); // 0.5% of 4,200
    const low = leakThresholds("USD", 50000n);
    expect(low.smallMaxMinor).toBe(1000n); // 2% of 500
    expect(low.meaningfulMinor).toBe(500n); // floor ~$5
  });

  it("falls back to currency-aware amounts without income, honouring the exponent", () => {
    expect(leakThresholds("USD", 0n).smallMaxMinor).toBe(2000n); // $20.00
    expect(leakThresholds("JPY", 0n).smallMaxMinor).toBe(3000n); // ¥3,000 (no minor units)
    expect(leakThresholds("SEK", 0n).smallMaxMinor).toBe(20000n); // 200.00 kr
    expect(usdEquivalentMinor(1, "XYZ")).toBe(100n); // unknown: 1:1, 2 decimals
  });

  it("formats friendly amounts and rounds yearly projections", () => {
    expect(formatLeakAmount(9700n, "USD")).toBe("$97");
    expect(formatLeakAmount(495n, "USD")).toBe("$4.95");
    expect(formatLeakAmount(4500n, "JPY")).toMatch(/^[¥￥]4,500$/); // ja-JP uses the full-width sign
    expect(roundYearly(116412n, "USD")).toBe(116000n); // $1,164.12 → $1,160
    expect(roundYearly(116512n, "USD")).toBe(117000n); // $1,165.12 → $1,170
    expect(roundYearly(9_954n, "USD")).toBe(10_000n); // $99.54 → $100
    expect(roundYearly(12_345n, "JPY")).toBe(12_350n);
  });
});

describe("money leaks — no data / little data", () => {
  it("returns nothing (and no summary) for a brand-new user", () => {
    const r = computeMoneyLeaks(input());
    expect(r.insights).toEqual([]);
    expect(r.totalMinor).toBe("0");
    expect(r.historyCycles).toBe(0);
    expect(r.cycle).toEqual({ start: CUR, end: "2026-11-24", elapsedDays: 20, lengthDays: 31 });
    expect(r.cycleExpenseCount).toBe(0);
  });

  it("does not compare against cycles the user wasn't tracking yet (one cycle only)", () => {
    // Started tracking this cycle: delivery looks huge vs "nothing before", but that's not creeping.
    const txs = [income(CUR, 4200), ...[1, 3, 5, 8, 10, 12, 15, 17].map((d) => spend(CUR, d, 30, "cat_exp_food_delivery"))];
    const r = computeMoneyLeaks(input({ transactions: txs }));
    expect(r.historyCycles).toBe(0);
    expect(byKind(r, "creeping")).toHaveLength(0);
    // …but the small-buys habit still shows.
    const small = byKind(r, "small_purchases");
    expect(small).toHaveLength(1);
    expect(small[0]!.count).toBe(8);
  });

  it("needs two tracked earlier cycles before calling anything creeping", () => {
    const txs = [
      income(P1, 4200),
      ...[2, 9, 16].map((d) => spend(P1, d, 20, "cat_exp_food_delivery")),
      ...[1, 4, 8, 11, 15, 18].map((d) => spend(CUR, d, 25, "cat_exp_food_delivery")),
    ];
    const r = computeMoneyLeaks(input({ transactions: txs }));
    expect(r.historyCycles).toBe(1);
    expect(byKind(r, "creeping")).toHaveLength(0);
  });
});

describe("money leaks — creeping categories", () => {
  // Earlier cycles: delivery on days 2, 9, 16 ($20 each) and a big order on day 27 (after today's point).
  const history = [P1, P2, P3].flatMap((p) => [
    ...[2, 9, 16].map((d) => spend(p, d, 20, "cat_exp_food_delivery")),
    spend(p, 27, 200, "cat_exp_food_delivery"),
  ]);

  it("compares with the same point of earlier cycles (pro-rated)", () => {
    const current = [1, 4, 8, 11, 15, 18].map((d) => spend(CUR, d, 25, "cat_exp_food_delivery"));
    const r = computeMoneyLeaks(input({ transactions: [...salaries, ...history, ...current] }));
    expect(r.historyCycles).toBe(3);
    const c = byKind(r, "creeping");
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({
      categoryId: "cat_exp_food_delivery",
      categoryName: "Food Delivery",
      currentMinor: "15000",
      usualMinor: "6000", // the day-27 orders are outside "by this point"
      amountMinor: "9000",
      changePct: 150,
      yearlyMinor: "108000",
      iconKey: "IconMotorbike",
      action: { label: "Set an envelope", href: "/budget" },
    });
    expect(c[0]!.title).toBe("Food Delivery is up 150% this pay cycle");
    expect(c[0]!.description).toContain("$90 more than usual");
  });

  it("ignores rises under 25% or under the meaningful amount", () => {
    // +20%: $72 vs $60.
    const under = [1, 4, 8].map((d) => spend(CUR, d, 24, "cat_exp_food_delivery"));
    expect(byKind(computeMoneyLeaks(input({ transactions: [...salaries, ...history, ...under] })), "creeping")).toHaveLength(0);
    // +50% but only $10 more (meaningful is $21 for this income).
    const tiny = [P1, P2, P3].flatMap((p) => [spend(p, 3, 20, "cat_exp_coffee")]);
    const tinyNow = [spend(CUR, 3, 30, "cat_exp_coffee")];
    expect(byKind(computeMoneyLeaks(input({ transactions: [...salaries, ...tiny, ...tinyNow] })), "creeping")).toHaveLength(0);
  });

  it("waits until a few days into the cycle", () => {
    const early = [spend("2026-10-25", 0, 150, "cat_exp_food_delivery")];
    const r = computeMoneyLeaks(input({ today: "2026-10-27", transactions: [...salaries, ...history, ...early] }));
    expect(byKind(r, "creeping")).toHaveLength(0);
  });

  it("never flags savings, rent or debt payments going up", () => {
    const save = [P1, P2, P3].map((p) => spend(p, 1, 200, "cat_exp_savings_transfer"));
    const rent = [P1, P2, P3].map((p) => spend(p, 6, 1000, "cat_exp_rent_mortgage"));
    const now = [spend(CUR, 1, 600, "cat_exp_savings_transfer"), spend(CUR, 6, 1500, "cat_exp_rent_mortgage")];
    const r = computeMoneyLeaks(input({ transactions: [...salaries, ...save, ...rent, ...now] }));
    expect(byKind(r, "creeping")).toHaveLength(0);
  });
});

describe("money leaks — small purchases", () => {
  it("counts small buys this cycle and projects a year", () => {
    const coffees = Array.from({ length: 23 }, (_, i) => spend(CUR, i % 20, 4.2, "cat_exp_coffee"));
    const big = spend(CUR, 5, 60, "cat_exp_coffee", "Office coffee machine"); // over the small limit
    const r = computeMoneyLeaks(input({ transactions: [income(CUR, 4200), ...coffees, big] }));
    const s = byKind(r, "small_purchases");
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ count: 23, amountMinor: "9660", group: "coffee", categoryName: "Coffee & Snacks" });
    // 96.60 over 20 tracked days, floored to a 30-day month → 96.60 × 365 / 30 ≈ 1,175 → 1,180.
    expect(s[0]!.yearlyMinor).toBe("118000");
    expect(s[0]!.title).toBe("23 coffee & snack buys this pay cycle add up to $97");
  });

  it("stays quiet for a handful of buys", () => {
    const four = [1, 2, 3, 4].map((d) => spend(CUR, d, 6, "cat_exp_fast_food"));
    expect(byKind(computeMoneyLeaks(input({ transactions: [income(CUR, 4200), ...four] })), "small_purchases")).toHaveLength(0);
  });

  it("groups renamed and user-created categories by name (own name, then parent)", () => {
    const cats: LeakCategory[] = [
      { id: "u_parent", name: "Coffee & Snacks", parentId: null, kind: "expense" },
      { id: "u_treats", name: "Treats", parentId: "u_parent", kind: "expense" },
      { id: "u_starbucks", name: "Starbucks", parentId: "u_other", kind: "expense" },
      { id: "u_other", name: "Eating out", parentId: null, kind: "expense" },
    ];
    const txs = [
      income(CUR, 4200),
      ...[1, 2, 3].map((d) => spend(CUR, d, 5, "u_treats")),
      ...[4, 5, 6].map((d) => spend(CUR, d, 6, "u_starbucks")),
    ];
    const s = byKind(computeMoneyLeaks(input({ categories: cats, transactions: txs })), "small_purchases");
    expect(s).toHaveLength(1);
    expect(s[0]!.count).toBe(6);
    expect(s[0]!.items?.map((x) => x.id).sort()).toEqual(["u_starbucks", "u_treats"]);
    expect(s[0]!.categoryName).toBe("Coffee & snack");
  });

  it("works in a zero-decimal currency (JPY) without income", () => {
    const txs: LeakTransaction[] = [
      { occurredOn: "2026-10-20", amountMinor: 100n, categoryId: null },
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => ({
        occurredOn: addDays(CUR, d),
        amountMinor: -450n, // ¥450
        categoryId: "cat_exp_coffee",
        currency: "JPY",
      })),
      // A dollar transaction in a yen ledger is ignored (no FX here).
      { occurredOn: addDays(CUR, 2), amountMinor: -500n, categoryId: "cat_exp_coffee", currency: "USD" },
    ];
    const r = computeMoneyLeaks(input({ currency: "JPY", baselineIncomeMinor: 0n, transactions: txs }));
    const s = byKind(r, "small_purchases");
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ count: 10, amountMinor: "4500", currency: "JPY" });
    expect(s[0]!.title).toMatch(/[¥￥]4,500$/);
  });
});

describe("money leaks — fees & interest", () => {
  it("adds up fees and interest, skipping cash withdrawals", () => {
    const txs = [
      ...salaries,
      spend(P1, 7, 4.95, "cat_exp_bank_fees", "Monthly account fee"),
      spend(P1, 20, 38.4, "cat_exp_interest_charges", "Card interest"),
      spend(CUR, 7, 4.95, "cat_exp_bank_fees", "Monthly account fee"),
      spend(CUR, 10, 12, "cat_exp_late_fees", "Late payment fee"),
      spend(CUR, 11, 100, "cat_exp_cash_atm", "Cash withdrawal"),
      spend(CUR, 11, 2.5, "cat_exp_cash_atm", "ATM"),
      spend(CUR, 12, 3.1, "cat_exp_fx_fees"),
      spend(CUR, 13, 150, "cat_exp_union_fees"), // not a leak
    ];
    const r = computeMoneyLeaks(input({ transactions: txs }));
    const f = byKind(r, "fees");
    expect(f).toHaveLength(1);
    // This cycle: 4.95 + 12 + 2.50 + 3.10 = 22.55; with the earlier cycle 65.90.
    expect(f[0]!.currentMinor).toBe("2255");
    expect(f[0]!.amountMinor).toBe("6590");
    expect(f[0]!.title).toBe("You've paid $66 in fees & interest in 112 days");
    expect(f[0]!.description).toContain("($23 so far this pay cycle)");
    expect(f[0]!.items?.map((x) => x.id)).toEqual([
      "cat_exp_interest_charges",
      "cat_exp_late_fees",
      "cat_exp_bank_fees",
      "cat_exp_fx_fees",
      "cat_exp_cash_atm",
    ]);
    expect(f[0]!.action.href).toBe("/debts");
    // Window = 3 tracked cycles + 20 days (since 2026-07-25 → 112 days): 65.90 × 365 / 112 ≈ 214.77 → 215.
    expect(f[0]!.windowDays).toBe(112);
    expect(f[0]!.yearlyMinor).toBe("21500");
  });

  it("suggests a fee-free account when there is no interest", () => {
    const r = computeMoneyLeaks(input({ transactions: [income(CUR, 4200), spend(CUR, 3, 5, "cat_exp_bank_fees")] }));
    expect(byKind(r, "fees")[0]!.action.href).toBe("/transactions");
  });
});

describe("money leaks — subscriptions", () => {
  const subs = [
    { id: "s1", name: "Netflix", amountMinor: 1549n, frequency: "monthly", categoryId: "cat_exp_streaming", status: "active" },
    { id: "s2", name: "Gym", amountMinor: 4000n, frequency: "monthly", categoryId: "cat_exp_fitness", status: "active" },
    { id: "s3", name: "Cloud", amountMinor: 2999n, frequency: "yearly", categoryId: "cat_exp_cloud", status: "active" },
    { id: "s4", name: "Old magazine", amountMinor: 900n, frequency: "monthly", categoryId: "cat_exp_news", status: "cancelled" },
  ];

  it("totals active subscriptions per year, priciest first", () => {
    const txs = [...salaries, spend(CUR, 5, 15.49, "cat_exp_streaming"), spend(CUR, 6, 40, "cat_exp_fitness")];
    const s = byKind(computeMoneyLeaks(input({ transactions: txs, subscriptions: subs })), "subscriptions");
    expect(s).toHaveLength(1);
    // 15.49×12 + 40×12 + 29.99 = 185.88 + 480 + 29.99 = 695.87
    expect(s[0]!.yearlyMinor).toBe("69587");
    expect(s[0]!.items?.map((x) => x.name)).toEqual(["Gym", "Netflix", "Cloud"]);
    expect(s[0]!.items?.some((x) => x.stale)).toBe(false);
    expect(s[0]!.title).toBe("Your subscriptions cost $696 a year");
  });

  it("flags a monthly subscription with no charge in 60+ days only when we have the history", () => {
    const txs = [...salaries, spend(CUR, 6, 40, "cat_exp_fitness")];
    const s = byKind(computeMoneyLeaks(input({ transactions: txs, subscriptions: subs })), "subscriptions")[0]!;
    expect(s.items?.find((x) => x.id === "s1")?.stale).toBe(true);
    expect(s.items?.find((x) => x.id === "s3")?.stale).toBe(false); // yearly: can't tell
    expect(s.description).toContain("We haven't seen a charge for Netflix");

    const short = byKind(
      computeMoneyLeaks(input({ transactions: [income(CUR, 4200)], subscriptions: subs })),
      "subscriptions",
    )[0]!;
    expect(short.items?.some((x) => x.stale)).toBe(false);
  });
});

describe("money leaks — summary & robustness", () => {
  it("summarises the cycle without double counting a category", () => {
    // Coffee is both creeping and a small-buys habit; fees add on top.
    const hist = [P1, P2, P3].flatMap((p) => [2, 6, 10, 14].map((d) => spend(p, d, 5, "cat_exp_coffee")));
    const now = Array.from({ length: 12 }, (_, i) => spend(CUR, i + 1, 5, "cat_exp_coffee"));
    const txs = [...salaries, ...hist, ...now, spend(CUR, 3, 4.95, "cat_exp_bank_fees")];
    const r = computeMoneyLeaks(input({ transactions: txs }));
    expect(byKind(r, "creeping")).toHaveLength(1); // $60 vs $20 usual (+$40)
    expect(byKind(r, "small_purchases")).toHaveLength(1); // 12 buys, $60
    // max(40, 60) coffee + 4.95 fees
    expect(r.totalMinor).toBe("6495");
    const summary = r.insights[0]!.payload as unknown as LeakPayload;
    expect(summary.kind).toBe("summary");
    expect(summary.amountMinor).toBe("6495");
    expect(summary.leakCount).toBe(3);
    expect(summary.title).toBe("About $65 slipped away this pay cycle");
  });

  it("survives deleted categories, missing names and junk rows", () => {
    const txs: LeakTransaction[] = [
      ...salaries,
      ...Array.from({ length: 8 }, (_, i) => spend(CUR, i, 5, "deleted-category")),
      ...Array.from({ length: 8 }, (_, i) => spend(CUR, i, 5, null)),
      { occurredOn: "not-a-date", amountMinor: -500n, categoryId: "cat_exp_coffee" },
      spend(CUR, 25, 5, "cat_exp_coffee"), // in the future
    ];
    const cats: LeakCategory[] = [...DEFAULTS, { id: "nameless", name: "", parentId: "missing-parent" }];
    const r = computeMoneyLeaks(input({ transactions: txs, categories: cats }));
    expect(r.insights).toEqual([]);
    expect(r.cycleExpenseCount).toBe(16);
  });

  it("plugs into runInsightRules (rules may return several insights)", () => {
    const history = [P1, P2, P3].flatMap((p) => [
      ...[2, 9].map((d) => spend(p, d, 20, "cat_exp_food_delivery")),
      ...[3, 10].map((d) => spend(p, d, 20, "cat_exp_fast_food")),
    ]);
    const now = [
      ...[1, 4, 8, 11].map((d) => spend(CUR, d, 30, "cat_exp_food_delivery")),
      ...[1, 4, 8, 11].map((d) => spend(CUR, d, 35, "cat_exp_fast_food")),
    ];
    const out = runInsightRules(moneyLeakRules, input({ transactions: [...salaries, ...history, ...now] }));
    const creeping = out.filter((i) => i.ruleKey === "leak_creeping_category");
    expect(creeping).toHaveLength(2);
    expect(out[0]!.ruleKey).toBe("leak_summary");
  });
});
