// packages/core/src/insights/leaks.ts
//
// "Money leaks": pure rules that find where money quietly slips away.
//
//   leak_creeping_category  a category running ≥ 25% above its usual pace for this point of the pay cycle
//   leak_small_purchases    lots of small buys in leak-prone categories (coffee, fast food, delivery…)
//   leak_fees_interest      bank fees, interest, late fees, ATM and FX fees, fines
//   leak_subscriptions      what active subscriptions cost per year (+ ones we haven't seen a charge for)
//   leak_summary            the estimated total for this pay cycle and a yearly projection
//
// Everything is integer minor units (bigint) and currency-aware: thresholds come from the user's income
// when we know it, otherwise from a rough per-currency price level; the currency's exponent comes from the
// shared currency table. Categories are matched by normalised name (own name first, then the parent's),
// so renamed and user-made categories work, and a missing/deleted category never crashes a rule.
//
// Payloads follow the existing insight shape ({ ruleKey, payload }) with bigints as strings, plus a
// friendly title/description and a suggested action. Clients may render their own copy from the numbers.

import type { Insight, InsightRule } from "./engine";
import { runInsightRules } from "./engine";
import { generatePeriod } from "../budget/periods";
import { getCurrencyInfo } from "../shared/currency";

// ─── Input types ──────────────────────────────────────────────────────────────

export type LeakTransaction = {
  /** Negative = expense, positive = income (income is ignored). */
  readonly amountMinor: bigint;
  /** Plain calendar date, YYYY-MM-DD. */
  readonly occurredOn: string;
  readonly categoryId: string | null;
  readonly note?: string | null | undefined;
  /** When set and different from the input currency, the transaction is ignored (no FX here). */
  readonly currency?: string | null | undefined;
};

export type LeakCategory = {
  readonly id: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly kind?: string | null | undefined;
  readonly iconKey?: string | null | undefined;
  readonly colour?: string | null | undefined;
};

export type LeakSubscription = {
  readonly id: string;
  readonly name: string;
  readonly amountMinor: bigint;
  /** "monthly" | "yearly" | "weekly" (anything else is treated as monthly). */
  readonly frequency: string;
  readonly categoryId: string | null;
  /** Only "active" (or missing) subscriptions count. */
  readonly status?: string | null | undefined;
  readonly currency?: string | null | undefined;
};

export type MoneyLeaksInput = {
  readonly currency: string;
  /** The user's local "today", YYYY-MM-DD. */
  readonly today: string;
  /** Day of month the user is paid (1–31). */
  readonly paydayAnchorDay: number;
  /** Monthly income in minor units (0 when unknown). */
  readonly baselineIncomeMinor: bigint;
  /** The user's transactions — at least the last ~4 pay cycles. Older ones are fine (ignored). */
  readonly transactions: readonly LeakTransaction[];
  readonly categories: readonly LeakCategory[];
  readonly subscriptions?: readonly LeakSubscription[] | undefined;
  /**
   * Date of the user's earliest transaction ever. Used to tell "no spending" from "not tracking yet" in
   * older cycles. Defaults to the earliest date in `transactions`.
   */
  readonly firstActivityOn?: string | null | undefined;
};

// ─── Output types ─────────────────────────────────────────────────────────────

export type LeakKind = "creeping" | "small_purchases" | "fees" | "subscriptions" | "summary";

export type LeakAction = { readonly label: string; readonly href: string };

export type LeakItem = {
  readonly id: string;
  readonly name: string;
  readonly amountMinor: string;
  readonly yearlyMinor?: string;
  readonly count?: number;
  readonly iconKey?: string | null;
  readonly colour?: string | null;
  readonly kind?: string;
  /** Subscriptions only: no charge seen in its category for 60+ days. */
  readonly stale?: boolean;
};

export type LeakPayload = {
  readonly leak: true;
  readonly kind: LeakKind;
  readonly severity: "info" | "warning";
  readonly title: string;
  readonly description: string;
  readonly action: LeakAction;
  readonly currency: string;
  /** The headline amount: extra spend, cycle total, fees… in minor units. */
  readonly amountMinor: string;
  /** Rough yearly projection of `amountMinor`, rounded to a friendly figure. */
  readonly yearlyMinor: string;
  readonly categoryId?: string | null;
  readonly categoryName?: string;
  readonly iconKey?: string | null;
  readonly colour?: string | null;
  /** creeping: spend so far this cycle vs the usual amount by the same day of earlier cycles (fees: this cycle). */
  readonly currentMinor?: string;
  readonly usualMinor?: string;
  readonly changePct?: number;
  /** small_purchases: number of buys this cycle. */
  readonly count?: number;
  /** small_purchases: leak group key ("coffee", "food_delivery"…). */
  readonly group?: LeakGroup;
  readonly items?: readonly LeakItem[];
  /** fees: the number of days the totals cover. */
  readonly windowDays?: number;
  /** summary: number of leaks found. */
  readonly leakCount?: number;
};

