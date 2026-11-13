"use client";

// "Money leaks" UI shared by the dashboard card and the Insights page.
// The API returns `moneyLeaks` ({ insights: [{ ruleKey, payload }], totalMinor, yearlyMinor, cycle… }) on
// both GET /v1/dashboard and GET /v1/insights; amounts are minor-unit strings.

import Link from "next/link";
import type { Route } from "next";
import { motion } from "framer-motion";
import { ChevronRight, Droplets, ShieldCheck } from "lucide-react";
import { formatLeakAmount, type LeakPayload } from "@ledger/core";
import { cn } from "@/lib/utils";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/kit";

export type MoneyLeaksData = {
  currency: string;
  cycle: { start: string; end: string; elapsedDays: number; lengthDays: number };
  historyCycles: number;
  cycleExpenseCount: number;
  totalMinor: string;
  yearlyMinor: string;
  insights: { ruleKey: string; payload: LeakPayload }[];
};

const KIND_LABEL: Record<LeakPayload["kind"], string> = {
  creeping: "Creeping up",
  small_purchases: "Small buys",
  fees: "Fees & interest",
  subscriptions: "Subscriptions",
  summary: "Summary",
};

const FALLBACK_ICON: Record<LeakPayload["kind"], string> = {
  creeping: "IconTrendingUp",
  small_purchases: "IconCoffee",
  fees: "IconReceipt",
  subscriptions: "IconRepeat",
  summary: "IconDroplets",
};

const toBig = (v: string | number | null | undefined) => {
  try {
    return BigInt(v ?? 0);
  } catch {
    return 0n;
  }
};

export function useLeakMoney(currency: string) {
  return (minor: string | number | bigint | null | undefined) =>
    formatLeakAmount(typeof minor === "bigint" ? minor : toBig(minor as string), currency);
}

/** Leak insights without the summary, biggest first (subscriptions last — they're committed spend). */
export function leakList(data: MoneyLeaksData | null | undefined) {
  return (data?.insights ?? []).map((i) => i.payload).filter((p) => p && p.kind !== "summary");
}

export function leakSummary(data: MoneyLeaksData | null | undefined) {
  return (data?.insights ?? []).map((i) => i.payload).find((p) => p?.kind === "summary") ?? null;
}

/**
 * The few leaks worth a glance: one per category (delivery can be both "creeping" and "small buys"),
 * a mix of kinds first, subscriptions only to fill a gap.
 */
function pickTop(all: LeakPayload[], n: number) {
  const seen = new Set<string>();
  // "Up 143%" says more than "6 buys" when both are about the same category.
  const creepingFirst = [...all.filter((p) => p.kind === "creeping"), ...all.filter((p) => p.kind !== "creeping")];
  const unique = creepingFirst.filter((p) => {
    if (!p.categoryId || p.kind === "subscriptions") return true;
    if (seen.has(p.categoryId)) return false;
    seen.add(p.categoryId);
    return true;
  });
  const real = unique.filter((p) => p.kind !== "subscriptions");
  const kinds = new Set<string>();
  const firstOfKind = real.filter((p) => !kinds.has(p.kind) && kinds.add(p.kind));
  const rest = real.filter((p) => !firstOfKind.includes(p));
  const subs = unique.filter((p) => p.kind === "subscriptions");
  const order = new Map(all.map((p, i) => [p, i]));
  return [...firstOfKind, ...rest, ...subs].slice(0, n).sort((a, b) => order.get(a)! - order.get(b)!);
}

/** Short label + one-line tip for compact rows. */
function compact(p: LeakPayload, money: (m: string) => string) {
  switch (p.kind) {
    case "creeping":
      return {
        label: `${p.categoryName ?? "Spending"} up ${p.changePct ?? 0}%`,
        tip: `${money(p.amountMinor)} more than usual by now — an envelope can cap it.`,
        amount: `+${money(p.amountMinor)}`,
      };
    case "small_purchases":
      return {
        label: `${p.count ?? 0} × ${p.categoryName ?? "small buys"}`,
        tip: "Small buys add up — try a weekly limit.",
        amount: money(p.amountMinor),
      };
    case "fees":
      return {
        label: "Fees & interest",
        tip: p.items && p.items.length > 1 ? `In ${p.windowDays ?? 30} days · biggest: ${p.items[0]!.name}.` : `In ${p.windowDays ?? 30} days — money for nothing.`,
        amount: money(p.amountMinor),
      };
    case "subscriptions":
      return {
        label: `${p.count ?? 0} subscription${p.count === 1 ? "" : "s"}`,
        tip: "Cancel one you rarely use.",
        amount: `${money(p.amountMinor)}/mo`,
      };
    default:
      return { label: p.title, tip: p.description, amount: money(p.amountMinor) };
  }
}

// ─── Dashboard card ───────────────────────────────────────────────────────────

