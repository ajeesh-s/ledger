"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits } from "@ledger/core";
import { useLedgerRefresh } from "@/lib/use-ledger-refresh";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, IconTile, PageHeader, SectionHeader, Skeleton, StatCard } from "@/components/ui/kit";
import {
  AlertTriangle,
  ChevronRight,
  Info,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useCurrency } from "@/lib/currency-context";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { MoneyLeaksSection, type MoneyLeaksData } from "./_components/money-leaks";

type Tone = "info" | "warning" | "negative" | "positive";

interface InsightView {
  key: string;
  tone: Tone;
  title: string;
  body: string;
  detail?: string | undefined;
  link?: { href: Route; label: string } | undefined;
}

const TONE: Record<Tone, { icon: LucideIcon; label: string; badge: "info" | "warning" | "destructive" | "positive" }> = {
  info: { icon: Info, label: "Tip", badge: "info" },
  warning: { icon: AlertTriangle, label: "Heads up", badge: "warning" },
  negative: { icon: AlertTriangle, label: "Needs attention", badge: "destructive" },
  positive: { icon: Sparkles, label: "Good news", badge: "positive" },
};

/** Turn a rule result from the API into plain-language copy. Falls back to the API text for unknown rules. */
function toView(item: any, i: number): InsightView {
  const p = item?.payload ?? item ?? {};
  const severity: string = p.severity ?? item?.type ?? "info";
  const tone: Tone = severity === "critical" ? "negative" : severity === "warning" ? "warning" : severity === "positive" ? "positive" : "info";
  const key = item?.ruleKey ?? `insight-${i}`;

  switch (item?.ruleKey) {
    case "overbudget_risk": {
      const cats: any[] = p.categories ?? [];
      const n = cats.length;
      return {
        key,
        tone,
        title: n === 1 ? "One budget has run over" : `${n} budgets have run over`,
        body: "You've spent more than you planned in these categories this pay cycle.",
        detail: cats.map((c) => c.name).filter(Boolean).join(", ") || undefined,
        link: { href: "/budget" as Route, label: "Review budget" },
      };
    }
    case "safe_to_spend_warning":
      return severity === "critical"
        ? {
            key,
            tone,
            title: "Your plans add up to more than you earn",
            body: "Debt minimums and budgets are higher than your monthly income. Trimming a budget will bring this back in line.",
            link: { href: "/budget" as Route, label: "Adjust budget" },
          }
        : {
            key,
            tone,
            title: "Not much left to spend",
            body: "Your safe-to-spend amount is under 10% of your monthly income.",
            link: { href: "/dashboard" as Route, label: "See breakdown" },
          };
    case "debt_avalanche_opportunity":
      return {
        key,
        tone,
        title: "Pay off your priciest debt first",
        body: `One of your debts charges ${p.highestApr ?? "high"}% interest. Putting any extra money there first saves you the most.`,
        link: { href: "/debts" as Route, label: "Open payoff plan" },
      };
    default:
      return {
        key,
        tone,
        title: p.title ?? "Insight",
        body: p.description ?? "",
      };
  }
}

