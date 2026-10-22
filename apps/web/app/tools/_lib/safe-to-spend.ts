// Pure maths for the public "safe to spend until payday" calculator. All money in minor units.

import { computeSafeToSpend, fromMinorUnits, generatePeriod, toMinorUnits } from "@ledger/core";

export interface SafeToSpendToolInput {
  takeHomeMinor: bigint;
  billsMinor: bigint;
  debtMinimumsMinor: bigint;
  savingsMinor: bigint;
  spentMinor: bigint;
  /** Day of the month you're paid (1–31; clamped to short months). */
  payday: number;
  /** Today's local date. */
  today: Date;
  currency: string;
}

export interface SafeToSpendToolResult {
  /** Take-home pay minus bills, debt minimums and savings. */
  spendableMinor: bigint;
  /** Spendable minus what's already spent this cycle (can be negative). */
  remainingMinor: bigint;
  /** Remaining ÷ days left, rounded down; 0 when nothing is left. */
  perDayMinor: bigint;
  /** Days left including today, up to the day before payday. */
  daysLeft: number;
  /** First day of the current cycle (local date). */
  cycleStart: Date;
  /** Next payday (local date). */
  nextPayday: Date;
  /** Fixed costs and goals are larger than take-home pay. */
  overCommitted: boolean;
  /** Spending has already gone past what was available. */
  overspent: boolean;
}

const DAY = 86_400_000;

export function computeSafeToSpendTool(input: SafeToSpendToolInput): SafeToSpendToolResult {
  const { currency } = input;
  // generatePeriod works on UTC calendar dates; feed it today's local calendar date.
  const todayUtc = new Date(Date.UTC(input.today.getFullYear(), input.today.getMonth(), input.today.getDate()));
  const period = generatePeriod(input.payday, todayUtc);
  const daysLeft = Math.round((period.end.getTime() - todayUtc.getTime()) / DAY) + 1;
  const nextPaydayUtc = new Date(period.end.getTime() + DAY);

  const { safeToSpend } = computeSafeToSpend({
    income: fromMinorUnits(input.takeHomeMinor, currency),
    debtReserved: fromMinorUnits(input.debtMinimumsMinor, currency),
    totalBudgeted: fromMinorUnits(input.billsMinor + input.savingsMinor, currency),
  });
  const spendableMinor = toMinorUnits(safeToSpend);
  const remainingMinor = spendableMinor - input.spentMinor;
  const perDayMinor = remainingMinor > 0n ? remainingMinor / BigInt(Math.max(1, daysLeft)) : 0n;

  const local = (d: Date) => new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return {
    spendableMinor,
    remainingMinor,
    perDayMinor,
    daysLeft,
    cycleStart: local(period.start),
    nextPayday: local(nextPaydayUtc),
    overCommitted: spendableMinor < 0n,
    overspent: spendableMinor >= 0n && remainingMinor < 0n,
  };
}