export type MoneyLeaksReport = {
  readonly currency: string;
  readonly cycle: { readonly start: string; readonly end: string; readonly elapsedDays: number; readonly lengthDays: number };
  /** Earlier pay cycles with tracked data that comparisons can use (0–3). */
  readonly historyCycles: number;
  /** Expenses logged this pay cycle (any category). */
  readonly cycleExpenseCount: number;
  /** Estimated leak this pay cycle (creeping extra + small buys + fees, without double counting). */
  readonly totalMinor: string;
  readonly yearlyMinor: string;
  /** Leak insights, biggest first; the summary (if any) is first. */
  readonly insights: Insight[];
};

// ─── Thresholds ───────────────────────────────────────────────────────────────

/** Creeping: at least this much above usual (percent). */
export const CREEP_MIN_PCT = 25;
/** Creeping: earlier cycles needed for a fair "usual". */
export const CREEP_MIN_HISTORY = 2;
/** Creeping: how many earlier cycles are averaged. */
export const CREEP_MAX_HISTORY = 3;
/** Creeping: don't judge a cycle in its first few days. */
export const CREEP_MIN_ELAPSED_DAYS = 5;
/** Small purchases: at least this many buys in a group this cycle. */
export const SMALL_MIN_COUNT = 5;
/** A purchase is "small" up to this share of monthly income (basis points: 200 = 2%). */
export const SMALL_MAX_INCOME_BP = 200n;
/** An earlier cycle counts as tracked if the first transaction is no later than this many days into it. */
const COVERAGE_GRACE_DAYS = 3;
/** Yearly projections never extrapolate from less than this many days. */
const MIN_PROJECTION_DAYS = 30;
const STALE_SUBSCRIPTION_DAYS = 60;
const MAX_PER_KIND = 3;

/**
 * Rough units of each currency per US dollar. Only used to size "small" and "meaningful" amounts when
 * we don't know the user's income (or to keep income-based thresholds sensible) — never for conversion.
 */
const LOCAL_PER_USD: Record<string, number> = {
  USD: 1, EUR: 0.9, GBP: 0.8, JPY: 150, INR: 85, CAD: 1.4, AUD: 1.5, CHF: 0.9, CNY: 7, BRL: 5.5,
  AED: 3.7, SGD: 1.3, NZD: 1.7, MXN: 18, SAR: 3.75, ZAR: 18, HKD: 7.8, KRW: 1350, SEK: 10, NOK: 10.5,
  DKK: 7, PLN: 4, CZK: 23, THB: 35, IDR: 16000, VND: 25000, PHP: 57, MYR: 4.5, TRY: 35, NGN: 1500,
  KES: 130, GHS: 15, EGP: 48, TWD: 32, HUF: 360,
};

export type LeakThresholds = {
  /** Largest amount that counts as a small purchase. */
  readonly smallMaxMinor: bigint;
  /** Smallest amount worth telling someone about (creeping extra, small-buy total). */
  readonly meaningfulMinor: bigint;
  /** Smallest "usual" spend a creeping comparison is made against. */
  readonly baselineMinMinor: bigint;
  /** A Cash & ATM transaction up to this amount is treated as a fee (bigger ones are withdrawals). */
  readonly atmFeeMaxMinor: bigint;
};

/** Minor units of `currency` worth roughly `usd` US dollars (1:1 for unknown currencies). */
export function usdEquivalentMinor(usd: number, currency: string): bigint {
  const info = getCurrencyInfo(currency);
  const rate = LOCAL_PER_USD[info.code] ?? 1;
  return BigInt(Math.round(usd * rate * 10 ** info.minorUnits));
}

const clamp = (v: bigint, lo: bigint, hi: bigint) => (v < lo ? lo : v > hi ? hi : v);

export function leakThresholds(currency: string, baselineIncomeMinor: bigint): LeakThresholds {
  const local = (usd: number) => usdEquivalentMinor(usd, currency);
  const income = baselineIncomeMinor > 0n ? baselineIncomeMinor : 0n;
  return {
    smallMaxMinor: income > 0n ? clamp((income * SMALL_MAX_INCOME_BP) / 10_000n, local(5), local(50)) : local(20),
    meaningfulMinor: income > 0n ? clamp((income * 50n) / 10_000n, local(5), local(25)) : local(15),
    baselineMinMinor: local(5),
    atmFeeMaxMinor: local(6),
  };
}

// ─── Category matching ────────────────────────────────────────────────────────

export type LeakGroup =
  | "food_delivery"
  | "fast_food"
  | "coffee"
  | "convenience"
  | "online_shopping"
  | "alcohol_tobacco"
  | "nightlife"
  | "video_games";

export type FeeKind = "interest" | "late_fees" | "fines" | "bank_fees" | "fx_fees" | "atm";

