// Server-side result summaries for shared calculator links: the og:title and the text on the
// per-result preview card. Same maths as the calculators; null means "show the generic card".

import { comparePayoff, validateDebtRows } from "./debt-payoff";
import { computeSafeToSpendTool } from "./safe-to-spend";
import { checkAmount } from "@/lib/validation";
import { computeLeaks, encodeLeakParams, wholeMoney, type LeakState } from "./money-leaks";
import {
  debtHeadline,
  encodeDebtParams,
  encodeSafeParams,
  moneyShort,
  type DebtShareState,
  type SafeShareState,
} from "./share-params";

export interface OgSummary {
  /** Canonical query string for the image URL. */
  query: string;
  /** og:title / twitter:title. */
  title: string;
  /** Alt text for the image. */
  alt: string;
  eyebrow: string;
  headline: string;
  sub: string;
  chips: string[];
}

const STRATEGY = { avalanche: "avalanche", snowball: "snowball" } as const;

export function debtOgSummary(state: DebtShareState | null, now: Date): OgSummary | null {
  if (!state) return null;
  const query = encodeDebtParams(state);
  const v = validateDebtRows(state.rows, state.extra, state.currency);
  if (!query || !v.debts || v.debts.length === 0) return null;
  const plan = comparePayoff(v.debts, v.extraMinor, state.currency);
  const h = debtHeadline(plan, now);
  if (!h) return null;
  const money = (m: bigint) => moneyShort(m, state.currency, { whole: true });
  const saved = h.savedMinor >= 100n ? `saves ${money(h.savedMinor)} with ${STRATEGY[h.strategy]}` : null;
  const months = `${h.months} month${h.months === 1 ? "" : "s"}`;
  const total = v.debts.reduce((s, d) => s + d.balanceMinor, 0n);
  return {
    query,
    title: `Debt-free by ${h.date}${saved ? ` — ${saved}` : ""}`,
    alt: `Debt-free in ${months}${saved ? `, ${saved}` : ""}`,
    eyebrow: "Debt payoff plan",
    headline: `Debt-free in ${months}`,
    sub: [`by ${h.date}`, saved].filter(Boolean).join(" · "),
    chips: [
      `${v.debts.length} debt${v.debts.length === 1 ? "" : "s"} · ${money(total)}`,
      `${money(plan.monthlyBudgetMinor)} a month`,
      "Snowball vs avalanche",
    ],
  };
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

export function safeOgSummary(state: SafeShareState | null, today: Date): OgSummary | null {
  if (!state) return null;
  const query = encodeSafeParams(state);
  if (!query) return null;
  const minor = (raw: string) => {
    const c = checkAmount(raw, state.currency, { optional: true, allowZero: true });
    return c.ok ? c.value.minor : null;
  };
  const [takeHome, bills, debts, savings, spent] = [
    minor(state.values.takeHome),
    minor(state.values.bills),
    minor(state.values.debts),
    minor(state.values.savings),
    minor(state.values.spent),
  ];
  if (takeHome === null || bills === null || debts === null || savings === null || spent === null) return null;
  const payday = Number(state.payday);
  const r = computeSafeToSpendTool({
    takeHomeMinor: takeHome,
    billsMinor: bills,
    debtMinimumsMinor: debts,
    savingsMinor: savings,
    spentMinor: spent,
    payday,
    today,
    currency: state.currency,
  });
  if (r.perDayMinor <= 0n) return null;
  const money = (m: bigint) => moneyShort(m, state.currency);
  const perDay = money(r.perDayMinor);
  const days = `${r.daysLeft} day${r.daysLeft === 1 ? "" : "s"}`;
  return {
    query,
    title: `I can safely spend ${perDay}/day until payday`,
    alt: `Safe to spend: ${perDay} a day for ${days} until payday`,
    eyebrow: "Safe to spend until payday",
    headline: `${perDay} a day`,
    sub: `${money(r.remainingMinor)} left for the next ${days}`,
    chips: [`Payday on the ${ordinal(payday)}`, `Bills, debts & savings covered`, "No bank login"],
  };
}

export function leakOgSummary(state: LeakState | null): OgSummary | null {
  if (!state) return null;
  const query = encodeLeakParams(state);
  const { result } = computeLeaks(state);
  if (!query || !result || result.yearlyMinor <= 0n) return null;
  const whole = (m: bigint) => wholeMoney(m, state.currency);
  const yearly = whole(result.yearlyMinor);
  const top = result.lines[0]!;
  const chips = [`Biggest: ${top.label}`];
  if (result.winsYearlyMinor > 0n) chips.push(`Easy wins keep ${whole(result.winsYearlyMinor)}/yr`);
  chips.push("60-second check");
  return {
    query,
    title: `I found ${yearly}/year of money leaks 😳`,
    alt: `Money leaks: about ${yearly} a year, ${whole(result.monthlyMinor)} a month`,
    eyebrow: "Money Leak Checker",
    headline: `${yearly} a year`,
    sub: `leaking away — about ${whole(result.monthlyMinor)} a month, ${moneyShort(result.dailyMinor, state.currency)} a day`,
    chips,
  };
}
