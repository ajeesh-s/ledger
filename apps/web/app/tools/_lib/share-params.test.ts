import { describe, expect, it } from "vitest";
import {
  debtShareText,
  decodeDebtParams,
  decodeSafeParams,
  encodeDebtParams,
  encodeSafeParams,
  moneyShort,
  safeShareText,
  type DebtShareState,
  type SafeShareState,
} from "./share-params";
import { debtOgSummary, safeOgSummary } from "./og-summary";

const debts: DebtShareState = {
  currency: "GBP",
  extra: "150",
  rows: [
    { id: "a", name: "Credit card", balance: "4800", apr: "27.9", minPayment: "140" },
    { id: "b", name: "Mum_loan & co", balance: "650.5", apr: "", minPayment: "25" },
  ],
};

describe("debt share params", () => {
  it("round-trips through the query string (ids renumbered)", () => {
    const q = encodeDebtParams(debts)!;
    expect(q).toContain("c=GBP");
    expect(q).toContain("x=150");
    const back = decodeDebtParams(new URLSearchParams(q))!;
    expect(back.currency).toBe("GBP");
    expect(back.extra).toBe("150");
    expect(back.rows).toEqual([
      { id: "d1", name: "Credit card", balance: "4800", apr: "27.9", minPayment: "140" },
      { id: "d2", name: "Mum_loan & co", balance: "650.5", apr: "", minPayment: "25" },
    ]);
  });

  it("decodes Next's searchParams object shape too", () => {
    const back = decodeDebtParams({ c: "usd", d: ["100_5_10_A", "200_0_20_B"] });
    expect(back?.currency).toBe("USD");
    expect(back?.rows).toHaveLength(2);
    expect(back?.extra).toBe("");
  });

  it("normalises a decimal comma and leaves out a zero extra", () => {
    const q = encodeDebtParams({ ...debts, extra: "0", rows: [{ id: "x", name: " Card ", balance: "12,50", apr: "9,9", minPayment: "5" }] });
    expect(q).toBe("c=GBP&d=12.50_9.9_5_Card");
  });

  it("won't encode a form that has invalid values", () => {
    expect(encodeDebtParams({ ...debts, extra: "abc" })).toBeNull();
    expect(encodeDebtParams({ ...debts, rows: [{ ...debts.rows[0]!, balance: "" }] })).toBeNull();
    expect(encodeDebtParams({ ...debts, rows: [{ ...debts.rows[0]!, apr: "120" }] })).toBeNull();
    expect(encodeDebtParams({ ...debts, rows: [] })).toBeNull();
  });

  it("ignores malformed links", () => {
    const bad = [
      "",
      "c=USD",
      "d=100_5_10",
      "d=-100_5_10_A",
      "d=100_101_10_A",
      "d=1e5_5_10_A",
      "d=100_5_10_A&c=XYZ",
      "d=100_5_10_A&x=1&x=2",
      "d=100_5_10_A&x=lots",
      `d=100_5_10_${"n".repeat(61)}`,
      Array.from({ length: 7 }, () => "d=1_1_1_A").join("&"),
    ];
    for (const q of bad) expect(decodeDebtParams(new URLSearchParams(q)), q).toBeNull();
  });
});

const safe: SafeShareState = {
  currency: "USD",
  payday: "25",
  values: { takeHome: "3200", bills: "1450", debts: "310", savings: "0", spent: "420.25" },
};

describe("safe-to-spend share params", () => {
  it("round-trips, leaving zero amounts out of the link", () => {
    const q = encodeSafeParams(safe)!;
    expect(q).toBe("c=USD&t=3200&b=1450&d=310&x=420.25&p=25");
    expect(decodeSafeParams(new URLSearchParams(q))).toEqual(safe);
  });

  it("requires take-home pay and a valid payday", () => {
    expect(encodeSafeParams({ ...safe, values: { ...safe.values, takeHome: "" } })).toBeNull();
    expect(encodeSafeParams({ ...safe, payday: "32" })).toBeNull();
    expect(decodeSafeParams(new URLSearchParams("t=3200"))).toBeNull();
    expect(decodeSafeParams(new URLSearchParams("t=0&p=1"))).toBeNull();
    expect(decodeSafeParams(new URLSearchParams("t=3200&p=0"))).toBeNull();
    expect(decodeSafeParams(new URLSearchParams("t=3200&p=25&b=-5"))).toBeNull();
    expect(decodeSafeParams(new URLSearchParams("t=3200&p=25&c=BTC"))).toBeNull();
  });

  it("fills missing optional amounts with zero", () => {
    expect(decodeSafeParams({ t: "2000", p: "1" })?.values).toEqual({ takeHome: "2000", bills: "0", debts: "0", savings: "0", spent: "0" });
  });
});

describe("headlines", () => {
  it("formats short money without needless decimals", () => {
    expect(moneyShort(124_000n, "USD")).toBe("$1,240");
    expect(moneyShort(2_850n, "GBP")).toBe("£28.50");
  });

  it("builds share messages", () => {
    expect(debtShareText({ strategy: "avalanche", months: 26, date: "Mar 2028", savedMinor: 124_000n }, "USD")).toBe(
      "I'll be debt-free by Mar 2028 💪 and save $1,240 in interest.",
    );
    expect(debtShareText({ strategy: "avalanche", months: 1, date: null, savedMinor: 0n }, "USD")).toBe("I'll be debt-free in 1 month 💪.");
    expect(safeShareText(null, "USD")).toMatch(/safe to spend/);
  });

  it("summarises a shared debt link for the preview card", () => {
    const s = debtOgSummary(decodeDebtParams(new URLSearchParams(encodeDebtParams(debts)!)), new Date(2026, 9, 24))!;
    expect(s.headline).toMatch(/^Debt-free in \d+ months$/);
    expect(s.sub).toMatch(/^by [A-Z][a-z]{2} 20\d\d/);
    expect(s.query).toBe(encodeDebtParams(debts));
    // Payments that never outpace interest → generic card.
    expect(debtOgSummary(decodeDebtParams({ d: "100000_30_10_A" }), new Date())).toBeNull();
  });

  it("summarises a shared safe-to-spend link", () => {
    const s = safeOgSummary(safe, new Date(2026, 9, 22))!;
    // 3200 − 1450 − 310 − 420.25 = 1019.75 over 3 days → 339.91/day.
    expect(s.headline).toBe("$339.91 a day");
    expect(s.sub).toBe("$1,019.75 left for the next 3 days");
    expect(safeOgSummary({ ...safe, values: { ...safe.values, spent: "5000" } }, new Date(2026, 9, 22))).toBeNull();
  });
});
