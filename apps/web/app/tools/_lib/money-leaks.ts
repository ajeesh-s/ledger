// Pure maths for the public Money Leak Checker. All money in minor units (bigint).
//
// Every leak is turned into a yearly cost: price × times × how often that happens in a year
// (day 365, week 52, month 12, year 1). Card interest is balance × APR. Leaks are ranked by
// yearly cost, and the biggest ones get an "easy win": a concrete change and what it would save.

import { currencyExponent } from "@ledger/core";
import { checkAmount, checkInt, type Check } from "@/lib/validation";
import { roundDiv } from "./budget-split";
import { all, moneyShort, normAmount, one, readCurrency, type QueryInput } from "./share-params";
import type { ToolCurrency } from "./money";

/* ── Frequencies ─────────────────────────────────────────────────────── */

export type Freq = "d" | "w" | "m" | "y";

export const FREQS: Array<{ value: Freq; label: string; per: string; perYear: bigint }> = [
  { value: "d", label: "Day", per: "a day", perYear: 365n },
  { value: "w", label: "Week", per: "a week", perYear: 52n },
  { value: "m", label: "Month", per: "a month", perYear: 12n },
  { value: "y", label: "Year", per: "a year", perYear: 1n },
];

const FREQ = Object.fromEntries(FREQS.map((f) => [f.value, f])) as Record<Freq, (typeof FREQS)[number]>;

export function isFreq(v: string): v is Freq {
  return v in FREQ;
}

/** How many times something that happens once per `freq` happens in a year. */
export function perYear(freq: Freq): bigint {
  return FREQ[freq].perYear;
}

/** "a week", "a month"… */
export function perLabel(freq: Freq): string {
  return FREQ[freq].per;
}

/* ── The leaks ───────────────────────────────────────────────────────── */

export type LeakKey =
  | "coffee"
  | "lunch"
  | "delivery"
  | "subs"
  | "gym"
  | "bank"
  | "interest"
  | "late"
  | "impulse"
  | "topups"
  | "other";

/** count: price each × times per period · amount: a total per period · interest: balance × APR. */
export type LeakKind = "count" | "amount" | "interest";

interface WinContext {
  times: number;
  freq: Freq;
  /** Times cut (count items) — about half, at least one. */
  cut: number;
  name: string;
}

export interface LeakDef {
  key: LeakKey;
  /** One-letter query-string key. */
  param: string;
  kind: LeakKind;
  emoji: string;
  /** Short label for the breakdown. */
  label: string;
  /** The quiz question. */
  question: string;
  hint: string;
  /** Label for the price field ("Price each", "Monthly total"…). */
  amountLabel: string;
  /** Prefilled answer in USD (scaled for other currencies), or null to start empty and skippable. */
  defaults: { amount: number; times?: number; freq: Freq; apr?: string } | null;
  /** Placeholder shown when the item starts empty. */
  placeholder?: string;
  /** Share of the yearly cost the easy win keeps (1 = all of it, 0.5 = half). */
  keep: 1 | 0.5;
  /** The concrete change, e.g. "Brew at home 2× a week". */
  win: (c: WinContext) => string;
}

const half = (c: WinContext, verb: string, everyOther: string) =>
  c.times >= 2 ? `${verb} ${c.cut}× ${perLabel(c.freq)}` : everyOther;

