// Pure maths for the public subscription cost calculator. All money in minor units.

import { checkAmount, checkName } from "@/lib/validation";
import { roundDiv } from "./budget-split";

export type BillingCycle = "weekly" | "monthly" | "quarterly" | "yearly";

export const BILLING_CYCLES: Array<{ value: BillingCycle; label: string; perYear: bigint }> = [
  { value: "weekly", label: "Weekly", perYear: 52n },
  { value: "monthly", label: "Monthly", perYear: 12n },
  { value: "quarterly", label: "Quarterly", perYear: 4n },
  { value: "yearly", label: "Yearly", perYear: 1n },
];

export const MAX_SUBSCRIPTIONS = 15;
export const LONG_RUN_YEARS = 5;

const PER_YEAR = Object.fromEntries(BILLING_CYCLES.map((c) => [c.value, c.perYear])) as Record<BillingCycle, bigint>;

export interface Subscription {
  id: string;
  name: string;
  priceMinor: bigint;
  cycle: BillingCycle;
}

/** What one subscription costs over a year: weekly × 52, monthly × 12, every 3 months × 4, yearly × 1. */
export function yearlyCost(priceMinor: bigint, cycle: BillingCycle): bigint {
  return priceMinor * PER_YEAR[cycle];
}

/** Average monthly cost: the yearly cost ÷ 12, rounded to the nearest minor unit. */
export function monthlyCost(priceMinor: bigint, cycle: BillingCycle): bigint {
  return cycle === "monthly" ? priceMinor : roundDiv(yearlyCost(priceMinor, cycle), 12n);
}

export interface RankedSubscription extends Subscription {
  monthlyMinor: bigint;
  yearlyMinor: bigint;
  /** Share of the yearly total, 0–100. */
  share: number;
  cancelled: boolean;
}

export interface SubscriptionSummary {
  /** Everything, including subscriptions marked to cancel. */
  monthlyMinor: bigint;
  yearlyMinor: bigint;
  longRunMinor: bigint;
  /** Most expensive first (by yearly cost; ties keep the order you entered them). */
  ranked: RankedSubscription[];
  /** What cancelling the marked subscriptions saves. */
  savedMonthlyMinor: bigint;
  savedYearlyMinor: bigint;
  savedLongRunMinor: bigint;
  /** Totals for the subscriptions you keep. */
  keptMonthlyMinor: bigint;
  keptYearlyMinor: bigint;
  cancelledCount: number;
}

export function summariseSubscriptions(subs: Subscription[], cancelled: ReadonlySet<string> = new Set()): SubscriptionSummary {
  const rows = subs.map((s) => ({
    ...s,
    monthlyMinor: monthlyCost(s.priceMinor, s.cycle),
    yearlyMinor: yearlyCost(s.priceMinor, s.cycle),
    cancelled: cancelled.has(s.id),
  }));
  const yearlyMinor = rows.reduce((t, r) => t + r.yearlyMinor, 0n);
  const savedYearlyMinor = rows.reduce((t, r) => t + (r.cancelled ? r.yearlyMinor : 0n), 0n);
  const monthlyMinor = rows.reduce((t, r) => t + r.monthlyMinor, 0n);
  const savedMonthlyMinor = rows.reduce((t, r) => t + (r.cancelled ? r.monthlyMinor : 0n), 0n);
  const ranked = rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (a.r.yearlyMinor === b.r.yearlyMinor ? a.i - b.i : a.r.yearlyMinor > b.r.yearlyMinor ? -1 : 1))
    .map(({ r }) => ({ ...r, share: yearlyMinor > 0n ? (Number(r.yearlyMinor) / Number(yearlyMinor)) * 100 : 0 }));
  const years = BigInt(LONG_RUN_YEARS);
  return {
    monthlyMinor,
    yearlyMinor,
    longRunMinor: yearlyMinor * years,
    ranked,
    savedMonthlyMinor,
    savedYearlyMinor,
    savedLongRunMinor: savedYearlyMinor * years,
    keptMonthlyMinor: monthlyMinor - savedMonthlyMinor,
    keptYearlyMinor: yearlyMinor - savedYearlyMinor,
    cancelledCount: rows.filter((r) => r.cancelled).length,
  };
}

/* ── Form validation ──────────────────────────────────────────────────── */

export interface SubscriptionRow {
  id: string;
  name: string;
  price: string;
  cycle: BillingCycle;
}

export type SubscriptionRowErrors = Partial<Record<"name" | "price", string>>;

export function validateSubscriptionRows(
  rows: SubscriptionRow[],
  currency: string,
): { errors: Record<string, SubscriptionRowErrors>; subs: Subscription[] | null } {
  const errors: Record<string, SubscriptionRowErrors> = {};
  const subs: Subscription[] = [];
  for (const row of rows) {
    const name = checkName(row.name, { label: "a name", max: 60 });
    const price = checkAmount(row.price, currency);
    if (name.ok && price.ok) {
      subs.push({ id: row.id, name: name.value, priceMinor: price.value.minor, cycle: row.cycle });
    } else {
      errors[row.id] = { ...(name.ok ? {} : { name: name.error }), ...(price.ok ? {} : { price: price.error }) };
    }
  }
  return { errors, subs: Object.keys(errors).length === 0 && rows.length > 0 ? subs : null };
}
