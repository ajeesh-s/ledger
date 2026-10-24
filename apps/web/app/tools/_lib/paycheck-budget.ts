// Pure maths for the public "budget by paycheck" calculator. All money in minor units.
//
// Dates are local calendar dates (midnight local time). Day arithmetic always goes through
// `new Date(y, m, d + n)` so daylight-saving changes can't shift a date by an hour into the
// previous day. Days 29–31 are clamped to the last day of shorter months.

import { daysInMonth } from "@ledger/core";
import { checkAmount, checkDate, checkInt, checkName } from "@/lib/validation";

export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";

export const PAY_FREQUENCIES: Array<{ value: PayFrequency; label: string }> = [
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every two weeks" },
  { value: "semimonthly", label: "Twice a month" },
  { value: "monthly", label: "Monthly" },
];

export const MAX_BILLS = 12;
/** How far ahead the plan looks, counted from the first payday. */
export const HORIZON_MONTHS = 2;

export type PaySchedule =
  | { frequency: "weekly" | "biweekly" | "monthly"; nextPayday: Date }
  | { frequency: "semimonthly"; days: [number, number]; from: Date };

export interface Bill {
  id: string;
  name: string;
  amountMinor: bigint;
  /** Day of the month it's due (1–31; clamped to short months). */
  dueDay: number;
}

export interface BillDue {
  id: string;
  name: string;
  amountMinor: bigint;
  due: Date;
}

export interface Paycheck {
  /** Payday (local date). */
  date: Date;
  /** Last day this paycheck has to cover — the day before the next payday. */
  coversUntil: Date;
  payMinor: bigint;
  bills: BillDue[];
  billsMinor: bigint;
  savingsMinor: bigint;
  /** Pay − bills − savings. Negative when the paycheck can't cover its bills. */
  leftMinor: bigint;
}

export interface PaycheckPlan {
  paychecks: Paycheck[];
  /** Bills due between `today` and the first payday — paid from money you already have. */
  dueBeforeFirst: BillDue[];
  totalPayMinor: bigint;
  totalBillsMinor: bigint;
  totalSavingsMinor: bigint;
  totalLeftMinor: bigint;
  /** Indexes of paychecks whose bills and savings are more than the pay. */
  shortIndexes: number[];
}

/* ── Dates ────────────────────────────────────────────────────────────── */

export const atMidnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** `day` in the given month (month may overflow, e.g. 12 → next January), clamped to the month's length. */
export function clampedDate(year: number, month: number, day: number): Date {
  const first = new Date(year, month, 1);
  const y = first.getFullYear();
  const m = first.getMonth();
  return new Date(y, m, Math.min(day, daysInMonth(y, m + 1)));
}

const sameOrBefore = (a: Date, b: Date) => a.getTime() <= b.getTime();