/** Lower-case, accent-free, "&" → "and", punctuation → spaces, padded so \b-style matching is easy. */
export function normaliseCategoryName(name: string | null | undefined): string {
  const s = (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${s} `;
}

const GROUP_PATTERNS: [LeakGroup, RegExp][] = [
  ["food_delivery", /( food| meal)s? deliver| deliveroo | uber ?eats | doordash | just ?eat | swiggy | zomato | grubhub | foodpanda | wolt | glovo | takeout | take out /],
  ["fast_food", / fast ?food | burgers? | pizza | fried chicken | kebabs? | quick bites? | drive thr(u|ough) | mcdonald/],
  ["coffee", / coffee| cafes? | caffe | espresso | latte | starbucks | snacks? | bubble tea | boba | tea shop /],
  ["convenience", / convenience | corner shop | variety | department store| bargain | dollar store| pound shop| newsagent| kiosk| vending /],
  ["online_shopping", / online shop| online order| amazon | marketplace | e ?commerce | aliexpress | temu | shein | ebay | etsy /],
  ["alcohol_tobacco", / alcohol | tobacco | cigar| vap(e|es|ing) | liquor | off licen| beer | wine | spirits | booze /],
  ["nightlife", / bars? | pubs? | nightlife | night out | clubbing /],
  ["video_games", / video ?games? | gaming | in ?game | game purchases? | steam | playstation | xbox | nintendo | app store /],
];

const FEE_PATTERNS: [FeeKind, RegExp][] = [
  ["late_fees", / late (payment )?(fee|fees|charge|charges) | penalt/],
  ["fx_fees", / fx | foreign (exchange|transaction)| exchange fee| transfer fee| currency (exchange|conversion)| remittance fee| wire fee/],
  ["bank_fees", / bank (fee|fees|charge|charges) | account fees? | card fees? | monthly fees? | maintenance fees? | overdraft fees? /],
  ["interest", / interest | overdraft | finance charges? /],
  ["atm", / atm | cash machine| cash withdrawal/],
  ["fines", / fines? | parking tickets? | speeding | traffic tickets? /],
];

/** Spending in these is a plan, a bill or saving — never a "leak", even when it goes up. */
const NOT_A_LEAK = / saving| invest| pension| retire| emergency fund| crypto | gold | precious | rent | mortgage | tax | taxes | council | insurance| loans? | credit card payment| debt| repayments?| child support| tuition| school fees| childcare| nursery | uncategori| one off | miscellaneous /;

/** Leak group for a category name, or null. "Grocery delivery" is groceries, not a takeaway habit. */
export function leakGroupForName(name: string | null | undefined): LeakGroup | null {
  const n = normaliseCategoryName(name);
  if (/ grocer/.test(n)) return null;
  for (const [group, re] of GROUP_PATTERNS) if (re.test(n)) return group;
  if (/ delivery /.test(n) && !/ parcel| post | courier| moving /.test(n)) return "food_delivery";
  return null;
}

export function feeKindForName(name: string | null | undefined): FeeKind | null {
  const n = normaliseCategoryName(name);
  // "Union & Professional Fees", "Tuition & School Fees" are costs of something, not charges for money.
  if (/ union | professional | tuition | school | exam/.test(n)) return null;
  for (const [kind, re] of FEE_PATTERNS) if (re.test(n)) return kind;
  return null;
}

type CategoryInfo = {
  readonly id: string;
  readonly name: string;
  readonly iconKey: string | null;
  readonly colour: string | null;
  readonly group: LeakGroup | null;
  readonly fee: FeeKind | null;
  readonly excluded: boolean;
  readonly income: boolean;
};

/** Own name first; the parent's name only fills in what the own name doesn't say. */
function classifyCategories(categories: readonly LeakCategory[]): Map<string, CategoryInfo> {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const out = new Map<string, CategoryInfo>();
  for (const c of categories) {
    if (!c || typeof c.id !== "string") continue;
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    const own = normaliseCategoryName(c.name);
    const parentName = parent?.name ?? null;
    const ownFee = feeKindForName(c.name);
    const ownGroup = ownFee ? null : leakGroupForName(c.name);
    const fee = ownFee ?? (ownGroup ? null : feeKindForName(parentName));
    const group = ownGroup ?? (fee ? null : leakGroupForName(parentName));
    const excluded = !fee && !group && (NOT_A_LEAK.test(own) || (parentName !== null && NOT_A_LEAK.test(normaliseCategoryName(parentName))));
    out.set(c.id, {
      id: c.id,
      name: c.name || "Unnamed category",
      iconKey: c.iconKey ?? null,
      colour: c.colour ?? null,
      group,
      fee,
      excluded,
      income: c.kind === "income" || parent?.kind === "income",
    });
  }
  return out;
}

// ─── Dates ────────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;
const isYmd = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const toYmd = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => toYmd(new Date(toDate(ymd).getTime() + n * DAY_MS));
/** Inclusive number of days from a to b. */
const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY_MS) + 1;
const minYmd = (a: string, b: string) => (a < b ? a : b);
const maxYmd = (a: string, b: string) => (a > b ? a : b);

type Cycle = { readonly start: string; readonly end: string };

function cycleContaining(anchorDay: number, ymd: string): Cycle {
  const anchor = Number.isInteger(anchorDay) && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : 1;
  const p = generatePeriod(anchor, toDate(ymd));
  return { start: toYmd(p.start), end: toYmd(p.end) };
}

// ─── Formatting ───────────────────────────────────────────────────────────────

/** Friendly money: whole units from 10 up ("$97", "$1,160"), cents below ("$4.95"). */
export function formatLeakAmount(minor: bigint, currency: string): string {
  const info = getCurrencyInfo(currency);
  const value = Number(minor) / 10 ** info.minorUnits;
  const decimals = Math.abs(value) >= 10 ? 0 : info.minorUnits;
  try {
    return new Intl.NumberFormat(info.locale, {
      style: "currency",
      currency: info.code,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return `${value.toFixed(decimals)} ${info.code}`;
  }
}

/** Rounds a yearly projection: whole units, to the nearest 10 from 1,000 up. */
export function roundYearly(minor: bigint, currency: string): bigint {
  const unit = 10n ** BigInt(getCurrencyInfo(currency).minorUnits);
  const step = minor >= unit * 1000n ? unit * 10n : unit;
  return ((minor + step / 2n) / step) * step;
}

const annualise = (amount: bigint, days: number) =>
  (amount * 365n) / BigInt(Math.max(MIN_PROJECTION_DAYS, Math.max(1, Math.round(days))));

// ─── Analysis (shared by all rules, computed once per input) ──────────────────

type Expense = { readonly amount: bigint; readonly on: string; readonly categoryId: string | null; readonly note: string };

type CreepFinding = {
  readonly cat: CategoryInfo;
  readonly current: bigint;
  readonly usual: bigint;
  readonly delta: bigint;
  readonly pct: number;
  readonly yearly: bigint;
};

type SmallFinding = {
  readonly group: LeakGroup;
  readonly count: number;
  readonly total: bigint;
  readonly yearly: bigint;
  readonly top: CategoryInfo;
  readonly perCategory: readonly { cat: CategoryInfo; count: number; total: bigint; yearly: bigint }[];
};

type FeesFinding = {
  readonly cycleTotal: bigint;
  readonly windowTotal: bigint;
  readonly windowDays: number;
  readonly yearly: bigint;
  readonly perCategory: readonly { cat: CategoryInfo; total: bigint; cycle: bigint; yearly: bigint; count: number }[];
};

type SubsFinding = {
  readonly monthly: bigint;
  readonly yearly: bigint;
  readonly items: readonly { id: string; name: string; yearly: bigint; cat: CategoryInfo | null; stale: boolean }[];
};

type Analysis = {
  readonly currency: string;
  readonly cycle: Cycle;
  readonly elapsedDays: number;
  readonly lengthDays: number;
  readonly history: readonly Cycle[];
  readonly cycleExpenseCount: number;
  readonly creeping: readonly CreepFinding[];
  readonly small: readonly SmallFinding[];
  readonly fees: FeesFinding | null;
  readonly subs: SubsFinding | null;
};

const cache = new WeakMap<MoneyLeaksInput, Analysis>();

export function analyseMoneyLeaks(input: MoneyLeaksInput): Analysis {
  const hit = cache.get(input);
  if (hit) return hit;
  const result = analyse(input);
  cache.set(input, result);
  return result;
}

function analyse(input: MoneyLeaksInput): Analysis {
  const currency = getCurrencyInfo(input.currency || "GBP").code;
  const today = isYmd(input.today) ? input.today : toYmd(new Date());
  const cycle = cycleContaining(input.paydayAnchorDay, today);
  const elapsedDays = daysBetween(cycle.start, today);
  const lengthDays = daysBetween(cycle.start, cycle.end);
  const t = leakThresholds(currency, input.baselineIncomeMinor ?? 0n);
  const cats = classifyCategories(input.categories ?? []);

  const expenses: Expense[] = [];
  let firstSeen: string | null = null;
  for (const tx of input.transactions ?? []) {
    if (!tx || !isYmd(tx.occurredOn) || typeof tx.amountMinor !== "bigint") continue;
    if (tx.currency && getCurrencyInfo(tx.currency).code !== currency) continue;
    if (firstSeen === null || tx.occurredOn < firstSeen) firstSeen = tx.occurredOn;
    if (tx.amountMinor >= 0n || tx.occurredOn > today) continue;
    expenses.push({ amount: -tx.amountMinor, on: tx.occurredOn, categoryId: tx.categoryId ?? null, note: tx.note ?? "" });
  }
  const firstActivity = isYmd(input.firstActivityOn) ? minYmd(input.firstActivityOn, firstSeen ?? input.firstActivityOn) : firstSeen;

  // Earlier cycles we can compare against: only ones the user was already tracking from (near) the start.
  const history: Cycle[] = [];
  let prevEnd = addDays(cycle.start, -1);
  for (let i = 0; i < CREEP_MAX_HISTORY && firstActivity; i++) {
    const c = cycleContaining(input.paydayAnchorDay, prevEnd);
    if (firstActivity > addDays(c.start, COVERAGE_GRACE_DAYS)) break;
    history.push(c);
    prevEnd = addDays(c.start, -1);
  }

  const inRange = (on: string, from: string, to: string) => on >= from && on <= to;
  const catOf = (id: string | null) => (id ? cats.get(id) ?? null : null);
  const cycleExpenses = expenses.filter((e) => inRange(e.on, cycle.start, today));

  // Window for yearly projections: the tracked history plus this cycle so far.
  const windowStart = firstActivity
    ? maxYmd(history.length ? history[history.length - 1]!.start : cycle.start, firstActivity)
    : cycle.start;
  const windowDays = daysBetween(windowStart, today);
  const windowExpenses = expenses.filter((e) => inRange(e.on, windowStart, today));

  // ── Creeping categories ──
  const creeping: CreepFinding[] = [];
  if (history.length >= CREEP_MIN_HISTORY && elapsedDays >= CREEP_MIN_ELAPSED_DAYS) {
    const current = new Map<string, bigint>();
    for (const e of cycleExpenses) if (e.categoryId) current.set(e.categoryId, (current.get(e.categoryId) ?? 0n) + e.amount);
    const past = history.map((h) => {
      const to = minYmd(addDays(h.start, elapsedDays - 1), h.end);
      const m = new Map<string, bigint>();
      for (const e of expenses) if (e.categoryId && inRange(e.on, h.start, to)) m.set(e.categoryId, (m.get(e.categoryId) ?? 0n) + e.amount);
      return m;
    });
    for (const [id, cur] of current) {
      const cat = catOf(id);
      if (!cat || cat.excluded || cat.fee || cat.income) continue;
      const usual = past.reduce((s, m) => s + (m.get(id) ?? 0n), 0n) / BigInt(past.length);
      if (usual < t.baselineMinMinor) continue;
      const delta = cur - usual;
      if (delta < t.meaningfulMinor || cur * 100n < usual * BigInt(100 + CREEP_MIN_PCT)) continue;
      const pct = Math.round((Number(delta) / Number(usual)) * 100);
      // Assume the extra repeats once per cycle (conservative: the cycle isn't over yet).
      creeping.push({ cat, current: cur, usual, delta, pct, yearly: roundYearly(delta * 12n, currency) });
    }
    creeping.sort((a, b) => (b.delta > a.delta ? 1 : b.delta < a.delta ? -1 : 0));
  }

  // ── Small purchases ──
  const small: SmallFinding[] = [];
  {
    type Acc = { count: number; total: bigint; windowTotal: bigint };
    const byCat = new Map<string, Acc>();
    const isSmall = (e: Expense) => e.amount <= t.smallMaxMinor;
    for (const e of windowExpenses) {
      const cat = catOf(e.categoryId);
      if (!cat?.group || cat.income || !isSmall(e)) continue;
      const acc = byCat.get(cat.id) ?? { count: 0, total: 0n, windowTotal: 0n };
      acc.windowTotal += e.amount;
      if (e.on >= cycle.start) {
        acc.count++;
        acc.total += e.amount;
      }
      byCat.set(cat.id, acc);
    }
    const groups = new Map<LeakGroup, { cat: CategoryInfo; acc: Acc }[]>();
    for (const [id, acc] of byCat) {
      const cat = cats.get(id)!;
      const list = groups.get(cat.group!) ?? [];
      list.push({ cat, acc });
      groups.set(cat.group!, list);
    }
    for (const [group, list] of groups) {
      const count = list.reduce((s, x) => s + x.acc.count, 0);
      const total = list.reduce((s, x) => s + x.acc.total, 0n);
      if (count < SMALL_MIN_COUNT || total < t.meaningfulMinor) continue;
      const windowTotal = list.reduce((s, x) => s + x.acc.windowTotal, 0n);
      const active = list.filter((x) => x.acc.count > 0).sort((a, b) => (b.acc.total > a.acc.total ? 1 : -1));
      small.push({
        group,
        count,
        total,
        yearly: roundYearly(annualise(windowTotal, windowDays), currency),
        top: active[0]!.cat,
        perCategory: active.map((x) => ({
          cat: x.cat,
          count: x.acc.count,
          total: x.acc.total,
          yearly: annualise(x.acc.windowTotal, windowDays),
        })),
      });
    }
    small.sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0));
  }

  // ── Fees & interest ──
  let fees: FeesFinding | null = null;
  {
    const byCat = new Map<string, { cat: CategoryInfo; total: bigint; cycle: bigint; count: number }>();
    for (const e of windowExpenses) {
      const cat = catOf(e.categoryId);
      if (!cat?.fee || cat.income) continue;
      // Cash & ATM holds withdrawals too: only small amounts or ones the note calls a fee are fees.
      if (cat.fee === "atm" && e.amount > t.atmFeeMaxMinor && !/fee|charge|surcharge/i.test(e.note)) continue;
      const acc = byCat.get(cat.id) ?? { cat, total: 0n, cycle: 0n, count: 0 };
      acc.total += e.amount;
      acc.count++;
      if (e.on >= cycle.start) acc.cycle += e.amount;
      byCat.set(cat.id, acc);
    }
    const list = [...byCat.values()].sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0));
    const windowTotal = list.reduce((s, x) => s + x.total, 0n);
    if (windowTotal > 0n) {
      fees = {
        cycleTotal: list.reduce((s, x) => s + x.cycle, 0n),
        windowTotal,
        windowDays,
        yearly: roundYearly(annualise(windowTotal, windowDays), currency),
        perCategory: list.map((x) => ({ ...x, yearly: annualise(x.total, windowDays) })),
      };
    }
  }

  // ── Subscriptions ──
  let subs: SubsFinding | null = null;
  {
    const active = (input.subscriptions ?? []).filter(
      (s) =>
        s &&
        typeof s.amountMinor === "bigint" &&
        s.amountMinor > 0n &&
        (!s.status || s.status === "active") &&
        (!s.currency || getCurrencyInfo(s.currency).code === currency),
    );
    if (active.length > 0) {
      const yearlyOf = (s: LeakSubscription) =>
        s.frequency === "yearly" ? s.amountMinor : s.frequency === "weekly" ? s.amountMinor * 52n : s.amountMinor * 12n;
      // "Not seen lately" needs 60+ days of tracking, and only makes sense for things billed at least monthly.
      const trackedLongEnough = !!firstActivity && daysBetween(firstActivity, today) > STALE_SUBSCRIPTION_DAYS;
      const since = addDays(today, -STALE_SUBSCRIPTION_DAYS);
      const seen = new Set(expenses.filter((e) => e.on >= since && e.categoryId).map((e) => e.categoryId!));
      const items = active
        .map((s) => {
          const cat = catOf(s.categoryId);
          const stale = trackedLongEnough && !!cat && s.frequency !== "yearly" && !seen.has(cat.id);
          return { id: s.id, name: s.name || "Subscription", yearly: yearlyOf(s), cat, stale };
        })
        .sort((a, b) => (b.yearly > a.yearly ? 1 : b.yearly < a.yearly ? -1 : 0));
      const yearly = items.reduce((s, x) => s + x.yearly, 0n);
      subs = { monthly: yearly / 12n, yearly, items };
    }
  }

  return {
    currency,
    cycle,
    elapsedDays,
    lengthDays,
    history,
    cycleExpenseCount: cycleExpenses.length,
    creeping,
    small,
    fees,
    subs,
  };
}

// ─── Rules ────────────────────────────────────────────────────────────────────

const GROUP_LABEL: Record<LeakGroup, string> = {
  food_delivery: "food delivery",
  fast_food: "fast food",
  coffee: "coffee & snack",
  convenience: "convenience store",
  online_shopping: "online shopping",
  alcohol_tobacco: "alcohol & tobacco",
  nightlife: "bar & night-out",
  video_games: "gaming",
};

const FEE_LABEL: Record<FeeKind, string> = {
  interest: "Interest",
  late_fees: "Late fees",
  fines: "Fines",
  bank_fees: "Bank fees",
  fx_fees: "FX & transfer fees",
  atm: "ATM fees",
};

function leak(ruleKey: string, payload: LeakPayload): Insight {
  return { ruleKey, payload: payload as unknown as Record<string, unknown> };
}

export const creepingCategoryRule: InsightRule<MoneyLeaksInput> = {
  key: "leak_creeping_category",
  evaluate(input) {
    const a = analyseMoneyLeaks(input);
    if (a.creeping.length === 0) return null;
    const fmt = (v: bigint) => formatLeakAmount(v, a.currency);
    return a.creeping.slice(0, MAX_PER_KIND).map((f) =>
      leak("leak_creeping_category", {
        leak: true,
        kind: "creeping",
        severity: "warning",
        title: `${f.cat.name} is up ${f.pct}% this pay cycle`,
        description: `That's ${fmt(f.delta)} more than usual by this point in your cycle (${fmt(f.current)} so far vs about ${fmt(f.usual)}). A ${f.cat.name} envelope in your budget can help keep it steady.`,
        action: { label: "Set an envelope", href: "/budget" },
        currency: a.currency,
        amountMinor: f.delta.toString(),
        yearlyMinor: f.yearly.toString(),
        categoryId: f.cat.id,
        categoryName: f.cat.name,
        iconKey: f.cat.iconKey,
        colour: f.cat.colour,
        currentMinor: f.current.toString(),
        usualMinor: f.usual.toString(),
        changePct: f.pct,
      }),
    );
  },
};

