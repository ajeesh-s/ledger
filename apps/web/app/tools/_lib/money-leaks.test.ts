import { describe, expect, it } from "vitest";
import {
  checkLeak,
  checkLeakApr,
  computeLeaks,
  decodeLeakParams,
  defaultAnswers,
  easyWin,
  emptyAnswer,
  encodeLeakParams,
  LEAK_BY_KEY,
  LEAKS,
  leakShareText,
  perYear,
  placeholderFor,
  whatItBecomes,
  yearlyInterest,
  yearlyLeak,
  type LeakAnswers,
  type LeakState,
} from "./money-leaks";
import { leakOgSummary } from "./og-summary";

/** Everything skipped, then the given answers switched on. */
function state(overrides: Partial<LeakAnswers>, currency: LeakState["currency"] = "USD"): LeakState {
  const answers = {} as LeakAnswers;
  for (const l of LEAKS) answers[l.key] = emptyAnswer();
  return { currency, answers: { ...answers, ...overrides } };
}

const on = (amount: string, extra: Partial<LeakAnswers["coffee"]> = {}) => ({ ...emptyAnswer(), on: true, amount, ...extra });

describe("frequencies", () => {
  it("converts each period to times per year", () => {
    expect([perYear("d"), perYear("w"), perYear("m"), perYear("y")]).toEqual([365n, 52n, 12n, 1n]);
  });

  it("prices count items as price × times × periods per year", () => {
    const p = checkLeak(LEAK_BY_KEY.coffee, on("4.50", { times: "4", freq: "w" }), "USD").parsed!;
    expect(yearlyLeak(LEAK_BY_KEY.coffee, p)).toBe(93_600n); // $4.50 × 4 × 52 = $936
    const daily = checkLeak(LEAK_BY_KEY.coffee, on("3", { times: "2", freq: "d" }), "USD").parsed!;
    expect(yearlyLeak(LEAK_BY_KEY.coffee, daily)).toBe(219_000n); // $3 × 2 × 365
  });

  it("prices amount items as total × periods per year (times ignored)", () => {
    const p = checkLeak(LEAK_BY_KEY.subs, on("30", { times: "9", freq: "m" }), "USD").parsed!;
    expect(yearlyLeak(LEAK_BY_KEY.subs, p)).toBe(36_000n);
    const y = checkLeak(LEAK_BY_KEY.late, on("60", { freq: "y" }), "USD").parsed!;
    expect(yearlyLeak(LEAK_BY_KEY.late, y)).toBe(6_000n);
  });
});

describe("card interest", () => {
  it("estimates a year of interest as balance × APR, rounded", () => {
    expect(yearlyInterest(200_000n, 2290)).toBe(45_800n); // $2,000 at 22.9% = $458
    expect(yearlyInterest(333n, 1999)).toBe(67n); // $3.33 × 19.99% = 66.567¢ → 67¢
  });

  it("ignores the frequency for interest", () => {
    const p = checkLeak(LEAK_BY_KEY.interest, on("2000", { apr: "22.9", freq: "w" }), "USD").parsed!;
    expect(p.freq).toBe("y");
    expect(yearlyLeak(LEAK_BY_KEY.interest, p)).toBe(45_800n);
  });

  it("validates the APR", () => {
    expect(checkLeakApr("22,9")).toEqual({ ok: true, value: 2290 });
    expect(checkLeakApr("19.9%")).toEqual({ ok: true, value: 1990 });
    for (const bad of ["", "0", "101", "abc", "1.234", "-5"]) expect(checkLeakApr(bad).ok).toBe(false);
  });
});

