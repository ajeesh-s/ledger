"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { format, fromMinorUnits } from "@ledger/core";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Flame,
  PieChart,
  Receipt,
  Repeat,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
  ChevronRight,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useCurrency } from "@/lib/currency-context";
import { useLedgerRefresh } from "@/lib/use-ledger-refresh";
import { cn } from "@/lib/utils";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { checkDateRange, focusFirstError } from "@/lib/validation";
import { AnimatedValue, EmptyState, PageHeader, SegmentedControl, Skeleton, StatCard } from "@/components/ui/kit";
import { motion } from "framer-motion";
import { MoneyLeaksCard } from "../insights/_components/money-leaks";

type TimeframeOption = "today" | "this_week" | "this_month" | "payday_cycle" | "custom";

const TIMEFRAMES: { value: TimeframeOption; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "this_week", label: "Week" },
  { value: "this_month", label: "Month" },
  { value: "payday_cycle", label: "Pay cycle" },
  { value: "custom", label: "Custom" },
];

const TIMEFRAME_LABEL: Record<TimeframeOption, string> = {
  today: "today",
  this_week: "this week",
  this_month: "this month",
  payday_cycle: "this pay cycle",
  custom: "the selected range",
};

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any | null>(null);
  const [recent, setRecent] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [timeframe, setTimeframe] = useState<TimeframeOption>("payday_cycle");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [rangeErrors, setRangeErrors] = useState<{ start?: string | undefined; end?: string | undefined }>({});

  // The last custom range that passed validation. Read through a ref so "Apply range" and
  // background refreshes use it (the memoised loader only changes with the timeframe).
  const customRangeRef = useRef({ start: "", end: "" });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      let queryParams = `?timeframe=${timeframe}`;
      const range = customRangeRef.current;
      if (timeframe === "custom" && range.start && range.end) {
        queryParams += `&startDate=${range.start}&endDate=${range.end}`;
      }
      const [dash, tx, cats] = await Promise.all([
        fetchApi<{ data: any }>(`/v1/dashboard${queryParams}`),
        fetchApi<{ data: any[] }>(`/v1/transactions?limit=6`).catch(() => ({ data: [] })),
        fetchApi<{ data: any[] }>(`/v1/categories`).catch(() => ({ data: [] })),
      ]);
      setData(dash.data);
      setRecent(tx.data ?? []);
      setCategories(cats.data ?? []);
    } catch (err) {
      console.error("Failed to load dashboard:", err);
    } finally {
      setLoading(false);
    }
  }, [timeframe]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useLedgerRefresh(loadDashboard);

  // Custom starts as "1st of this month → today" so the numbers shown always match the label.
  const changeTimeframe = (next: TimeframeOption) => {
    if (next === "custom" && (!customStartDate || !customEndDate)) {
      const now = new Date();
      const iso = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const start = iso(new Date(now.getFullYear(), now.getMonth(), 1));
      const end = iso(now);
      setCustomStartDate(start);
      setCustomEndDate(end);
      customRangeRef.current = { start, end };
      setRangeErrors({});
    }
    setTimeframe(next);
  };

  const applyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    const check = checkDateRange(customStartDate, customEndDate);
    setRangeErrors(check.errors);
    if (!check.ok) {
      focusFirstError(check.errors, (k) => (k === "start" ? "dash-start" : "dash-end"));
      return;
    }
    customRangeRef.current = { start: customStartDate, end: customEndDate };
    void loadDashboard();
  };

  const currency = data?.currency || userCurrency || "GBP";
  const money = useCallback(
    (minor: string | number | bigint | null | undefined) => format(fromMinorUnits(BigInt(minor ?? 0), currency)),
    [currency]
  );

  const sts = data?.safeToSpend;
  const incomeMinor = Number(sts?.incomeMinor ?? 0);
  const debtMinor = Number(sts?.debtReservedMinor ?? 0);
  const budgetedMinor = Number(sts?.categoryBudgetedMinor ?? 0);
  const safeMinor = Number(sts?.safeToSpendMinor ?? 0);
  const pct = (v: number) => (incomeMinor > 0 ? Math.max(0, Math.min(100, (v / incomeMinor) * 100)) : 0);

  const slices = useMemo(() => {
    const list: any[] = [...(data?.categorySpending ?? [])]
      .map((c) => ({ ...c, value: Number(c.spentMinor) }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = list.reduce((s, c) => s + c.value, 0);
    if (total === 0) return { items: [], total: 0 };
    const top = list.slice(0, 6);
    const rest = list.slice(6);
    if (rest.length) {
      top.push({
        name: `Other (${rest.length})`,
        other: true,
        value: rest.reduce((s, c) => s + c.value, 0),
        colour: "var(--chart-8)",
      });
    }
    return {
      total,
      items: top.map((c, i) => ({
        ...c,
        colour: c.colour || `var(--chart-${(i % 8) + 1})`,
        share: c.value / total,
      })),
    };
  }, [data]);

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  // Spending slices only carry name + colour; match them back to categories for the icon.
  const categoryByName = useMemo(() => {
    const m = new Map<string, (typeof categories)[number]>();
    for (const c of categories) if (c.kind !== "income" && !m.has(c.name)) m.set(c.name, c);
    return m;
  }, [categories]);
  const netMinor = Number(data?.netCashflowMinor ?? 0);
  const periodLabel = TIMEFRAME_LABEL[timeframe];

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title={greeting()}
        description={`Here's where your money stands ${periodLabel}.`}
        actions={
          <>
            <SegmentedControl value={timeframe} onChange={changeTimeframe} options={TIMEFRAMES} layoutId="dash-tf" />
            <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={() => void loadDashboard()} aria-label="Refresh">
              <RefreshCw className={cn(loading && "animate-spin")} />
            </Button>
          </>
        }
      />

      {timeframe === "custom" && (
        <Card className="p-4 sm:p-4">
          <form
            noValidate
            onSubmit={applyCustomRange}
            className="flex flex-col gap-3 sm:flex-row sm:items-start"
          >
            <Field label="From" htmlFor="dash-start" error={rangeErrors.start} className="flex-1">
              <Input
                id="dash-start"
                type="date"
                value={customStartDate}
                aria-invalid={!!rangeErrors.start}
                onChange={(e) => {
                  setCustomStartDate(e.target.value);
                  // A new start can fix (or cause) the "end before start" message, so clear both.
                  setRangeErrors({});
                }}
              />
            </Field>
            <Field label="To" htmlFor="dash-end" error={rangeErrors.end} className="flex-1">
              <Input
                id="dash-end"
                type="date"
                value={customEndDate}
                aria-invalid={!!rangeErrors.end}
                onChange={(e) => {
                  setCustomEndDate(e.target.value);
                  setRangeErrors((prev) => ({ ...prev, end: undefined }));
                }}
              />
            </Field>
            <Button type="submit" className="sm:mt-[25px]" disabled={!!rangeErrors.start || !!rangeErrors.end}>
              Apply range
            </Button>
          </form>
        </Card>
      )}

      {/* ── Safe to spend hero ─────────────────────────────────────── */}
      <section data-tour="safe-to-spend" className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-white/75">
              <ShieldCheck className="size-4" />
              Safe to spend this cycle
            </div>
            {loading && !data ? (
              <div className="mt-3 h-12 w-56 animate-pulse rounded-xl bg-white/15" />
            ) : (
              <p className="num mt-2 text-[44px] font-semibold leading-none tracking-tight sm:text-6xl">
                <AnimatedValue value={money(sts?.safeToSpendMinor)} duration={1100} />
              </p>
            )}
            <p className="mt-3 max-w-md text-sm text-white/70">
              What&apos;s left of your monthly income after debt minimums and budgeted envelopes.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur-sm sm:p-5">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-white/10">
              {[
                { cls: "bg-[#ff9a9f]", w: pct(debtMinor) },
                { cls: "bg-[#e3c67f]", w: pct(budgetedMinor) },
                { cls: "bg-white", w: pct(Math.max(0, safeMinor)) },
              ].map((seg, i) => (
                <motion.span
                  key={i}
                  className={seg.cls}
                  initial={{ width: 0 }}
                  animate={{ width: `${seg.w}%` }}
                  transition={{ duration: 0.9, delay: 0.25 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                />
              ))}
            </div>
            <dl className="space-y-2.5 text-sm">
              <HeroRow label="Monthly income" value={money(sts?.incomeMinor)} />
              <HeroRow dot="bg-[#ff9a9f]" label="Debt minimums" value={`− ${money(sts?.debtReservedMinor)}`} />
              <HeroRow dot="bg-[#e3c67f]" label="Budgeted envelopes" value={`− ${money(sts?.categoryBudgetedMinor)}`} />
              <div className="border-t border-white/15 pt-2.5">
                <HeroRow dot="bg-white" label="Safe to spend" value={money(sts?.safeToSpendMinor)} strong />
              </div>
            </dl>
            {incomeMinor === 0 && !loading && (
              <Link href="/settings" className="inline-flex items-center gap-1 text-xs font-medium text-white underline-offset-4 hover:underline">
                Set your monthly income in Settings <ChevronRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── Key stats ──────────────────────────────────────────────── */}
      <div data-tour="stats" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Spent today"
          icon={Receipt}
          tone="negative"
          loading={loading && !data}
          value={money(data?.todaySpentMinor)}
          hint={`${data?.todayTxCount ?? 0} transaction${data?.todayTxCount === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Income"
          icon={TrendingUp}
          tone="positive"
          loading={loading && !data}
          value={money(data?.periodIncomeMinor)}
          hint={Number(data?.periodIncomeMinor ?? 0) > 0 ? `Saved ${Math.max(0, data?.netCashflowPercentage ?? 0)}% of it` : `None ${periodLabel}`}
        />
        <StatCard
          label="Spending"
          icon={Flame}
          tone="warning"
          loading={loading && !data}
          value={money(data?.periodExpenseMinor)}
          hint={`≈ ${money(data?.dailyBurnRateMinor)} per day`}
        />
        <StatCard
          label="Net cashflow"
          icon={Wallet}
          tone={netMinor < 0 ? "negative" : "positive"}
          colorValue
          loading={loading && !data}
          value={`${netMinor > 0 ? "+" : ""}${money(data?.netCashflowMinor)}`}
          hint={`Over ${data?.windowDays ?? 30} day${data?.windowDays === 1 ? "" : "s"}`}
        />
      </div>

      {/* ── Money leaks (always this pay cycle) ─────────────────────── */}
      <MoneyLeaksCard data={data?.moneyLeaks} loading={loading} />

      <div data-tour="spending" className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        {/* ── Spending by category ────────────────────────────────── */}
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Where your money went</CardTitle>
              <CardDescription>Spending by category {periodLabel}</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/insights">Insights</Link>
            </Button>
          </CardHeader>

          {loading && !data ? (
            <div className="flex items-center gap-8">
              <Skeleton className="size-40 rounded-full" />
              <div className="flex-1 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-5" />
                ))}
              </div>
            </div>
          ) : slices.items.length === 0 ? (
            <EmptyState
              icon={PieChart}
              title="No spending yet"
              description={`Nothing has been spent ${periodLabel}. Log an expense to see the breakdown.`}
            />
          ) : (
            <div className="grid items-center gap-6 sm:grid-cols-[180px_1fr] sm:gap-8">
              <Donut items={slices.items} centerLabel="Spent" centerValue={money(slices.total)} />
              <ul className="stagger space-y-3">
                {slices.items.map((s: any) => (
                  <li key={s.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <CategoryAvatar
                          iconKey={s.other ? "IconShapes" : categoryByName.get(s.name)?.iconKey}
                          colour={s.colour}
                          size={28}
                          variant="soft"
                        />
                        <span className="truncate text-fg">{s.name}</span>
                      </span>
                      <span className="flex shrink-0 items-baseline gap-2">
                        <span className="num font-medium text-fg">{money(s.value)}</span>
                        <span className="num w-9 text-right text-xs text-fg-3">{Math.round(s.share * 100)}%</span>
                      </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-surface-2">
                      <motion.div
                        className="h-full rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${s.share * 100}%` }}
                        transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        style={{ backgroundColor: s.colour }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        {/* ── Recent activity ─────────────────────────────────────── */}
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Your latest transactions</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/transactions">View all</Link>
            </Button>
          </CardHeader>

          {loading && recent.length === 0 ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-xl" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No transactions yet"
              description="Press N or tap + to log your first one."
            />
          ) : (
            <ul className="stagger -mx-2 divide-y divide-line">
              {recent.map((tx) => {
                const cat = categoryById.get(tx.categoryId);
                const amt = Number(tx.amountMinor);
                const isIncome = amt > 0;
                return (
                  <li key={tx.id} className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-2/60">
                    {cat ? (
                      <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={36} />
                    ) : (
                      <span
                        className={cn(
                          "grid size-9 place-items-center rounded-[10px]",
                          isIncome ? "bg-positive-subtle text-positive" : "bg-surface-2 text-fg-2"
                        )}
                      >
                        {isIncome ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-fg">{tx.note || cat?.name || "Transaction"}</p>
                      <p className="truncate text-xs text-fg-3">
                        {cat?.name ?? (isIncome ? "Income" : "Uncategorised")} ·{" "}
                        {new Date(`${tx.occurredOn}T00:00:00`).toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </div>
                    <span className={cn("num text-sm font-medium", isIncome ? "text-positive" : "text-fg")}>
                      {isIncome ? "+" : "−"}
                      {format(fromMinorUnits(BigInt(Math.abs(amt)), tx.currency || currency))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* ── Recurring commitments ───────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recurring bills</CardTitle>
            <CardDescription>
              {data?.subscriptions?.length ?? 0} active ·{" "}
              <span className="num font-medium text-fg">{money(data?.recurringMonthlyMinor)}</span> per month
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/subscriptions">Manage</Link>
          </Button>
        </CardHeader>
        {(data?.subscriptions ?? []).length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="No recurring bills"
            description="Track subscriptions and regular bills so they're accounted for before payday."
            className="py-8"
          />
        ) : (
          <div className="stagger grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.subscriptions ?? []).slice(0, 6).map((sub: any) => {
              const subCat = sub.categoryId ? categoryById.get(sub.categoryId) : null;
              return (
              <div key={sub.id} className="lift flex items-center gap-3 rounded-xl border border-transparent bg-surface-2/60 p-3">
                {subCat ? (
                  <CategoryAvatar iconKey={subCat.iconKey} colour={subCat.colour} size={36} />
                ) : (
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-fg-2 shadow-card">
                    <CalendarDays className="size-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{sub.name}</p>
                  <p className="text-xs capitalize text-fg-3">
                    {sub.frequency}
                    {sub.frequency === "monthly" && sub.billingDay ? ` · day ${sub.billingDay}` : ""}
                  </p>
                </div>
                <Badge variant="secondary" className="num">
                  {money(sub.amountMinor)}
                </Badge>
              </div>
              );
            })}
          </div>
        )}
      </Card>

      {netMinor < 0 && !loading && (
        <div className="flex items-start gap-3 rounded-2xl border border-negative/20 bg-negative-subtle p-4 text-sm">
          <TrendingDown className="mt-0.5 size-4 shrink-0 text-negative" />
          <p className="text-fg">
            You&apos;ve spent more than you earned {periodLabel}.{" "}
            <Link href="/budget" className="font-medium text-accent underline-offset-4 hover:underline">
              Review your budget
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}

function HeroRow({ label, value, dot, strong }: { label: string; value: string; dot?: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex items-center gap-2 text-white/70">
        <span className={cn("size-2 rounded-full", dot ?? "bg-transparent")} />
        {label}
      </dt>
      <dd className={cn("num", strong ? "font-semibold text-white" : "text-white/90")}>{value}</dd>
    </div>
  );
}

function Donut({
  items,
  centerLabel,
  centerValue,
}: {
  items: { name: string; colour: string; share: number }[];
  centerLabel: string;
  centerValue: string;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const gap = items.length > 1 ? 1.5 : 0;
  const offsets = items.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1]! + items[i - 1]!.share * c], []);
  return (
    <div className="relative mx-auto size-44">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
        {items.map((s, i) => {
          const len = Math.max(0, s.share * c - gap);
          return (
            <motion.circle
              key={s.name}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={s.colour}
              strokeWidth="10"
              strokeDashoffset={-offsets[i]!}
              strokeLinecap="butt"
              initial={{ strokeDasharray: `0 ${c}` }}
              animate={{ strokeDasharray: `${len} ${c - len}` }}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <title>{`${s.name}: ${Math.round(s.share * 100)}%`}</title>
            </motion.circle>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-fg-3">{centerLabel}</span>
        <span className="num text-base font-semibold text-fg">{centerValue}</span>
      </div>
    </div>
  );
}