export const LEAKS: LeakDef[] = [
  {
    key: "coffee",
    param: "k",
    kind: "count",
    emoji: "☕",
    label: "Takeaway coffee & snacks",
    question: "Takeaway coffee & snacks",
    hint: "The flat white on the way in, the pastry, the afternoon snack.",
    amountLabel: "Price each",
    defaults: { amount: 4.5, times: 4, freq: "w" },
    keep: 0.5,
    win: (c) => half(c, "Brew at home", "Brew at home every other time"),
  },
  {
    key: "lunch",
    param: "l",
    kind: "count",
    emoji: "🥪",
    label: "Lunches bought",
    question: "Lunches you buy",
    hint: "Meal deals, the canteen, the sandwich place near work.",
    amountLabel: "Price each",
    defaults: { amount: 10, times: 2, freq: "w" },
    keep: 0.5,
    win: (c) => half(c, "Pack lunch", "Pack lunch every other time"),
  },
  {
    key: "delivery",
    param: "d",
    kind: "count",
    emoji: "🛵",
    label: "Delivery & takeaway dinners",
    question: "Food delivery & takeaway dinners",
    hint: "Including the delivery fee, service charge and tip.",
    amountLabel: "Cost each",
    defaults: { amount: 25, times: 2, freq: "m" },
    keep: 0.5,
    win: (c) => half(c, "Cook instead of ordering", "Cook instead of ordering every other time"),
  },
  {
    key: "subs",
    param: "s",
    kind: "amount",
    emoji: "📺",
    label: "Subscriptions & streaming",
    question: "Subscriptions & streaming",
    hint: "Streaming, music, apps, cloud storage, boxes — your monthly total.",
    amountLabel: "Total",
    defaults: { amount: 30, freq: "m" },
    keep: 0.5,
    win: () => "Cancel or pause the ones you barely use",
  },
  {
    key: "gym",
    param: "g",
    kind: "amount",
    emoji: "🏋️",
    label: "Unused memberships",
    question: "Gym or memberships you rarely use",
    hint: "The gym you went to twice, a club, a class pass gathering dust.",
    amountLabel: "Cost",
    defaults: null,
    placeholder: "30",
    keep: 1,
    win: () => "Cancel or freeze what you don't use",
  },
  {
    key: "bank",
    param: "b",
    kind: "amount",
    emoji: "🏦",
    label: "Bank fees & overdraft",
    question: "Bank fees & overdraft charges",
    hint: "Account fees, overdraft fees and interest, ATM fees.",
    amountLabel: "Fees",
    defaults: null,
    placeholder: "12",
    keep: 0.5,
    win: () => "Set a low-balance alert or move to a no-fee account",
  },
  {
    key: "interest",
    param: "i",
    kind: "interest",
    emoji: "💳",
    label: "Card interest",
    question: "Credit card balance you carry",
    hint: "The balance left after you pay each month, and its APR.",
    amountLabel: "Balance carried",
    defaults: null,
    placeholder: "2,000",
    keep: 0.5,
    win: () => "Pay down half the balance — the interest halves too",
  },
  {
    key: "late",
    param: "f",
    kind: "amount",
    emoji: "⏰",
    label: "Late fees & fines",
    question: "Late fees & fines",
    hint: "Late payment fees, parking tickets, library fines, missed returns.",
    amountLabel: "Fees",
    defaults: null,
    placeholder: "60",
    keep: 1,
    win: () => "Turn on autopay or due-date reminders",
  },
  {
    key: "impulse",
    param: "p",
    kind: "amount",
    emoji: "🛍️",
    label: "Impulse online shopping",
    question: "Impulse online shopping",
    hint: "Things you didn't plan to buy — flash sales, one-click orders, late-night scrolling.",
    amountLabel: "Spend",
    defaults: { amount: 25, freq: "m" },
    keep: 0.5,
    win: () => "Try a 48-hour rule before you check out",
  },
  {
    key: "topups",
    param: "v",
    kind: "count",
    emoji: "🏪",
    label: "Convenience-store top-ups",
    question: "Convenience-store top-ups",
    hint: "Quick runs for milk, snacks or drinks — usually pricier than the big shop.",
    amountLabel: "Spend each",
    defaults: { amount: 6, times: 1, freq: "w" },
    keep: 0.5,
    win: (c) => half(c, "Skip a top-up run", "Add it to the big shop every other time"),
  },
  {
    key: "other",
    param: "o",
    kind: "amount",
    emoji: "✨",
    label: "Something else",
    question: "Anything else that slips away?",
    hint: "Vending machines, rides home, in-app purchases, lottery tickets…",
    amountLabel: "Cost",
    defaults: null,
    placeholder: "20",
    keep: 0.5,
    win: (c) => `Cut ${c.name.toLowerCase() === "other" ? "it" : c.name} in half`,
  },
];

