// Pure helpers for the public debt payoff calculator: validate the form rows and
// compare Snowball vs Avalanche with the same simulator the app uses.

import { simulatePayoff, toMinorUnits, type DebtInput } from "@ledger/core";
import { checkAmount, checkName, type Check } from "@/lib/validation";

export type PayoffStrategy = "snowball" | "avalanche";

export const MAX_DEBTS = 6;

export interface DebtRow {
  id: string;
  name: string;
  balance: string;
  apr: string;
  minPayment: string;
}

export type DebtRowErrors = Partial<Record<"name" | "balance" | "apr" | "minPayment", string>>;

export interface NamedDebt extends DebtInput {
  name: string;
}

/** APR in percent: 0–100 with at most 2 decimals. Empty means 0%. (Same rule as the Debts page.) */
export function checkApr(raw: string): Check<number> {
  const text = String(raw ?? "").trim().replace(",", ".");
  if (text === "") return { ok: true, value: 0 };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) {
    return { ok: false, error: text.startsWith("-") ? "The rate can't be negative." : "Enter a number, like 19.9." };
  }
  const n = Number(text);
  if (n > 100) return { ok: false, error: "Enter a rate from 0% to 100%." };
  if ((text.split(".")[1] ?? "").length > 2) return { ok: false, error: "Use at most 2 decimal places." };
  return { ok: true, value: n };
}

export function validateDebtRows(
  rows: DebtRow[],
  extra: string,
  currency: string,
): { errors: Record<string, DebtRowErrors>; extraError?: string; debts: NamedDebt[] | null; extraMinor: bigint } {
  const errors: Record<string, DebtRowErrors> = {};
  const debts: NamedDebt[] = [];
  for (const row of rows) {
    const e: DebtRowErrors = {};
    const name = checkName(row.name, { label: "a name", max: 60 });
    const balance = checkAmount(row.balance, currency);
    const apr = checkApr(row.apr);
    const min = checkAmount(row.minPayment, currency);
    if (!name.ok) e.name = name.error;
    if (!balance.ok) e.balance = balance.error;
    if (!apr.ok) e.apr = apr.error;
    if (!min.ok) e.minPayment = min.error;
    if (Object.keys(e).length) {
      errors[row.id] = e;
    } else if (name.ok && balance.ok && apr.ok && min.ok) {
      debts.push({ id: row.id, name: name.value, balanceMinor: balance.value.minor, apr: apr.value, minPaymentMinor: min.value.minor });
    }
  }
  const extraCheck = checkAmount(extra, currency, { optional: true, allowZero: true });
  const valid = Object.keys(errors).length === 0 && extraCheck.ok && rows.length > 0;
  return {
    errors,
    ...(extraCheck.ok ? {} : { extraError: extraCheck.error }),
    debts: valid ? debts : null,
    extraMinor: extraCheck.ok ? extraCheck.value.minor : 0n,
  };
}

export interface StrategySummary {
  strategy: PayoffStrategy;
  paidOff: boolean;
  months: number;
  interestMinor: bigint;
  /** Total balance across all debts at the end of each month; index 0 is today. */
  totalBalance: bigint[];
  /** Order the debts are cleared in, with the month each one hits zero (null if never). */
  clearOrder: Array<{ id: string; name: string; month: number | null }>;
}

export interface PayoffComparison {
  snowball: StrategySummary;
  avalanche: StrategySummary;
  monthlyBudgetMinor: bigint;
  /** Strategy that pays less interest (or finishes sooner); null when they come out the same. */
  better: PayoffStrategy | null;
  interestSavedMinor: bigint;
  monthsSaved: number;
}

function summarise(debts: NamedDebt[], strategy: PayoffStrategy, extraMinor: bigint, currency: string): StrategySummary {
  const res = simulatePayoff(debts, strategy, extraMinor, currency);
  const start = debts.reduce((s, d) => s + d.balanceMinor, 0n);
  const totalBalance = [start];
  const cleared = new Map<string, number>();
  for (const m of res.months) {
    let total = 0n;
    for (const p of m.payments) {
      const bal = toMinorUnits(p.balance);
      total += bal;
      if (bal <= 0n && !cleared.has(p.debtId)) cleared.set(p.debtId, m.month);
    }
    totalBalance.push(total);
  }
  const clearOrder = debts
    .map((d) => ({ id: d.id, name: d.name, month: cleared.get(d.id) ?? (d.balanceMinor <= 0n ? 0 : null) }))
    .sort((a, b) => (a.month ?? Infinity) - (b.month ?? Infinity));
  return {
    strategy,
    paidOff: res.paidOff,
    months: res.payoffMonths,
    interestMinor: toMinorUnits(res.totalInterestPaid),
    totalBalance,
    clearOrder,
  };
}

export function comparePayoff(debts: NamedDebt[], extraMinor: bigint, currency: string): PayoffComparison {
  const snowball = summarise(debts, "snowball", extraMinor, currency);
  const avalanche = summarise(debts, "avalanche", extraMinor, currency);
  const monthlyBudgetMinor = debts.reduce((s, d) => s + d.minPaymentMinor, 0n) + (extraMinor > 0n ? extraMinor : 0n);

  let better: PayoffStrategy | null = null;
  if (avalanche.paidOff !== snowball.paidOff) {
    better = avalanche.paidOff ? "avalanche" : "snowball";
  } else if (avalanche.paidOff) {
    if (avalanche.interestMinor !== snowball.interestMinor) {
      better = avalanche.interestMinor < snowball.interestMinor ? "avalanche" : "snowball";
    } else if (avalanche.months !== snowball.months) {
      better = avalanche.months < snowball.months ? "avalanche" : "snowball";
    }
  }
  const worse = better === "avalanche" ? snowball : avalanche;
  const best = better === "avalanche" ? avalanche : snowball;
  const comparable = better !== null && best.paidOff && worse.paidOff;
  return {
    snowball,
    avalanche,
    monthlyBudgetMinor,
    better,
    interestSavedMinor: comparable ? worse.interestMinor - best.interestMinor : 0n,
    monthsSaved: comparable ? worse.months - best.months : 0,
  };
}
