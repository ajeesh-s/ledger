// Shareable calculator links: encode the inputs in a short query string, decode them back
// (ignoring anything malformed), and build the one-line headline used for share messages and
// link-preview cards. Pure — used by the calculators, page metadata and the OG image routes.

import { currencyExponent } from "@ledger/core";
import { MAX_DEBTS, type DebtRow, type PayoffComparison } from "./debt-payoff";
import type { SafeToSpendToolResult } from "./safe-to-spend";
import { monthLabel, TOOL_CURRENCIES, type ToolCurrency } from "./money";

/** Query params as Next passes them to pages, or a URLSearchParams. */
export type QueryInput = URLSearchParams | Record<string, string | string[] | undefined>;

const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;
const RATE = /^\d{1,3}(\.\d{1,2})?$/;
const MAX_NAME = 60;

export function all(q: QueryInput, key: string): string[] {
  if (q instanceof URLSearchParams) return q.getAll(key);
  const v = q[key];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
}

export function one(q: QueryInput, key: string): string | undefined {
  const v = all(q, key);
  return v.length === 1 ? v[0] : undefined;
}

/** "1 200,5" → "1200.5"; "" stays "". Returns null when it isn't a plain non-negative amount. */
export function normAmount(raw: string, allowEmpty = true): string | null {
  const text = raw.trim().replace(/\s/g, "").replace(/^(\d+),(\d+)$/, "$1.$2");
  if (text === "") return allowEmpty ? "" : null;
  return AMOUNT.test(text) ? text : null;
}

function normRate(raw: string): string | null {
  const text = raw.trim().replace(",", ".");
  if (text === "") return "";
  return RATE.test(text) && Number(text) <= 100 ? text : null;
}

export function readCurrency(q: QueryInput): ToolCurrency | null {
  const c = one(q, "c");
  if (c === undefined) return all(q, "c").length ? null : "USD";
  const up = c.toUpperCase();
  return (TOOL_CURRENCIES as readonly string[]).includes(up) ? (up as ToolCurrency) : null;
}

/* ── Debt payoff ─────────────────────────────────────────────────────── */

export interface DebtShareState {
  rows: DebtRow[];
  extra: string;
  currency: ToolCurrency;
}

/**
 * `c=USD&x=150&d=4800_27.9_140_Credit card&d=…` — one `d` per debt: balance_apr_minimum_name.
 * Returns null while the form holds something that can't be shared (the URL then keeps its last good value).
 */
export function encodeDebtParams(state: DebtShareState): string | null {
  if (state.rows.length < 1 || state.rows.length > MAX_DEBTS) return null;
  const q = new URLSearchParams();
  q.set("c", state.currency);
  const extra = normAmount(state.extra);
  if (extra === null) return null;
  if (extra !== "" && Number(extra) > 0) q.set("x", extra);
  for (const r of state.rows) {
    const balance = normAmount(r.balance, false);
    const apr = normRate(r.apr);
    const min = normAmount(r.minPayment, false);
    const name = r.name.trim().replace(/\s+/g, " ").slice(0, MAX_NAME);
    if (balance === null || apr === null || min === null || !name) return null;
    q.append("d", `${balance}_${apr}_${min}_${name}`);
  }
  return q.toString();
}

/** Inverse of encodeDebtParams; null when the link has no debts or anything in it is malformed. */
export function decodeDebtParams(q: QueryInput): DebtShareState | null {
  const ds = all(q, "d");
  if (ds.length < 1 || ds.length > MAX_DEBTS) return null;
  const currency = readCurrency(q);
  if (!currency) return null;
  const xs = all(q, "x");
  if (xs.length > 1) return null;
  const extra = xs.length ? normAmount(xs[0]!) : "";
  if (extra === null) return null;

  const rows: DebtRow[] = [];
  for (const [i, d] of ds.entries()) {
    const parts = d.split("_");
    if (parts.length < 4) return null;
    const [b, a, m] = parts as [string, string, string];
    const name = parts.slice(3).join("_").trim().replace(/\s+/g, " ");
    const balance = normAmount(b, false);
    const apr = normRate(a);
    const min = normAmount(m, false);
    if (balance === null || apr === null || min === null || !name || name.length > MAX_NAME) return null;
    rows.push({ id: `d${i + 1}`, name, balance, apr, minPayment: min });
  }
  return { rows, extra, currency };
}

/* ── Safe to spend ───────────────────────────────────────────────────── */