describe("checkLeak", () => {
  it("treats skipped answers as fine, even with junk in them", () => {
    expect(checkLeak(LEAK_BY_KEY.coffee, { ...emptyAnswer(), amount: "abc" }, "USD")).toEqual({ parsed: null, errors: {} });
  });

  it("reports field errors for answers that are on", () => {
    expect(Object.keys(checkLeak(LEAK_BY_KEY.coffee, on("", { times: "0" }), "USD").errors)).toEqual(["amount", "times"]);
    expect(Object.keys(checkLeak(LEAK_BY_KEY.coffee, on("4", { times: "100" }), "USD").errors)).toEqual(["times"]);
    expect(Object.keys(checkLeak(LEAK_BY_KEY.interest, on("2000", { apr: "" }), "USD").errors)).toEqual(["apr"]);
    expect(Object.keys(checkLeak(LEAK_BY_KEY.other, on("5", { name: "x".repeat(41) }), "USD").errors)).toEqual(["name"]);
    expect(checkLeak(LEAK_BY_KEY.subs, on("1.234"), "USD").errors.amount).toBeDefined();
  });

  it("names an unnamed custom row “Other”", () => {
    expect(checkLeak(LEAK_BY_KEY.other, on("5", { name: "  " }), "USD").parsed?.name).toBe("Other");
    expect(checkLeak(LEAK_BY_KEY.other, on("5", { name: " Vending   machine " }), "USD").parsed?.name).toBe("Vending machine");
  });
});

describe("computeLeaks", () => {
  const s = state({
    coffee: on("4.50", { times: "4", freq: "w" }), // 936
    lunch: on("10", { times: "2", freq: "w" }), // 1,040
    subs: on("30", { freq: "m" }), // 360
    gym: on("40", { freq: "m" }), // 480
    interest: on("2000", { apr: "22.9" }), // 458
  });

  it("totals per year, month and day", () => {
    const r = computeLeaks(s).result!;
    expect(r.yearlyMinor).toBe(327_400n);
    expect(r.monthlyMinor).toBe(27_283n); // 3274 / 12 = 272.833…
    expect(r.dailyMinor).toBe(897n); // 3274 / 365 = 8.969…
    expect(r.fiveYearMinor).toBe(1_637_000n);
  });

  it("ranks leaks biggest first with shares", () => {
    const r = computeLeaks(s).result!;
    expect(r.lines.map((l) => l.key)).toEqual(["lunch", "coffee", "gym", "interest", "subs"]);
    expect(r.lines.reduce((t, l) => t + l.share, 0)).toBeCloseTo(100);
    expect(r.lines[0]!.monthlyMinor).toBe(8_667n);
  });

  it("keeps quiz order for ties", () => {
    const r = computeLeaks(state({ subs: on("10"), bank: on("10"), impulse: on("10") })).result!;
    expect(r.lines.map((l) => l.key)).toEqual(["subs", "bank", "impulse"]);
  });

  it("picks the three biggest easy wins", () => {
    const r = computeLeaks(s).result!;
    expect(r.wins.map((w) => [w.key, w.savedYearlyMinor])).toEqual([
      ["lunch", 52_000n], // pack lunch 1× a week
      ["gym", 48_000n], // cancel it entirely
      ["coffee", 46_800n], // brew at home 2× a week
    ]);
    expect(r.winsYearlyMinor).toBe(146_800n);
    expect(r.wins[2]!.action).toBe("Brew at home 2× a week");
  });

  it("withholds the result while any answer is invalid", () => {
    const c = computeLeaks(state({ coffee: on("abc", { times: "2" }), subs: on("10") }));
    expect(c.result).toBeNull();
    expect(c.errors.coffee?.amount).toBeDefined();
    expect(c.errors.subs).toBeUndefined();
  });

  it("returns a zero result when everything is skipped", () => {
    const r = computeLeaks(state({})).result!;
    expect(r.yearlyMinor).toBe(0n);
    expect(r.lines).toEqual([]);
    expect(r.wins).toEqual([]);
    expect(r.become).toEqual([]);
  });

  it("has sensible prefilled defaults in every currency", () => {
    const usd = computeLeaks({ currency: "USD", answers: defaultAnswers("USD") }).result!;
    expect(usd.yearlyMinor).toBe(354_800n); // 936 + 1,040 + 600 + 360 + 312 + 300
    expect(usd.lines.map((l) => l.key)).toEqual(["lunch", "coffee", "delivery", "subs", "topups", "impulse"]);
    const sek = defaultAnswers("SEK");
    expect(sek.coffee.amount).toBe("45");
    expect(computeLeaks({ currency: "INR", answers: defaultAnswers("INR") }).result!.yearlyMinor).toBeGreaterThan(0n);
    expect(placeholderFor(LEAK_BY_KEY.interest, "SEK")).toBe("20,000");
  });
});