export const LEAK_BY_KEY = Object.fromEntries(LEAKS.map((l) => [l.key, l])) as Record<LeakKey, LeakDef>;
export const LEAK_KEYS = LEAKS.map((l) => l.key);

export const MAX_TIMES = 99;
export const MAX_NAME = 40;
export const DEFAULT_OTHER_NAME = "Other";

/* ── Answers (form state, as typed) ──────────────────────────────────── */

export interface LeakAnswer {
  /** False when the item is skipped. */
  on: boolean;
  /** Price each (count), total per period (amount) or the balance (interest). */
  amount: string;
  /** Times per period (count items). */
  times: string;
  freq: Freq;
  /** APR % (interest). */
  apr: string;
  /** Label for the custom row. */
  name: string;
}

export type LeakAnswers = Record<LeakKey, LeakAnswer>;

export interface LeakState {
  currency: ToolCurrency;
  answers: LeakAnswers;
}

/** Rough price levels, so the prefilled examples look normal in each currency. */
const SCALE: Record<ToolCurrency, number> = { USD: 1, EUR: 1, GBP: 1, SEK: 10, INR: 40 };

function amountText(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function scaled(major: number, currency: ToolCurrency): string {
  const s = SCALE[currency];
  return amountText(s === 1 ? major : Math.round(major * s));
}

export function emptyAnswer(freq: Freq = "m"): LeakAnswer {
  return { on: false, amount: "", times: "1", freq, apr: "", name: "" };
}

/** Prefilled answers for a fresh check: typical everyday leaks on, the rest empty. */
export function defaultAnswers(currency: ToolCurrency): LeakAnswers {
  const out = {} as LeakAnswers;
  for (const l of LEAKS) {
    const d = l.defaults;
    out[l.key] = d
      ? { on: true, amount: scaled(d.amount, currency), times: String(d.times ?? 1), freq: d.freq, apr: d.apr ?? "", name: "" }
      : emptyAnswer(l.key === "late" ? "y" : "m");
  }
  return out;
}

/** Placeholder for an empty amount field, in the currency's rough price level. */
export function placeholderFor(def: LeakDef, currency: ToolCurrency): string {
  if (!def.placeholder) return "0";
  const n = Number(def.placeholder.replace(/,/g, ""));
  const v = Math.round(n * SCALE[currency]);
  return v.toLocaleString("en-GB");
}

/* ── Validation ──────────────────────────────────────────────────────── */

export interface ParsedLeak {
  amountMinor: bigint;
  times: number;
  freq: Freq;
  /** APR in basis points (22.9% → 2290). */
  aprBp: number;
  name: string;
}

export type LeakErrors = Partial<Record<"amount" | "times" | "apr" | "name", string>>;

const RATE = /^\d{1,3}(\.\d{1,2})?$/;

export function checkLeakApr(raw: string): Check<number> {
  const text = raw.trim().replace(",", ".").replace(/%$/, "");
  if (text === "") return { ok: false, error: "Enter the APR, like 22.9." };
  if (!RATE.test(text)) return { ok: false, error: "Enter a rate like 22.9 (up to 2 decimals)." };
  const n = Number(text);
  if (n <= 0) return { ok: false, error: "Enter a rate above 0%." };
  if (n > 100) return { ok: false, error: "Enter a rate of 100% or less." };
  return { ok: true, value: Math.round(n * 100) };
}

/**
 * Checks one answer. Skipped answers are fine (and parse to null). On answers need a valid
 * amount above zero, plus times (count) or an APR (interest).
 */
export function checkLeak(def: LeakDef, a: LeakAnswer, currency: string): { parsed: ParsedLeak | null; errors: LeakErrors } {
  if (!a.on) return { parsed: null, errors: {} };
  const errors: LeakErrors = {};
  const amount = checkAmount(a.amount, currency);
  if (!amount.ok) errors.amount = amount.error;
  let times = 1;
  if (def.kind === "count") {
    const t = checkInt(a.times, 1, MAX_TIMES, `Enter how many times, from 1 to ${MAX_TIMES}.`);
    if (t.ok) times = t.value;
    else errors.times = t.error;
  }
  let aprBp = 0;
  if (def.kind === "interest") {
    const r = checkLeakApr(a.apr);
    if (r.ok) aprBp = r.value;
    else errors.apr = r.error;
  }
  const name = def.key === "other" ? cleanName(a.name) || DEFAULT_OTHER_NAME : "";
  if (def.key === "other" && cleanName(a.name).length > MAX_NAME) errors.name = `Keep it under ${MAX_NAME} characters.`;
  if (Object.keys(errors).length || !amount.ok) return { parsed: null, errors };
  return { parsed: { amountMinor: amount.value.minor, times, freq: def.kind === "interest" ? "y" : a.freq, aprBp, name }, errors };
}

function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/** Yearly interest on a balance that's carried all year: balance × APR, rounded. */
export function yearlyInterest(balanceMinor: bigint, aprBp: number): bigint {
  return roundDiv(balanceMinor * BigInt(aprBp), 10_000n);
}

/** What one leak costs in a year. */
export function yearlyLeak(def: LeakDef, p: ParsedLeak): bigint {
  if (def.kind === "interest") return yearlyInterest(p.amountMinor, p.aprBp);
  return p.amountMinor * BigInt(def.kind === "count" ? p.times : 1) * perYear(p.freq);
}

/* ── Result ──────────────────────────────────────────────────────────── */

export interface LeakLine {
  key: LeakKey;
  emoji: string;
  label: string;
  yearlyMinor: bigint;
  monthlyMinor: bigint;
  /** Share of the yearly total, 0–100. */
  share: number;
}

export interface EasyWin {
  key: LeakKey;
  emoji: string;
  label: string;
  /** "Brew at home 2× a week". */
  action: string;
  savedYearlyMinor: bigint;
}

export interface Become {
  emoji: string;
  text: string;
}

export interface LeakResult {
  /** Leaks with a cost, biggest first (ties keep quiz order). */
  lines: LeakLine[];
  yearlyMinor: bigint;
  monthlyMinor: bigint;
  dailyMinor: bigint;
  /** yearly × 5 — plain savings, no returns. */
  fiveYearMinor: bigint;
  /** Up to three easy wins, biggest saving first. */
  wins: EasyWin[];
  winsYearlyMinor: bigint;
  /** What the easy wins add up to, in everyday terms. */
  become: Become[];
}

export const MAX_WINS = 3;

/** The easy win for one leak; null when there's nothing to save. */
export function easyWin(def: LeakDef, p: ParsedLeak, yearlyMinor: bigint): EasyWin | null {
  if (yearlyMinor <= 0n) return null;
  const times = def.kind === "count" ? p.times : 1;
  const cut = Math.max(1, Math.floor(times / 2));
  let saved: bigint;
  if (def.keep === 1) saved = yearlyMinor;
  else if (def.kind === "count" && times >= 2) saved = p.amountMinor * BigInt(cut) * perYear(p.freq);
  else saved = roundDiv(yearlyMinor, 2n);
  const action = def.win({ times, freq: p.freq, cut, name: p.name });
  return { key: def.key, emoji: def.emoji, label: def.key === "other" ? p.name : def.label, action, savedYearlyMinor: saved };
}

/** Reference prices (major units) for "what it could become". */
export const REFERENCES: Record<ToolCurrency, { fund: number; groceries: number; weekend: number }> = {
  USD: { fund: 1000, groceries: 100, weekend: 500 },
  EUR: { fund: 1000, groceries: 90, weekend: 450 },
  GBP: { fund: 1000, groceries: 80, weekend: 400 },
  SEK: { fund: 10000, groceries: 900, weekend: 4500 },
  INR: { fund: 40000, groceries: 3000, weekend: 15000 },
};

function toMinor(major: number, currency: string): bigint {
  return BigInt(major) * 10n ** BigInt(currencyExponent(currency));
}

function plural(n: number | bigint, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 || n === 1n ? one : many}`;
}

/** Everyday equivalents of a yearly saving (plain savings — no interest or returns). */
export function whatItBecomes(savedYearlyMinor: bigint, currency: ToolCurrency): Become[] {
  if (savedYearlyMinor <= 0n) return [];
  const ref = REFERENCES[currency];
  const money = (major: number) => moneyShort(toMinor(major, currency), currency);
  const out: Become[] = [];

  const fund = toMinor(ref.fund, currency);
  const monthly = roundDiv(savedYearlyMinor, 12n);
  if (monthly > 0n) {
    const months = (fund + monthly - 1n) / monthly;
    if (months <= 36n) {
      out.push({ emoji: "🛟", text: `A starter emergency fund (${money(ref.fund)}) in ${months <= 1n ? "a month" : plural(months, "month")}` });
    }
  }

  const weeks = savedYearlyMinor / toMinor(ref.groceries, currency);
  if (weeks >= 1n) out.push({ emoji: "🛒", text: `${plural(weeks, "week")} of groceries a year (at ${money(ref.groceries)} a week)` });

  const trips = savedYearlyMinor / toMinor(ref.weekend, currency);
  if (trips >= 1n) {
    out.push({ emoji: "🧳", text: trips === 1n ? `A weekend away every year (about ${money(ref.weekend)})` : `${trips} weekends away a year (about ${money(ref.weekend)} each)` });
  }

  out.push({ emoji: "🐷", text: `${wholeMoney(savedYearlyMinor * 5n, currency)} kept over 5 years — just the savings, no interest` });
  return out;
}

export interface LeakComputation {
  result: LeakResult | null;
  errors: Partial<Record<LeakKey, LeakErrors>>;
}

/** Validates every answer and, when they're all fine, builds the result. */
export function computeLeaks(state: LeakState): LeakComputation {
  const errors: Partial<Record<LeakKey, LeakErrors>> = {};
  const parsed: Array<{ def: LeakDef; p: ParsedLeak; yearly: bigint }> = [];
  for (const def of LEAKS) {
    const c = checkLeak(def, state.answers[def.key], state.currency);
    if (Object.keys(c.errors).length) errors[def.key] = c.errors;
    else if (c.parsed) parsed.push({ def, p: c.parsed, yearly: yearlyLeak(def, c.parsed) });
  }
  if (Object.keys(errors).length) return { result: null, errors };

  const leaking = parsed.filter((x) => x.yearly > 0n);
  const yearlyMinor = leaking.reduce((s, x) => s + x.yearly, 0n);
  const lines: LeakLine[] = leaking
    .map(({ def, p, yearly }) => ({
      key: def.key,
      emoji: def.emoji,
      label: def.key === "other" ? p.name : def.label,
      yearlyMinor: yearly,
      monthlyMinor: roundDiv(yearly, 12n),
      share: yearlyMinor > 0n ? (Number(yearly) / Number(yearlyMinor)) * 100 : 0,
    }))
    // Stable sort: equal costs keep the quiz order.
    .sort((a, b) => (a.yearlyMinor === b.yearlyMinor ? 0 : a.yearlyMinor > b.yearlyMinor ? -1 : 1));

  const wins = leaking
    .map(({ def, p, yearly }) => easyWin(def, p, yearly))
    .filter((w): w is EasyWin => w !== null)
    .sort((a, b) => (a.savedYearlyMinor === b.savedYearlyMinor ? 0 : a.savedYearlyMinor > b.savedYearlyMinor ? -1 : 1))
    .slice(0, MAX_WINS);
  const winsYearlyMinor = wins.reduce((s, w) => s + w.savedYearlyMinor, 0n);

  return {
    errors,
    result: {
      lines,
      yearlyMinor,
      monthlyMinor: roundDiv(yearlyMinor, 12n),
      dailyMinor: roundDiv(yearlyMinor, 365n),
      fiveYearMinor: yearlyMinor * 5n,
      wins,
      winsYearlyMinor,
      become: whatItBecomes(winsYearlyMinor, state.currency),
    },
  };
}

/* ── Share links ─────────────────────────────────────────────────────── */

// c=USD&k=4.5x4w&l=10x2w&d=25x2m&s=30m&i=2000_22.9&o=15w_Vending+machine
// count: amount x times freq · amount: amount freq · interest: balance_apr · other: amount freq _ name.
// Skipped items are left out.

const COUNT = /^(\d{1,10}(?:\.\d{1,2})?)x(\d{1,2})([dwmy])$/;
const AMOUNT_FREQ = /^(\d{1,10}(?:\.\d{1,2})?)([dwmy])$/;
const INTEREST = /^(\d{1,10}(?:\.\d{1,2})?)_(\d{1,3}(?:\.\d{1,2})?)$/;

/** Query string for the answers; null while anything that's switched on is invalid. Needs at least one leak. */
export function encodeLeakParams(state: LeakState): string | null {
  const q = new URLSearchParams();
  q.set("c", state.currency);
  for (const def of LEAKS) {
    const a = state.answers[def.key];
    const c = checkLeak(def, a, state.currency);
    if (Object.keys(c.errors).length) return null;
    if (!c.parsed || yearlyLeak(def, c.parsed) <= 0n) continue;
    const amount = normAmount(a.amount, false);
    if (amount === null) return null;
    const p = c.parsed;
    let v: string;
    if (def.kind === "interest") v = `${amount}_${trimRate(p.aprBp)}`;
    else if (def.kind === "count") v = `${amount}x${p.times}${p.freq}`;
    else v = `${amount}${p.freq}`;
    if (def.key === "other") v += `_${p.name}`;
    q.set(def.param, v);
  }
  return [...q.keys()].length > 1 ? q.toString() : null;
}

function trimRate(bp: number): string {
  return String(bp / 100);
}

/** Inverse of encodeLeakParams; null when there are no leaks or anything is malformed. */
export function decodeLeakParams(q: QueryInput): LeakState | null {
  const currency = readCurrency(q);
  if (!currency) return null;
  const answers = {} as LeakAnswers;
  let count = 0;
  for (const def of LEAKS) {
    const raw = all(q, def.param);
    if (raw.length > 1) return null;
    const blank = emptyAnswer(def.key === "late" ? "y" : "m");
    if (raw.length === 0) {
      answers[def.key] = blank;
      continue;
    }
    let text = one(q, def.param)!;
    let name = "";
    if (def.key === "other") {
      const i = text.indexOf("_");
      if (i < 0) return null;
      name = cleanName(text.slice(i + 1));
      text = text.slice(0, i);
      if (!name || name.length > MAX_NAME) return null;
    }
    let a: LeakAnswer;
    if (def.kind === "interest") {
      const m = INTEREST.exec(text);
      if (!m) return null;
      a = { ...blank, on: true, amount: m[1]!, apr: m[2]!, freq: "y" };
    } else if (def.kind === "count") {
      const m = COUNT.exec(text);
      if (!m) return null;
      a = { ...blank, on: true, amount: m[1]!, times: String(Number(m[2])), freq: m[3] as Freq };
    } else {
      const m = AMOUNT_FREQ.exec(text);
      if (!m) return null;
      a = { ...blank, on: true, amount: m[1]!, freq: m[2] as Freq, name };
    }
    const c = checkLeak(def, a, currency);
    if (!c.parsed || yearlyLeak(def, c.parsed) <= 0n) return null;
    answers[def.key] = a;
    count++;
  }
  // Unknown extra keys are ignored (e.g. utm tags); a link needs at least one leak.
  return count > 0 ? { currency, answers } : null;
}

/* ── Headlines ───────────────────────────────────────────────────────── */

/** Money rounded to the nearest whole unit: "$3,240". */
export function wholeMoney(minor: bigint, currency: string): string {
  const scale = 10n ** BigInt(currencyExponent(currency));
  return moneyShort(roundDiv(minor, scale) * scale, currency);
}

/** "I found $3,240/year of money leaks 😳" (the caller adds "Check yours…" and the link). */
export function leakShareText(result: LeakResult | null, currency: string): string {
  if (!result || result.yearlyMinor <= 0n) return "I checked my money leaks and found none 🎉";
  return `I found ${wholeMoney(result.yearlyMinor, currency)}/year of money leaks 😳`;
}

export const LEAK_SHARE_SUFFIX = "Check yours in 60 seconds 👉";