export const smallPurchasesRule: InsightRule<MoneyLeaksInput> = {
  key: "leak_small_purchases",
  evaluate(input) {
    const a = analyseMoneyLeaks(input);
    if (a.small.length === 0) return null;
    const fmt = (v: bigint) => formatLeakAmount(v, a.currency);
    return a.small.slice(0, MAX_PER_KIND).map((f) =>
      leak("leak_small_purchases", {
        leak: true,
        kind: "small_purchases",
        severity: "info",
        title: `${f.count} ${GROUP_LABEL[f.group]} buys this pay cycle add up to ${fmt(f.total)}`,
        description: `Small amounts are easy to miss. At this pace that's about ${fmt(f.yearly)} a year — skipping even a few could free up real money.`,
        action: { label: "Set a limit", href: "/budget" },
        currency: a.currency,
        amountMinor: f.total.toString(),
        yearlyMinor: f.yearly.toString(),
        categoryId: f.top.id,
        categoryName: f.perCategory.length === 1 ? f.top.name : capitalise(GROUP_LABEL[f.group]),
        iconKey: f.top.iconKey,
        colour: f.top.colour,
        count: f.count,
        group: f.group,
        items: f.perCategory.map((x) => ({
          id: x.cat.id,
          name: x.cat.name,
          amountMinor: x.total.toString(),
          yearlyMinor: x.yearly.toString(),
          count: x.count,
          iconKey: x.cat.iconKey,
          colour: x.cat.colour,
        })),
      }),
    );
  },
};