describe("easy wins", () => {
  const parsed = (key: keyof LeakAnswers, a: ReturnType<typeof on>) => checkLeak(LEAK_BY_KEY[key], a, "USD").parsed!;

  it("cuts about half the times for count items", () => {
    const p = parsed("delivery", on("25", { times: "5", freq: "m" }));
    const w = easyWin(LEAK_BY_KEY.delivery, p, yearlyLeak(LEAK_BY_KEY.delivery, p))!;
    expect(w.action).toBe("Cook instead of ordering 2× a month");
    expect(w.savedYearlyMinor).toBe(60_000n); // $25 × 2 × 12
  });

  it("halves a once-a-period habit with an “every other time” tip", () => {
    const p = parsed("topups", on("6", { times: "1", freq: "w" }));
    const w = easyWin(LEAK_BY_KEY.topups, p, 31_200n)!;
    expect(w.action).toMatch(/every other time/);
    expect(w.savedYearlyMinor).toBe(15_600n);
  });

  it("keeps all of an unused membership or late fees, half of the rest", () => {
    expect(easyWin(LEAK_BY_KEY.gym, parsed("gym", on("40")), 48_000n)!.savedYearlyMinor).toBe(48_000n);
    expect(easyWin(LEAK_BY_KEY.late, parsed("late", on("60", { freq: "y" })), 6_000n)!.savedYearlyMinor).toBe(6_000n);
    expect(easyWin(LEAK_BY_KEY.subs, parsed("subs", on("30")), 36_001n)!.savedYearlyMinor).toBe(18_001n);
  });

  it("uses the custom name", () => {
    const w = easyWin(LEAK_BY_KEY.other, parsed("other", on("5", { name: "Vending machine" })), 6_000n)!;
    expect(w.label).toBe("Vending machine");
    expect(w.action).toBe("Cut Vending machine in half");
  });

  it("has nothing to say about a zero leak", () => {
    expect(easyWin(LEAK_BY_KEY.subs, parsed("subs", on("30")), 0n)).toBeNull();
  });
});

describe("whatItBecomes", () => {
  it("translates a yearly saving into everyday terms (plain savings)", () => {
    const b = whatItBecomes(146_800n, "USD").map((x) => x.text);
    // $1,468/yr → $122.33/month → $1,000 fund in 9 months; 14 weeks of $100 groceries; 2 weekends at $500.
    expect(b).toEqual([
      "A starter emergency fund ($1,000) in 9 months",
      "14 weeks of groceries a year (at $100 a week)",
      "2 weekends away a year (about $500 each)",
      "$7,340 kept over 5 years — just the savings, no interest",
    ]);
  });

  it("drops comparisons that don't fit small savings", () => {
    const b = whatItBecomes(1_200n, "USD").map((x) => x.emoji);
    expect(b).toEqual(["🐷"]); // $12/yr: fund would take 84 months
  });

  it("uses local reference prices", () => {
    expect(whatItBecomes(1_200_000n, "SEK")[0]!.text).toMatch(/kr\s?10,000|10,000\s?kr|SEK/);
  });
});