export type SafeKey = "takeHome" | "bills" | "debts" | "savings" | "spent";

export interface SafeShareState {
  values: Record<SafeKey, string>;
  payday: string;
  currency: ToolCurrency;
}

const SAFE_PARAM: Record<SafeKey, string> = { takeHome: "t", bills: "b", debts: "d", savings: "s", spent: "x" };
const SAFE_KEYS = Object.keys(SAFE_PARAM) as SafeKey[];

function normPayday(raw: string): string | null {
  const text = raw.trim();
  return /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31 ? String(Number(text)) : null;
}

/** `c=USD&t=3200&b=1450&d=310&s=300&x=420&p=25`; zero/empty amounts are left out. */
export function encodeSafeParams(state: SafeShareState): string | null {
  const q = new URLSearchParams();
  q.set("c", state.currency);
  for (const k of SAFE_KEYS) {
    const v = normAmount(state.values[k], k !== "takeHome");
    if (v === null) return null;
    if (v !== "" && Number(v) > 0) q.set(SAFE_PARAM[k], v);
  }
  if (!q.has("t")) return null;
  const payday = normPayday(state.payday);
  if (payday === null) return null;
  q.set("p", payday);
  return q.toString();
}

/** Inverse of encodeSafeParams; take-home pay and payday are required, the rest default to 0. */
export function decodeSafeParams(q: QueryInput): SafeShareState | null {
  const currency = readCurrency(q);
  if (!currency) return null;
  const values = {} as Record<SafeKey, string>;
  for (const k of SAFE_KEYS) {
    const raw = all(q, SAFE_PARAM[k]);
    if (raw.length > 1) return null;
    const v = raw.length ? normAmount(raw[0]!, k !== "takeHome") : k === "takeHome" ? null : "0";
    if (v === null) return null;
    values[k] = v === "" ? "0" : v;
  }
  if (!(Number(values.takeHome) > 0)) return null;
  const p = one(q, "p");
  const payday = p === undefined ? null : normPayday(p);
  if (payday === null) return null;
  return { values, payday, currency };
}

/* ── Headlines ───────────────────────────────────────────────────────── */

/** Short money for headlines: "$1,240", "$28.50", "₹4,500". `whole` rounds down to whole units. */
export function moneyShort(minor: bigint, currency: string, { whole: roundDown = false } = {}): string {
  const exp = currencyExponent(currency);
  const scale = 10n ** BigInt(exp);
  const value = roundDown ? (minor / scale) * scale : minor;
  const whole = value % scale === 0n;
  const major = Number(value) / Number(scale);
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: whole ? 0 : exp,
      maximumFractionDigits: whole ? 0 : exp,
    }).format(major);
  } catch {
    return `${major} ${currency}`;
  }
}

export interface DebtHeadline {
  strategy: "avalanche" | "snowball";
  months: number;
  /** "Mar 2028", or null when today's date isn't known yet. */
  date: string | null;
  /** Interest saved by the better strategy (minor units); 0 when there's no difference. */
  savedMinor: bigint;
}

/** The best plan's outcome, or null when neither strategy ever clears the debts. */
export function debtHeadline(plan: PayoffComparison, now: Date | null): DebtHeadline | null {
  const strategy = plan.better ?? "avalanche";
  const best = plan[strategy];
  if (!best.paidOff) return null;
  return { strategy, months: best.months, date: now ? monthLabel(best.months, now) : null, savedMinor: plan.interestSavedMinor };
}

/** "I'll be debt-free by Mar 2028 💪 and save $1,240 in interest." */
export function debtShareText(h: DebtHeadline | null, currency: string): string {
  if (!h) return "I just compared the snowball and avalanche ways to pay off my debts.";
  const when = h.date ? `by ${h.date}` : `in ${h.months} month${h.months === 1 ? "" : "s"}`;
  const saved = h.savedMinor >= 100n ? ` and save ${moneyShort(h.savedMinor, currency, { whole: true })} in interest` : "";
  return `I'll be debt-free ${when} 💪${saved}.`;
}

/** "I can safely spend $28/day until payday 🗓️" */
export function safeShareText(result: SafeToSpendToolResult | null, currency: string): string {
  if (!result || result.perDayMinor <= 0n) return "I just worked out how much is safe to spend until payday 🗓️";
  return `I can safely spend ${moneyShort(result.perDayMinor, currency)}/day until payday 🗓️`;
}