export const feesInterestRule: InsightRule<MoneyLeaksInput> = {
  key: "leak_fees_interest",
  evaluate(input) {
    const a = analyseMoneyLeaks(input);
    const f = a.fees;
    if (!f) return null;
    const fmt = (v: bigint) => formatLeakAmount(v, a.currency);
    const top = f.perCategory[0]!;
    const hasInterest = f.perCategory.some((x) => x.cat.fee === "interest" || x.cat.fee === "late_fees");
    const title = `You've paid ${fmt(f.windowTotal)} in fees & interest in ${f.windowDays} days`;
    const thisCycle = f.cycleTotal > 0n ? ` (${fmt(f.cycleTotal)} so far this pay cycle)` : "";
    const biggest = f.perCategory.length > 1 ? ` The biggest is ${top.cat.name} (${fmt(top.total)}).` : "";
    return leak("leak_fees_interest", {
      leak: true,
      kind: "fees",
      severity: "warning",
      title,
      description: `That's about ${fmt(f.yearly)} a year for nothing in return${thisCycle}.${biggest} ${
        hasInterest ? "Paying down the priciest balance first cuts interest fastest." : "A fee-free account or card could make most of this disappear."
      }`,
      action: hasInterest ? { label: "Open payoff plan", href: "/debts" } : { label: "Review fees", href: "/transactions" },
      currency: a.currency,
      amountMinor: f.windowTotal.toString(),
      currentMinor: f.cycleTotal.toString(),
      yearlyMinor: f.yearly.toString(),
      categoryId: top.cat.id,
      categoryName: top.cat.name,
      iconKey: top.cat.iconKey,
      colour: top.cat.colour,
      windowDays: f.windowDays,
      items: f.perCategory.map((x) => ({
        id: x.cat.id,
        name: x.cat.name,
        amountMinor: x.total.toString(),
        yearlyMinor: x.yearly.toString(),
        count: x.count,
        iconKey: x.cat.iconKey,
        colour: x.cat.colour,
        kind: FEE_LABEL[x.cat.fee!],
      })),
    });
  },
};

