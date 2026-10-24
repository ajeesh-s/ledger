// Pure maths for the public 50/30/20 budget calculator. All money in minor units.

import { checkAmount, checkInt } from "@/lib/validation";

export type Bucket = "needs" | "wants" | "savings";
export const BUCKETS: Bucket[] = ["needs", "wants", "savings"];

export type Split = Record<Bucket, number>;

export const PRESETS: Array<{ label: string; split: Split }> = [
  { label: "50/30/20", split: { needs: 50, wants: 30, savings: 20 } },
  { label: "60/20/20", split: { needs: 60, wants: 20, savings: 20 } },
  { label: "70/20/10", split: { needs: 70, wants: 20, savings: 10 } },
];

/** Round a non-negative fraction a/b to the nearest whole number (halves round up). */
export function roundDiv(a: bigint, b: bigint): bigint {
  return (2n * a + b) / (2n * b);
}

/**
 * Splits an amount by whole percentages that add up to 100. Needs and wants are rounded
 * down; savings gets the remainder, so the three always add back to exactly the amount.
 */
export function splitAmount(amountMinor: bigint, split: Split): Record<Bucket, bigint> {
  const needs = (amountMinor * BigInt(split.needs)) / 100n;
  const wants = (amountMinor * BigInt(split.wants)) / 100n;
  return { needs, wants, savings: amountMinor - needs - wants };
}

export type Status = "over" | "under" | "on-target";

export interface BucketResult {
  bucket: Bucket;
  percent: number;
  targetMinor: bigint;
  targetYearlyMinor: bigint;
  /** Your actual monthly figure, when you entered one (savings is what's left after needs and wants). */
  actualMinor: bigint | null;
  /** Actual − target. Positive means more than the target. */
  diffMinor: bigint | null;
  /** Actual as a whole-number percentage of income. */
  actualPercent: number | null;
  status: Status | null;
}

export interface SplitResult {
  monthlyMinor: bigint;
  yearlyMinor: bigint;
  buckets: Record<Bucket, BucketResult>;
  /** Needs + wants already exceed income. */
  overspending: boolean;
}

/** a as a whole-number percentage of b (exact integer rounding, works for negative a). */
function percentOf(a: bigint, b: bigint): number {
  const p = roundDiv((a < 0n ? -a : a) * 100n, b);
  return Number(a < 0n ? -p : p);
}

/** Within 1% of income counts as on target. */
const TOLERANCE_PERCENT = 1n;

export function computeSplit(input: {
  incomeMinor: bigint;
  period: "monthly" | "yearly";
  split: Split;
  actualNeedsMinor?: bigint | null | undefined;
  actualWantsMinor?: bigint | null | undefined;
}): SplitResult {
  const monthlyMinor = input.period === "monthly" ? input.incomeMinor : roundDiv(input.incomeMinor, 12n);
  const yearlyMinor = input.period === "yearly" ? input.incomeMinor : input.incomeMinor * 12n;
  const monthly = splitAmount(monthlyMinor, input.split);
  const yearly = splitAmount(yearlyMinor, input.split);

  const needsA = input.actualNeedsMinor ?? null;
  const wantsA = input.actualWantsMinor ?? null;
  // Savings (and debt payments) is whatever's left after needs and wants — only known when both are entered.
  const savingsA = needsA !== null && wantsA !== null ? monthlyMinor - needsA - wantsA : null;
  const actual: Record<Bucket, bigint | null> = { needs: needsA, wants: wantsA, savings: savingsA };

  const tolerance = (monthlyMinor * TOLERANCE_PERCENT) / 100n;
  const buckets = Object.fromEntries(
    BUCKETS.map((b) => {
      const a = actual[b];
      const diff = a === null ? null : a - monthly[b];
      let status: Status | null = null;
      if (diff !== null) status = diff > tolerance ? "over" : diff < -tolerance ? "under" : "on-target";
      return [
        b,
        {
          bucket: b,
          percent: input.split[b],
          targetMinor: monthly[b],
          targetYearlyMinor: yearly[b],
          actualMinor: a,
          diffMinor: diff,
          actualPercent: a === null || monthlyMinor === 0n ? null : percentOf(a, monthlyMinor),
          status,
        } satisfies BucketResult,
      ];
    }),
  ) as Record<Bucket, BucketResult>;

  return { monthlyMinor, yearlyMinor, buckets, overspending: savingsA !== null && savingsA < 0n };
}

/* ── Form validation ──────────────────────────────────────────────────── */

export interface SplitForm {
  income: string;
  period: "monthly" | "yearly";
  split: Record<Bucket, string>;
  actualNeeds: string;
  actualWants: string;
}

export interface SplitFormResult {
  errors: Partial<Record<"income" | "actualNeeds" | "actualWants" | Bucket, string>> & { splitTotal?: string };
  input: Parameters<typeof computeSplit>[0] | null;
  /** Sum of the percentages that parsed (for showing "adds up to 95%"). */
  splitSum: number;
}

export function validateSplitForm(form: SplitForm, currency: string): SplitFormResult {
  const errors: SplitFormResult["errors"] = {};
  const income = checkAmount(form.income, currency);
  if (!income.ok) errors.income = income.error;

  const split: Partial<Split> = {};
  for (const b of BUCKETS) {
    const c = checkInt(form.split[b], 0, 100, "Enter a whole number from 0 to 100.");
    if (c.ok) split[b] = c.value;
    else errors[b] = c.error;
  }
  const splitSum = BUCKETS.reduce((s, b) => s + (split[b] ?? 0), 0);
  const splitParsed = BUCKETS.every((b) => split[b] !== undefined);
  if (splitParsed && splitSum !== 100) errors.splitTotal = `The three parts add up to ${splitSum}% — make them add up to 100%.`;

  // Actual spending is optional and always monthly.
  const needs = form.actualNeeds.trim() === "" ? null : checkAmount(form.actualNeeds, currency, { allowZero: true });
  const wants = form.actualWants.trim() === "" ? null : checkAmount(form.actualWants, currency, { allowZero: true });
  if (needs && !needs.ok) errors.actualNeeds = needs.error;
  if (wants && !wants.ok) errors.actualWants = wants.error;

  const valid = Object.keys(errors).length === 0 && income.ok && splitParsed;
  return {
    errors,
    splitSum,
    input:
      valid && income.ok
        ? {
            incomeMinor: income.value.minor,
            period: form.period,
            split: split as Split,
            actualNeedsMinor: needs && needs.ok ? needs.value.minor : null,
            actualWantsMinor: wants && wants.ok ? wants.value.minor : null,
          }
        : null,
  };
}
