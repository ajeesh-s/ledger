// Formatting shared by the public tools. Currency only changes formatting — no conversion.

import { format, fromMinorUnits } from "@ledger/core";

export const TOOL_CURRENCIES = ["USD", "EUR", "GBP", "SEK", "INR"] as const;
export type ToolCurrency = (typeof TOOL_CURRENCIES)[number];

export const CURRENCY_LABELS: Record<ToolCurrency, string> = {
  USD: "USD — US dollar",
  EUR: "EUR — Euro",
  GBP: "GBP — British pound",
  SEK: "SEK — Swedish krona",
  INR: "INR — Indian rupee",
};

/** Symbol shown inside amount inputs. */
export function currencySymbol(currency: string): string {
  try {
    const part = new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value ?? currency;
  } catch {
    return currency;
  }
}

/** Minor units → "$1,234.56". */
export function formatMinor(minor: bigint, currency: string): string {
  return format(fromMinorUnits(minor, currency));
}

/** Minor units → short axis label ("$12K"). */
export function formatCompact(minor: bigint | number, currency: string, exponent: number): string {
  const major = Number(minor) / 10 ** exponent;
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(major);
  } catch {
    return String(Math.round(major));
  }
}

/** A date `months` months after `from`, as "Mar 2028". */
export function monthLabel(months: number, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth() + months, 1);
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

/** "2 years 3 months", "11 months". */
export function durationLabel(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} year${y === 1 ? "" : "s"}`);
  if (m > 0 || y === 0) parts.push(`${m} month${m === 1 ? "" : "s"}`);
  return parts.join(" ");
}