export const subscriptionsRule: InsightRule<MoneyLeaksInput> = {
  key: "leak_subscriptions",
  evaluate(input) {
    const a = analyseMoneyLeaks(input);
    const s = a.subs;
    if (!s) return null;
    const fmt = (v: bigint) => formatLeakAmount(v, a.currency);
    const n = s.items.length;
    const priciest = s.items
      .slice(0, 3)
      .map((x) => `${x.name} ${fmt(x.yearly)}`)
      .join(", ");
    const stale = s.items.filter((x) => x.stale);
    const staleText = stale.length
      ? ` We haven't seen a charge for ${stale.map((x) => x.name).join(", ")} in ${STALE_SUBSCRIPTION_DAYS}+ days — if ${stale.length === 1 ? "it's" : "they're"} cancelled, mark ${stale.length === 1 ? "it" : "them"} so.`
      : "";
    return leak("leak_subscriptions", {
      leak: true,
      kind: "subscriptions",
      severity: "info",
      title: `Your subscriptions cost ${fmt(roundYearly(s.yearly, a.currency))} a year`,
      description: `${n} active, about ${fmt(s.monthly)} a month. The priciest per year: ${priciest}. Cancelling one you rarely use is the easiest saving there is.${staleText}`,
      action: { label: "Review subscriptions", href: "/subscriptions" },
      currency: a.currency,
      amountMinor: s.monthly.toString(),
      yearlyMinor: s.yearly.toString(),
      categoryId: s.items[0]?.cat?.id ?? null,
      iconKey: s.items[0]?.cat?.iconKey ?? null,
      colour: s.items[0]?.cat?.colour ?? null,
      count: n,
      items: s.items.map((x) => ({
        id: x.id,
        name: x.name,
        amountMinor: (x.yearly / 12n).toString(),
        yearlyMinor: x.yearly.toString(),
        iconKey: x.cat?.iconKey ?? null,
        colour: x.cat?.colour ?? null,
        stale: x.stale,
      })),
    });
  },
};