/** Local date → "YYYY-MM-DD" (what <input type="date"> uses). */
export function toYmd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fromYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** A sensible default next payday: the next Friday after today (today itself if it's Friday). */
export function nextFriday(today: Date): Date {
  return addDays(today, (5 - today.getDay() + 7) % 7);
}

/** Paydays in date order, from the first payday up to and including `until`. */
export function generatePaydays(schedule: PaySchedule, until: Date): Date[] {
  const out: Date[] = [];
  const push = (d: Date) => {
    if (!out.length || out[out.length - 1]!.getTime() !== d.getTime()) out.push(d);
  };
  // Hard stop so a bad input can never loop forever.
  const LIMIT = 400;

  if (schedule.frequency === "weekly" || schedule.frequency === "biweekly") {
    const step = schedule.frequency === "weekly" ? 7 : 14;
    const start = atMidnight(schedule.nextPayday);
    for (let i = 0; i < LIMIT; i++) {
      const d = addDays(start, i * step);
      if (d.getTime() > until.getTime()) break;
      push(d);
    }
  } else if (schedule.frequency === "monthly") {
    const start = atMidnight(schedule.nextPayday);
    const anchor = start.getDate();
    for (let i = 0; i < LIMIT; i++) {
      const d = clampedDate(start.getFullYear(), start.getMonth() + i, anchor);
      if (d.getTime() > until.getTime()) break;
      push(d);
    }
  } else if (schedule.frequency === "semimonthly") {
    const from = atMidnight(schedule.from);
    const [a, b] = [...schedule.days].sort((x, y) => x - y) as [number, number];
    for (let i = 0; i < LIMIT; i++) {
      const y = from.getFullYear();
      const m = from.getMonth() + i;
      const first = clampedDate(y, m, a);
      if (first.getTime() > until.getTime()) break;
      // Two late days (e.g. 30 and 31) can land on the same date in February — push() de-duplicates.
      for (const d of [first, clampedDate(y, m, b)]) {
        if (d.getTime() < from.getTime() || d.getTime() > until.getTime()) continue;
        push(d);
      }
    }
  }
  return out;
}

/** Every due date of each bill between `start` and `end` (inclusive), in date order. */
export function billOccurrences(bills: Bill[], start: Date, end: Date): BillDue[] {
  const out: BillDue[] = [];
  const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  for (let i = 0; i <= months; i++) {
    for (const bill of bills) {
      const due = clampedDate(start.getFullYear(), start.getMonth() + i, bill.dueDay);
      if (due.getTime() < start.getTime() || due.getTime() > end.getTime()) continue;
      out.push({ id: bill.id, name: bill.name, amountMinor: bill.amountMinor, due });
    }
  }
  return out.sort((x, y) => x.due.getTime() - y.due.getTime());
}

/* ── Plan ─────────────────────────────────────────────────────────────── */

export function planPaychecks(input: {
  schedule: PaySchedule;
  payMinor: bigint;
  savingsMinor: bigint;
  bills: Bill[];
  /** When given, bills due from today until the day before the first payday are listed separately. */
  today?: Date | undefined;
  horizonMonths?: number | undefined;
}): PaycheckPlan {
  const horizon = input.horizonMonths ?? HORIZON_MONTHS;
  const firstGuess = input.schedule.frequency === "semimonthly" ? input.schedule.from : input.schedule.nextPayday;
  // Look one extra month past the horizon so the last paycheck knows when the next one lands.
  const lookahead = clampedDate(firstGuess.getFullYear(), firstGuess.getMonth() + horizon + 2, 31);
  const all = generatePaydays(input.schedule, lookahead);
  const first = all[0];
  if (!first) {
    return emptyPlan();
  }
  const horizonEnd = clampedDate(first.getFullYear(), first.getMonth() + horizon, first.getDate());
  // Paychecks that land before the horizon (exclusive), each followed by the next payday.
  const dates = all.filter((d) => d.getTime() < horizonEnd.getTime());
  const following = all[dates.length] ?? horizonEnd;
  const lastEnd = addDays(following, -1);

  const occurrences = billOccurrences(input.bills, first, lastEnd);
  const paychecks: Paycheck[] = dates.map((date, i) => {
    const next = dates[i + 1] ?? following;
    const coversUntil = addDays(next, -1);
    // Each bill is paid from the latest paycheck on or before its due date.
    const bills = occurrences.filter((o) => sameOrBefore(date, o.due) && o.due.getTime() < next.getTime());
    const billsMinor = bills.reduce((s, b) => s + b.amountMinor, 0n);
    return {
      date,
      coversUntil,
      payMinor: input.payMinor,
      bills,
      billsMinor,
      savingsMinor: input.savingsMinor,
      leftMinor: input.payMinor - billsMinor - input.savingsMinor,
    };
  });

  const today = input.today ? atMidnight(input.today) : null;
  const dueBeforeFirst =
    today && today.getTime() < first.getTime() ? billOccurrences(input.bills, today, addDays(first, -1)) : [];

  const sum = (f: (p: Paycheck) => bigint) => paychecks.reduce((s, p) => s + f(p), 0n);
  return {
    paychecks,
    dueBeforeFirst,
    totalPayMinor: sum((p) => p.payMinor),
    totalBillsMinor: sum((p) => p.billsMinor),
    totalSavingsMinor: sum((p) => p.savingsMinor),
    totalLeftMinor: sum((p) => p.leftMinor),
    shortIndexes: paychecks.flatMap((p, i) => (p.leftMinor < 0n ? [i] : [])),
  };
}

function emptyPlan(): PaycheckPlan {
  return {
    paychecks: [],
    dueBeforeFirst: [],
    totalPayMinor: 0n,
    totalBillsMinor: 0n,
    totalSavingsMinor: 0n,
    totalLeftMinor: 0n,
    shortIndexes: [],
  };
}

export interface ShortfallAdvice {
  shortMinor: bigint;
  /** An earlier paycheck with enough spare money to set aside the shortfall, if any. */
  saveAheadFrom: { index: number; date: Date } | null;
  /** The largest bill in the short paycheck — the best one to ask to move. */
  biggestBill: BillDue | null;
}

/** What to suggest for a paycheck that can't cover its bills. */
export function shortfallAdvice(plan: PaycheckPlan, index: number): ShortfallAdvice | null {
  const p = plan.paychecks[index];
  if (!p || p.leftMinor >= 0n) return null;
  const shortMinor = -p.leftMinor;
  let saveAheadFrom: ShortfallAdvice["saveAheadFrom"] = null;
  // Nearest earlier paycheck with enough spare money.
  for (let i = index - 1; i >= 0; i--) {
    const prev = plan.paychecks[i]!;
    if (prev.leftMinor >= shortMinor) {
      saveAheadFrom = { index: i, date: prev.date };
      break;
    }
  }
  const biggestBill = p.bills.reduce<BillDue | null>((best, b) => (!best || b.amountMinor > best.amountMinor ? b : best), null);
  return { shortMinor, saveAheadFrom, biggestBill };
}

/* ── Form validation ──────────────────────────────────────────────────── */

export interface BillRow {
  id: string;
  name: string;
  amount: string;
  dueDay: string;
}

export type BillRowErrors = Partial<Record<"name" | "amount" | "dueDay", string>>;

export interface PaycheckForm {
  pay: string;
  savings: string;
  frequency: PayFrequency;
  /** YYYY-MM-DD, for weekly / every two weeks / monthly. */
  nextPayday: string;
  /** Days of the month, for twice a month. */
  semiDays: [string, string];
  bills: BillRow[];
}

export interface PaycheckFormResult {
  errors: {
    pay?: string;
    savings?: string;
    nextPayday?: string;
    semiFirst?: string;
    semiSecond?: string;
    bills: Record<string, BillRowErrors>;
  };
  /** Ready-to-plan input, or null while anything is invalid. */
  input: { schedule: PaySchedule; payMinor: bigint; savingsMinor: bigint; bills: Bill[] } | null;
}

/** How far ahead the next payday may be (a monthly payday can be up to a month away). */
const MAX_DAYS_AHEAD = 62;

export function validatePaycheckForm(form: PaycheckForm, currency: string, today: Date): PaycheckFormResult {
  const errors: PaycheckFormResult["errors"] = { bills: {} };
  const pay = checkAmount(form.pay, currency);
  const savings = checkAmount(form.savings, currency, { optional: true, allowZero: true });
  if (!pay.ok) errors.pay = pay.error;
  if (!savings.ok) errors.savings = savings.error;

  let schedule: PaySchedule | null = null;
  if (form.frequency === "semimonthly") {
    const a = checkInt(form.semiDays[0], 1, 31, "Enter a day from 1 to 31.");
    const b = checkInt(form.semiDays[1], 1, 31, "Enter a day from 1 to 31.");
    if (!a.ok) errors.semiFirst = a.error;
    if (!b.ok) errors.semiSecond = b.error;
    if (a.ok && b.ok) {
      if (a.value >= b.value) errors.semiSecond = "Enter a later day than the first payday.";
      else schedule = { frequency: "semimonthly", days: [a.value, b.value], from: atMidnight(today) };
    }
  } else {
    const d = checkDate(form.nextPayday, { label: "your next payday" });
    if (!d.ok) {
      errors.nextPayday = d.error;
    } else {
      const date = fromYmd(d.value);
      const t = atMidnight(today);
      if (date.getTime() < t.getTime()) errors.nextPayday = "Pick today or a date in the future.";
      else if (date.getTime() > addDays(t, MAX_DAYS_AHEAD).getTime()) errors.nextPayday = "Pick a date within the next two months.";
      else schedule = { frequency: form.frequency, nextPayday: date };
    }
  }

  const bills: Bill[] = [];
  for (const row of form.bills) {
    const e: BillRowErrors = {};
    const name = checkName(row.name, { label: "a name", max: 60 });
    const amount = checkAmount(row.amount, currency);
    const day = checkInt(row.dueDay, 1, 31, "Enter a day from 1 to 31.");
    if (!name.ok) e.name = name.error;
    if (!amount.ok) e.amount = amount.error;
    if (!day.ok) e.dueDay = day.error;
    if (name.ok && amount.ok && day.ok) bills.push({ id: row.id, name: name.value, amountMinor: amount.value.minor, dueDay: day.value });
    else errors.bills[row.id] = e;
  }

  const valid =
    pay.ok &&
    savings.ok &&
    schedule !== null &&
    !errors.semiFirst &&
    !errors.semiSecond &&
    Object.keys(errors.bills).length === 0;
  return {
    errors,
    input: valid && pay.ok && savings.ok && schedule ? { schedule, payMinor: pay.value.minor, savingsMinor: savings.value.minor, bills } : null,
  };
}