export default function InsightsPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<any[]>([]);
  const [moneyLeaks, setMoneyLeaks] = useState<MoneyLeaksData | null>(null);
  const [trends, setTrends] = useState<any | null>(null);
  // Only for icons in the breakdown legend.
  const [categoryIcons, setCategoryIcons] = useState<Map<string, string | null>>(new Map());

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {

      const [res, trendsRes, catRes] = await Promise.all([
        fetchApi<{ data: any[]; moneyLeaks?: MoneyLeaksData | null }>("/v1/insights"),
        fetchApi<{ data: any }>("/v1/insights/trends").catch(() => ({ data: null })),
        fetchApi<{ data: { id: string; iconKey?: string | null }[] }>("/v1/categories").catch(() => ({ data: [] })),
      ]);
      setInsights(res.data ?? []);
      setMoneyLeaks(res.moneyLeaks ?? null);
      setTrends(trendsRes.data);
      setCategoryIcons(new Map((catRes.data ?? []).map((c) => [String(c.id), c.iconKey ?? null])));
    } catch (err) {
      console.error("Failed to load insights:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  useLedgerRefresh(loadInsights);

  const money = useCallback(
    (minor: string | number | bigint | null | undefined) => format(fromMinorUnits(BigInt(minor ?? 0), userCurrency)),
    [userCurrency]
  );

  const totalIncomeMinor = Number(trends?.summary?.totalIncomeMinor ?? 0);
  const totalExpenseMinor = Number(trends?.summary?.totalExpenseMinor ?? 0);
  const netCashflowMinor = Number(trends?.summary?.netCashflowMinor ?? 0);

  const breakdown = useMemo(() => {
    const list = [...(trends?.categoryBreakdown ?? [])]
      .map((c: any) => ({ ...c, value: Number(c.totalMinor) }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = list.reduce((s, c) => s + c.value, 0);
    const top = list.length <= 8 ? list : list.slice(0, 7);
    const rest = list.length <= 8 ? [] : list.slice(7);
    if (rest.length) {
      top.push({ categoryId: "other", name: `Other (${rest.length})`, value: rest.reduce((s, c) => s + c.value, 0) });
    }
    return {
      total,
      // Bars use the chart palette (distinct per rank); the avatar keeps the category's own colour.
      items: top.map((c, i) => ({ ...c, categoryColour: c.colour, colour: `var(--chart-${(i % 8) + 1})`, share: total > 0 ? c.value / total : 0 })),
    };
  }, [trends]);

  const views = useMemo(() => {
    const v = insights.map(toView);
    if (trends && totalIncomeMinor > 0 && netCashflowMinor > 0) {
      const pct = Math.round((netCashflowMinor / totalIncomeMinor) * 100);
      v.push({
        key: "derived-saving",
        tone: "positive",
        title: "You're keeping more than you spend",
        body: `So far you've held on to ${pct}% of the money that came in. Nice work.`,
      });
    } else if (trends && totalIncomeMinor > 0 && netCashflowMinor < 0) {
      v.push({
        key: "derived-overspend",
        tone: "warning",
        title: "Spending is ahead of income",
        body: `You've spent ${money(-netCashflowMinor)} more than came in across all your transactions.`,
        link: { href: "/transactions" as Route, label: "See transactions" },
      });
    }
    const order: Record<Tone, number> = { negative: 0, warning: 1, info: 2, positive: 3 };
    return v.sort((a, b) => order[a.tone] - order[b.tone]);
  }, [insights, trends, totalIncomeMinor, netCashflowMinor, money]);

  const showSkeleton = loading && !trends && insights.length === 0;

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Insights"
        description="What stands out in your money right now, in plain words."
        actions={
          <Button variant="outline" size="icon" onClick={() => void loadInsights()} aria-label="Refresh insights">
            <RefreshCw className={cn(loading && "animate-spin")} />
          </Button>
        }
      />

      {/* ── Money leaks ─────────────────────────────────────────────── */}
      <MoneyLeaksSection data={moneyLeaks} loading={loading} />

      {/* ── Insight cards ───────────────────────────────────────────── */}
      <section data-tour="insights" className="space-y-3">
        <SectionHeader title="For you" />
        {showSkeleton ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : views.length === 0 ? (
          <Card className="p-0 sm:p-0">
            {totalIncomeMinor === 0 && totalExpenseMinor === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Nothing to show yet"
                description="Log some income and spending, set a budget or add a debt, and tips about your money will appear here."
                action={
                  <Button variant="outline" asChild>
                    <Link href="/budget">Set up a budget</Link>
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="All clear"
                description="Nothing needs your attention. Your budgets, debts and spending look healthy."
              />
            )}
          </Card>
        ) : (
          <div className="stagger grid gap-3 md:grid-cols-2">
            {views.map((v) => {
              const t = TONE[v.tone];
              return (
                <Card key={v.key} className="flex gap-3.5 p-4 sm:p-5">
                  <IconTile icon={t.icon} tone={v.tone} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-fg">{v.title}</h3>
                      <Badge variant={t.badge}>{t.label}</Badge>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-fg-2">{v.body}</p>
                    {v.detail && <p className="mt-1 text-xs text-fg-3">{v.detail}</p>}
                    {v.link && (
                      <Link
                        href={v.link.href}
                        className="mt-2 inline-flex min-h-8 items-center gap-1 text-[13px] font-medium text-accent hover:underline"
                      >
                        {v.link.label}
                        <ChevronRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Totals ──────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <SectionHeader title="All-time totals" description="Across every transaction you've logged." />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <StatCard
            label="Money in"
            icon={TrendingUp}
            tone="positive"
            loading={showSkeleton}
            value={`+${money(totalIncomeMinor)}`}
            colorValue
          />
          <StatCard label="Money out" icon={TrendingDown} tone="warning" loading={showSkeleton} value={money(totalExpenseMinor)} />
          <StatCard
            className="col-span-2 lg:col-span-1"
            label="Left over"
            icon={Wallet}
            tone={netCashflowMinor < 0 ? "negative" : "positive"}
            colorValue
            loading={showSkeleton}
            value={`${netCashflowMinor > 0 ? "+" : ""}${money(netCashflowMinor)}`}
            hint={totalIncomeMinor > 0 ? `${Math.round((netCashflowMinor / totalIncomeMinor) * 100)}% of money in` : undefined}
          />
        </div>
      </section>

      {/* ── Category breakdown ──────────────────────────────────────── */}
      <Card>
        <SectionHeader
          title="Where your money goes"
          description="Spending by category, all time."
          className="mb-5"
        />
        {showSkeleton ? (
          <div className="space-y-4">
            <Skeleton className="h-3 w-full rounded-full" />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        ) : breakdown.items.length === 0 ? (
          <EmptyState
            icon={PieChart}
            className="py-8"
            title="No spending yet"
            description="Once you log some expenses, you'll see which categories take the most."
          />
        ) : (
          <div className="space-y-5">
            <div className="flex h-3 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              {breakdown.items.map((c) => (
                <span key={c.categoryId} style={{ width: `${c.share * 100}%`, backgroundColor: c.colour }} />
              ))}
            </div>
            <ul className="space-y-3.5">
              {breakdown.items.map((c) => (
                <li key={c.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2.5 text-fg">
                      <CategoryAvatar
                        iconKey={
                          c.categoryId === "other"
                            ? "IconShapes"
                            : c.categoryId === "uncategorized"
                              ? "IconCircleQuestionMark"
                              : categoryIcons.get(String(c.categoryId))
                        }
                        colour={c.categoryColour ?? c.colour}
                        size={28}
                        variant="soft"
                      />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="shrink-0 text-fg">
                      <span className="num font-medium">{money(c.value)}</span>
                      <span className="num ml-1.5 text-xs text-fg-3">{Math.round(c.share * 100)}%</span>
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full" style={{ width: `${c.share * 100}%`, backgroundColor: c.colour }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