/** Per-category leak this cycle, without double counting (a category can be both creeping and small buys). */
function leakTotals(a: Analysis): { total: bigint; yearly: bigint; count: number } {
  const cycle = new Map<string, bigint>();
  const yearly = new Map<string, bigint>();
  const bump = (id: string, c: bigint, y: bigint) => {
    if (c > (cycle.get(id) ?? 0n)) cycle.set(id, c);
    if (y > (yearly.get(id) ?? 0n)) yearly.set(id, y);
  };
  const creeping = a.creeping.slice(0, MAX_PER_KIND);
  const small = a.small.slice(0, MAX_PER_KIND);
  for (const f of creeping) bump(f.cat.id, f.delta, f.delta * 12n);
  for (const f of small) for (const x of f.perCategory) bump(x.cat.id, x.total, x.yearly);
  for (const x of a.fees?.perCategory ?? []) bump(x.cat.id, x.cycle, x.yearly);
  const sum = (m: Map<string, bigint>) => [...m.values()].reduce((s, v) => s + v, 0n);
  return {
    total: sum(cycle),
    yearly: roundYearly(sum(yearly), a.currency),
    count: creeping.length + small.length + (a.fees ? 1 : 0),
  };
}

export const leakSummaryRule: InsightRule<MoneyLeaksInput> = {
  key: "leak_summary",
  evaluate(input) {
    const a = analyseMoneyLeaks(input);
    const { total, yearly, count } = leakTotals(a);
    if (count === 0 || (total <= 0n && yearly <= 0n)) return null;
    const fmt = (v: bigint) => formatLeakAmount(v, a.currency);
    return leak("leak_summary", {
      leak: true,
      kind: "summary",
      severity: "info",
      title: total > 0n ? `About ${fmt(total)} slipped away this pay cycle` : `Small leaks are adding up`,
      description: `Across ${count} leak${count === 1 ? "" : "s"} we spotted, that's roughly ${fmt(yearly)} a year if nothing changes. Plugging even one makes a difference.`,
      action: { label: "See all leaks", href: "/insights" },
      currency: a.currency,
      amountMinor: total.toString(),
      yearlyMinor: yearly.toString(),
      leakCount: count,
    });
  },
};

