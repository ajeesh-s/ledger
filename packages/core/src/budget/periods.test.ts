// packages/core/src/budget/periods.test.ts

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  daysInMonth,
  effectiveAnchorDay,
  generatePeriod,
  listPeriodStarts,
} from "./periods.js";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function d(iso: string): Date {
  return new Date(iso + "T00:00:00Z");
}

// ─── daysInMonth ─────────────────────────────────────────────────────────────

describe("daysInMonth", () => {
  it("returns 31 for January", () => {
    expect(daysInMonth(2024, 1)).toBe(31);
  });
  it("returns 29 for February in a leap year", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
  });
  it("returns 28 for February in a non-leap year", () => {
    expect(daysInMonth(2023, 2)).toBe(28);
  });
  it("returns 30 for April", () => {
    expect(daysInMonth(2024, 4)).toBe(30);
  });
});

// ─── effectiveAnchorDay ───────────────────────────────────────────────────────

describe("effectiveAnchorDay", () => {
  it("clamps anchor 31 to 28 in Feb non-leap", () => {
    expect(effectiveAnchorDay(31, 2023, 2)).toBe(28);
  });
  it("clamps anchor 31 to 29 in Feb leap year", () => {
    expect(effectiveAnchorDay(31, 2024, 2)).toBe(29);
  });
  it("returns anchor unchanged when it fits", () => {
    expect(effectiveAnchorDay(15, 2024, 3)).toBe(15);
  });
  it("clamps anchor 29 to 28 in Feb non-leap", () => {
    expect(effectiveAnchorDay(29, 2023, 2)).toBe(28);
  });
});

// ─── generatePeriod — known fixtures ─────────────────────────────────────────

describe("generatePeriod — known fixtures", () => {
  it("anchor=25, date in mid-period (after anchor)", () => {
    const p = generatePeriod(25, d("2024-03-10"));
    expect(p.start.toISOString().slice(0, 10)).toBe("2024-02-25");
    expect(p.end.toISOString().slice(0, 10)).toBe("2024-03-24");
  });

  it("anchor=25, date exactly on anchor day", () => {
    const p = generatePeriod(25, d("2024-03-25"));
    expect(p.start.toISOString().slice(0, 10)).toBe("2024-03-25");
    expect(p.end.toISOString().slice(0, 10)).toBe("2024-04-24");
  });

  it("anchor=1, wraps calendar month", () => {
    const p = generatePeriod(1, d("2024-03-15"));
    expect(p.start.toISOString().slice(0, 10)).toBe("2024-03-01");
    expect(p.end.toISOString().slice(0, 10)).toBe("2024-03-31");
  });

  it("anchor=31, February (non-leap) — clamps to 28", () => {
    const p = generatePeriod(31, d("2023-02-15"));
    expect(p.start.toISOString().slice(0, 10)).toBe("2023-01-31");
    expect(p.end.toISOString().slice(0, 10)).toBe("2023-02-27");
  });

  it("anchor=31, straddling December → January", () => {
    const p = generatePeriod(31, d("2024-01-15"));
    expect(p.start.toISOString().slice(0, 10)).toBe("2023-12-31");
    expect(p.end.toISOString().slice(0, 10)).toBe("2024-01-30");
  });
});

// ─── generatePeriod — property tests ─────────────────────────────────────────

describe("generatePeriod — properties", () => {
  /** All anchor × month × leap/non-leap combos via fast-check */
  const anchorArb = fc.integer({ min: 1, max: 31 });
  const dateArb = fc.date({
    min: new Date("2000-01-01"),
    max: new Date("2030-12-31"),
  });

  it("date is always within the returned period", () => {
    fc.assert(
      fc.property(anchorArb, dateArb, (anchor, date) => {
        const utcDate = new Date(
          Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
        );
        const p = generatePeriod(anchor, utcDate);
        expect(utcDate >= p.start).toBe(true);
        expect(utcDate <= p.end).toBe(true);
      }),
    );
  });

  it("period never spans more than 31 days", () => {
    fc.assert(
      fc.property(anchorArb, dateArb, (anchor, date) => {
        const utcDate = new Date(
          Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
        );
        const p = generatePeriod(anchor, utcDate);
        const days =
          (p.end.getTime() - p.start.getTime()) / (1000 * 60 * 60 * 24) + 1;
        expect(days).toBeLessThanOrEqual(31);
        expect(days).toBeGreaterThanOrEqual(28);
      }),
    );
  });

  it("start is always before or equal to end", () => {
    fc.assert(
      fc.property(anchorArb, dateArb, (anchor, date) => {
        const utcDate = new Date(
          Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
        );
        const p = generatePeriod(anchor, utcDate);
        expect(p.start <= p.end).toBe(true);
      }),
    );
  });

  it("throws on anchor below 1", () => {
    expect(() => generatePeriod(0, new Date())).toThrow(RangeError);
  });

  it("throws on anchor above 31", () => {
    expect(() => generatePeriod(32, new Date())).toThrow(RangeError);
  });
});

// ─── listPeriodStarts ─────────────────────────────────────────────────────────

describe("listPeriodStarts", () => {
  it("returns an ordered list spanning the date range", () => {
    const starts = listPeriodStarts(25, d("2024-01-01"), d("2024-06-30"));
    expect(starts.length).toBeGreaterThan(0);
    // All starts should be in order
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]!.getTime()).toBeGreaterThan(starts[i - 1]!.getTime());
    }
  });
});