export function MoneyLeaksCard({ data, loading }: { data: MoneyLeaksData | null | undefined; loading: boolean }) {
  const money = useLeakMoney(data?.currency ?? "GBP");
  const summary = leakSummary(data);
  const all = leakList(data);
  const top = pickTop(all, 3);
  const isNew = !!data && data.cycleExpenseCount === 0 && data.historyCycles === 0;

  return (
    <Card className="min-w-0" aria-labelledby="leaks-card-title">
      <CardHeader className="pb-3">
        <div className="min-w-0">
          <CardTitle id="leaks-card-title" className="flex items-center gap-2">
            <Droplets className="size-4 text-accent" aria-hidden />
            Where your money leaks
          </CardTitle>
          <CardDescription>
            {summary ? (
              <>
                <span className="num font-medium text-fg">{money(summary.amountMinor)}</span> this pay cycle ·{" "}
                about <span className="num font-medium text-fg">{money(summary.yearlyMinor)}</span> a year
              </>
            ) : (
              "Habits, fees and creeping costs we spot in your spending"
            )}
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" asChild className="shrink-0">
          <Link href="/insights">{top.length > 0 ? "All leaks" : "Insights"}</Link>
        </Button>
      </CardHeader>

      {loading && !data ? (
        <div className="grid gap-2 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[76px] rounded-xl" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <EmptyState
          className="py-6"
          icon={isNew || !data ? Droplets : ShieldCheck}
          title={isNew || !data ? "No leaks to show yet" : "No leaks spotted this pay cycle"}
          description={
            isNew || !data
              ? "Log a few purchases and we'll show where your money slips away."
              : "Nothing is creeping up and no fees so far. We'll keep an eye out."
          }
          action={
            isNew ? (
              <Button variant="outline" size="sm" asChild>
                <Link href="/transactions">Log a purchase</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="stagger grid gap-2 sm:grid-cols-3">
          {top.map((p, i) => {
            const v = compact(p, money);
            return (
              <li key={`${p.kind}-${p.categoryId ?? i}`} className="min-w-0">
                <Link
                  href={"/insights" as Route}
                  className="lift flex h-full items-start gap-3 rounded-xl bg-surface-2/60 p-3 outline-none ring-accent/40 focus-visible:ring-2"
                >
                  <CategoryAvatar iconKey={p.iconKey ?? FALLBACK_ICON[p.kind]} colour={p.colour} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-fg">{v.label}</span>
                      <span className="num shrink-0 text-sm font-semibold text-fg">{v.amount}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-fg-2">
                      ≈ <span className="num">{money(p.yearlyMinor)}</span> a year
                    </span>
                    <span className="mt-1 block text-xs leading-snug text-fg-3">{v.tip}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

// ─── Insights page section ────────────────────────────────────────────────────

export function MoneyLeaksSection({ data, loading }: { data: MoneyLeaksData | null | undefined; loading: boolean }) {
  const money = useLeakMoney(data?.currency ?? "GBP");
  const summary = leakSummary(data);
  const leaks = leakList(data);
  const isNew = !!data && data.cycleExpenseCount === 0 && data.historyCycles === 0;
  const cycle = data?.cycle;
  const cycleText = cycle
    ? `Pay cycle ${shortDate(cycle.start)} – ${shortDate(cycle.end)} · day ${cycle.elapsedDays} of ${cycle.lengthDays}`
    : null;

  return (
    <section aria-labelledby="money-leaks-heading" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="money-leaks-heading" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg">
            <Droplets className="size-4 text-accent" aria-hidden />
            Money leaks
          </h2>
          <p className="mt-0.5 text-[13px] text-fg-2">Where money quietly slips away — and the easiest ways to plug it.</p>
        </div>
        {cycleText && <p className="text-xs text-fg-3">{cycleText}</p>}
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-card" />
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-44 rounded-card" />
            <Skeleton className="h-44 rounded-card" />
          </div>
        </div>
      ) : leaks.length === 0 ? (
        <Card className="p-0 sm:p-0">
          <EmptyState
            icon={isNew || !data ? Droplets : ShieldCheck}
            title={isNew || !data ? "No leaks to show yet" : "No leaks spotted"}
            description={
              isNew || !data
                ? "Log a few purchases and we'll show where your money slips away. Comparisons with earlier pay cycles start after a couple of months."
                : "Nothing is creeping up, no fees, and no pile of small buys this pay cycle. Nice."
            }
            action={
              isNew ? (
                <Button variant="outline" asChild>
                  <Link href="/transactions">Log a purchase</Link>
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          {summary && (
            <div className="flex flex-col gap-3 rounded-card border border-gold/30 bg-gold-subtle p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-fg">{summary.title}</p>
                <p className="mt-0.5 text-[13px] text-fg-2">{summary.description}</p>
              </div>
              <dl className="flex shrink-0 gap-6">
                <div>
                  <dt className="text-xs text-fg-2">This cycle</dt>
                  <dd className="num text-xl font-semibold text-fg">{money(summary.amountMinor)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-2">Per year</dt>
                  <dd className="num text-xl font-semibold text-gold-fg">≈ {money(summary.yearlyMinor)}</dd>
                </div>
              </dl>
            </div>
          )}
          <ul className="stagger grid gap-3 md:grid-cols-2">
            {leaks.map((p, i) => (
              <li key={`${p.kind}-${p.categoryId ?? i}`} className="min-w-0">
                <LeakCard p={p} money={money} />
              </li>
            ))}
          </ul>
          {data && data.historyCycles < 2 && (
            <p className="text-xs text-fg-3">
              Spotting categories that creep up needs two earlier pay cycles of history — keep logging and they&apos;ll appear here.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function LeakCard({ p, money }: { p: LeakPayload; money: (m: string | undefined) => string }) {
  return (
    <Card className="flex h-full flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <CategoryAvatar iconKey={p.iconKey ?? FALLBACK_ICON[p.kind]} colour={p.colour} size={40} />
        <div className="min-w-0 flex-1">
          <Badge variant={p.severity === "warning" ? "warning" : "info"}>{KIND_LABEL[p.kind]}</Badge>
          <h3 className="mt-1.5 text-sm font-semibold leading-snug text-fg">{p.title}</h3>
        </div>
      </div>
      <p className="text-[13px] leading-relaxed text-fg-2">{p.description}</p>

      <LeakVisual p={p} money={money} />

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-xs text-fg-2">
          About <span className="num font-semibold text-fg">{money(p.yearlyMinor)}</span> a year
        </p>
        <Link
          href={p.action.href as Route}
          className="inline-flex min-h-8 items-center gap-1 text-[13px] font-medium text-accent hover:underline"
        >
          {p.action.label}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </Card>
  );
}

function Bar({ value, max, colour, label }: { value: number; max: number; colour?: string | null | undefined; label: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={label}>
      <motion.div
        className="h-full rounded-full"
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        style={{ backgroundColor: colour ?? "var(--accent)" }}
      />
    </div>
  );
}

function LeakVisual({ p, money }: { p: LeakPayload; money: (m: string | undefined) => string }) {
  if (p.kind === "creeping" && p.currentMinor && p.usualMinor) {
    const cur = Number(p.currentMinor);
    const usual = Number(p.usualMinor);
    const max = Math.max(cur, usual);
    return (
      <dl className="space-y-2 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between gap-2">
            <dt className="text-fg-2">Usual by this point</dt>
            <dd className="num text-fg">{money(p.usualMinor)}</dd>
          </div>
          <Bar value={usual} max={max} colour="var(--fg-3)" label={`Usual: ${money(p.usualMinor)}`} />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-fg">This pay cycle</dt>
            <dd className="num font-semibold text-fg">{money(p.currentMinor)}</dd>
          </div>
          <Bar value={cur} max={max} colour={p.colour} label={`This pay cycle: ${money(p.currentMinor)}`} />
        </div>
      </dl>
    );
  }

  const items = p.items ?? [];
  if ((p.kind === "fees" || p.kind === "subscriptions" || (p.kind === "small_purchases" && items.length > 1)) && items.length > 0) {
    const shown = items.slice(0, 4);
    const value = (x: (typeof items)[number]) => Number(p.kind === "subscriptions" ? x.yearlyMinor ?? x.amountMinor : x.amountMinor);
    const max = Math.max(...shown.map(value), 1);
    return (
      <ul className="space-y-2 text-xs">
        {shown.map((x) => {
          const amount = p.kind === "subscriptions" ? `${money(x.yearlyMinor)}/yr` : money(x.amountMinor);
          return (
            <li key={x.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-fg">{x.name}</span>
                  {x.count !== undefined && p.kind !== "subscriptions" && <span className="shrink-0 text-fg-3">× {x.count}</span>}
                  {x.stale && <Badge variant="secondary">No charge in 60+ days</Badge>}
                </span>
                <span className="num shrink-0 text-fg">{amount}</span>
              </div>
              <Bar value={value(x)} max={max} colour={x.colour ?? p.colour} label={`${x.name}: ${amount}`} />
            </li>
          );
        })}
        {items.length > shown.length && <li className="text-fg-3">+ {items.length - shown.length} more</li>}
      </ul>
    );
  }

  if (p.kind === "small_purchases") {
    const count = p.count ?? 0;
    const avg = count > 0 ? (BigInt(p.amountMinor) / BigInt(count)).toString() : "0";
    return (
      <div className="flex items-center gap-3 text-xs">
        <div className={cn("flex flex-wrap gap-1", "max-w-[60%]")} aria-hidden>
          {Array.from({ length: Math.min(count, 30) }).map((_, i) => (
            <span key={i} className="size-2 rounded-full" style={{ backgroundColor: p.colour ?? "var(--accent)" }} />
          ))}
        </div>
        <p className="text-fg-2">
          <span className="num font-medium text-fg">{count}</span> buys · avg <span className="num font-medium text-fg">{money(avg)}</span>
        </p>
      </div>
    );
  }

  return null;
}

function shortDate(ymd: string) {
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? ymd : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