/** The leak rules, in display order (summary first). */
export const moneyLeakRules: InsightRule<MoneyLeaksInput>[] = [
  leakSummaryRule,
  feesInterestRule,
  creepingCategoryRule,
  smallPurchasesRule,
  subscriptionsRule,
];

/** Runs every leak rule and returns them with the cycle context the UI needs. */
export function computeMoneyLeaks(input: MoneyLeaksInput): MoneyLeaksReport {
  const a = analyseMoneyLeaks(input);
  const insights = runInsightRules(moneyLeakRules, input);
  // Biggest yearly first, summary pinned on top, subscriptions (committed spend) last.
  const rank = (i: Insight) => {
    const p = i.payload as unknown as LeakPayload;
    return p.kind === "summary" ? 2 : p.kind === "subscriptions" ? 0 : 1;
  };
  insights.sort((x, y) => {
    const r = rank(y) - rank(x);
    if (r !== 0) return r;
    const yx = BigInt((x.payload as unknown as LeakPayload).yearlyMinor);
    const yy = BigInt((y.payload as unknown as LeakPayload).yearlyMinor);
    return yy > yx ? 1 : yy < yx ? -1 : 0;
  });
  const totals = leakTotals(a);
  return {
    currency: a.currency,
    cycle: { start: a.cycle.start, end: a.cycle.end, elapsedDays: a.elapsedDays, lengthDays: a.lengthDays },
    historyCycles: a.history.length,
    cycleExpenseCount: a.cycleExpenseCount,
    totalMinor: totals.total.toString(),
    yearlyMinor: totals.yearly.toString(),
    insights,
  };
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
