import { describe, it, expect } from "vitest";
import { checkAmount, checkName, checkDate, checkDateRange, checkInt } from "./validation";

const err = (r: { ok: boolean; error?: string }) => (r.ok ? null : (r as { error: string }).error);

describe("checkAmount", () => {
  it("accepts valid amounts and converts with the currency's decimals", () => {
    const usd = checkAmount("12.5", "USD");
    expect(usd.ok && usd.value.minor).toBe(1250n);
    const jpy = checkAmount("1000", "JPY");
    expect(jpy.ok && jpy.value.minor).toBe(1000n);
    const comma = checkAmount("12,50", "EUR");
    expect(comma.ok && comma.value.minor).toBe(1250n);
  });

  it("rejects empty, text, negative, zero, too many decimals and huge values", () => {
    expect(err(checkAmount("", "USD"))).toBe("Enter an amount.");
    expect(err(checkAmount("abc", "USD"))).toMatch(/Enter a number/);
    expect(err(checkAmount("1e5", "USD"))).toMatch(/Enter a number/);
    expect(err(checkAmount("-5", "USD"))).toMatch(/negative/);
    expect(err(checkAmount("0", "USD"))).toMatch(/above zero/);
    expect(err(checkAmount("1.234", "USD"))).toMatch(/at most 2 decimal/);
    expect(err(checkAmount("10.5", "JPY"))).toMatch(/whole numbers/);
    expect(err(checkAmount("2000000000", "USD"))).toMatch(/too large/);
  });

  it("supports optional, zero and minimum rules", () => {
    expect(checkAmount("", "USD", { optional: true }).ok).toBe(true);
    expect(checkAmount("0", "USD", { allowZero: true }).ok).toBe(true);
    expect(err(checkAmount("0.5", "USD", { min: 1 }))).toMatch(/minimum/);
  });
});

describe("checkName", () => {
  it("trims, requires and limits length", () => {
    const ok = checkName("  Everyday   account ");
    expect(ok.ok && ok.value).toBe("Everyday account");
    expect(err(checkName("   ", { label: "an account name" }))).toBe("Enter an account name.");
    expect(err(checkName("x".repeat(101)))).toMatch(/under 100/);
  });
});

describe("dates", () => {
  it("validates real calendar dates", () => {
    expect(checkDate("2026-02-28").ok).toBe(true);
    expect(err(checkDate("2026-02-30"))).toBe("Use a valid date.");
    expect(err(checkDate(""))).toBe("Pick a date.");
  });

  it("requires the end on or after the start", () => {
    expect(checkDateRange("2026-10-01", "2026-10-01").ok).toBe(true);
    expect(checkDateRange("2026-10-05", "2026-10-01").errors.end).toMatch(/on or after/);
  });

  it("checks integer ranges", () => {
    expect(checkInt("15", 1, 28).ok).toBe(true);
    expect(checkInt("29", 1, 28).ok).toBe(false);
    expect(checkInt("2.5", 1, 28).ok).toBe(false);
  });
});