describe("share links", () => {
  const s = state({
    coffee: on("4.50", { times: "4", freq: "w" }),
    subs: on("30", { freq: "m" }),
    interest: on("2000", { apr: "22.9" }),
    late: on("60", { freq: "y" }),
    other: on("15", { freq: "w", name: "Vending_machine & co" }),
  }, "GBP");

  it("encodes compactly and round-trips", () => {
    const q = encodeLeakParams(s)!;
    expect(q).toBe("c=GBP&k=4.50x4w&s=30m&i=2000_22.9&f=60y&o=15w_Vending_machine+%26+co");
    const back = decodeLeakParams(new URLSearchParams(q))!;
    expect(back.currency).toBe("GBP");
    expect(encodeLeakParams(back)).toBe(q);
    expect(computeLeaks(back).result!.yearlyMinor).toBe(computeLeaks(s).result!.yearlyMinor);
    expect(back.answers.lunch.on).toBe(false);
    expect(back.answers.other.name).toBe("Vending_machine & co");
  });

  it("decodes Next's searchParams object shape and ignores unknown keys", () => {
    const back = decodeLeakParams({ c: "usd", s: "30m", utm_source: "whatsapp" });
    expect(back?.currency).toBe("USD");
    expect(back?.answers.subs).toMatchObject({ on: true, amount: "30", freq: "m" });
  });

  it("leaves out skipped and zero items, and needs at least one leak", () => {
    expect(encodeLeakParams(state({ subs: on("30"), lunch: { ...on("9"), on: false } }))).toBe("c=USD&s=30m");
    expect(encodeLeakParams(state({}))).toBeNull();
  });

  it("won't encode while an answer is invalid", () => {
    expect(encodeLeakParams(state({ subs: on("30"), coffee: on("4", { times: "0" }) }))).toBeNull();
    expect(encodeLeakParams(state({ interest: on("2000", { apr: "200" }) }))).toBeNull();
  });

  it("rejects junk", () => {
    const bad = [
      "",
      "c=USD",
      "c=XYZ&s=30m",
      "c=USD&c=GBP&s=30m",
      "c=USD&s=30",
      "c=USD&s=30q",
      "c=USD&s=0m",
      "c=USD&s=-5m",
      "c=USD&s=1.234m",
      "c=USD&s=30m&s=40m",
      "c=USD&s=3x2m", // amount items don't take times
      "c=USD&k=4.5w", // count items need times
      "c=USD&k=4.5x0w",
      "c=USD&k=4.5x100w",
      "c=USD&i=2000",
      "c=USD&i=2000_0",
      "c=USD&i=2000_150",
      "c=USD&o=15w",
      "c=USD&o=15w_",
      `c=USD&o=15w_${"x".repeat(41)}`,
      "c=USD&s=99999999999m",
      "c=USD&s=<script>",
    ];
    for (const q of bad) expect(decodeLeakParams(new URLSearchParams(q)), q).toBeNull();
  });

  it("builds the share message", () => {
    const r = computeLeaks(s).result!;
    expect(leakShareText(r, "GBP")).toBe("I found £2,594/year of money leaks 😳");
    expect(leakShareText(computeLeaks(state({})).result, "USD")).toMatch(/found none/);
  });
});

describe("leakOgSummary", () => {
  it("summarises a shared result", () => {
    const s = decodeLeakParams(new URLSearchParams("c=USD&k=4.50x4w&l=10x2w&s=30m"))!;
    const o = leakOgSummary(s)!;
    expect(o.query).toBe("c=USD&k=4.50x4w&l=10x2w&s=30m");
    expect(o.headline).toBe("$2,336 a year");
    expect(o.title).toBe("I found $2,336/year of money leaks 😳");
    expect(o.sub).toBe("leaking away — about $195 a month, $6.40 a day");
    expect(o.chips[0]).toBe("Biggest: Lunches bought");
    expect(o.chips).toHaveLength(3);
  });

  it("returns null for missing or invalid links", () => {
    expect(leakOgSummary(null)).toBeNull();
    expect(leakOgSummary(decodeLeakParams(new URLSearchParams("c=USD&s=abc")))).toBeNull();
  });
});
