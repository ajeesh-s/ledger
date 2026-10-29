"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  Flame,
  PiggyBank,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Tags,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/lib/currency-context";
import { majorToMinor, minorToMajor } from "@ledger/core";
import { checkAmount, focusFirstError } from "@/lib/validation";
import { useLedgerRefresh } from "@/lib/use-ledger-refresh";
import { cn } from "@/lib/utils";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { compareCategories } from "@/components/CategorySelect";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, ProgressBar, SegmentedControl, Skeleton, StatCard, AnimatedValue } from "@/components/ui/kit";

type Allocation = { amount: number; rollover: boolean };
type AllocationMap = Record<string, Allocation>;
type Filter = "all" | "budgeted" | "overspent";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id: unknown) => typeof id === "string" && UUID_RE.test(id);

/**
 * /v1/categories can return the same system category several times (user copy with
 * UUID, system copy with UUID, legacy copy with ids like "cat_exp_groceries").
 * Collapse them by kind + parent name + name, preferring the copy that already has
 * budget/spend data, then user-owned, then UUID ids. Returns the canonical list and
 * an alias map (any duplicate id → canonical id) so spend/allocations still line up.
 */
function dedupeCategories(raw: any[], referenced: Set<string>) {
  const byId = new Map(raw.map((c) => [c.id, c]));
  const keyOf = (c: any) => {
    const parent = c.parentId ? byId.get(c.parentId) : null;
    return `${c.kind}|${(parent?.name ?? "").trim().toLowerCase()}|${String(c.name ?? "").trim().toLowerCase()}`;
  };
  const score = (c: any) => (referenced.has(c.id) ? 8 : 0) + (c.userId ? 4 : 0) + (isUuid(c.id) ? 2 : 0);
  const groups = new Map<string, any[]>();
  for (const c of raw) {
    const k = keyOf(c);
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const alias = new Map<string, string>();
  const list: any[] = [];
  for (const items of groups.values()) {
    const best = [...items].sort((a, b) => score(b) - score(a))[0];
    list.push(best);
    for (const c of items) alias.set(c.id, best.id);
  }
  // Re-point parentIds at canonical parents.
  return {
    list: list.map((c) => (c.parentId ? { ...c, parentId: alias.get(c.parentId) ?? c.parentId } : c)),
    alias,
  };
}

function parseDate(d: string) {
  return new Date(`${d}T00:00:00`);
}

function formatCycleDate(d: string, withYear = false) {
  return parseDate(d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

export default function BudgetPage() {
  const { currency: userCurrency, formatMoney } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [period, setPeriod] = useState<any | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [allocationsMap, setAllocationsMap] = useState<AllocationMap>({});
  const [savedMap, setSavedMap] = useState<AllocationMap>({});
  const [spentMap, setSpentMap] = useState<Record<string, number>>({});
  const [safeToSpendData, setSafeToSpendData] = useState<any | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  // Raw text typed into each envelope, so invalid input stays visible with its message.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const currency = safeToSpendData?.currency || userCurrency || "GBP";
  const rowErrors = useMemo(() => {
    const out: Record<string, string | undefined> = {};
    for (const [id, text] of Object.entries(drafts)) {
      const check = checkAmount(text, currency, { allowZero: true, optional: true });
      if (!check.ok) out[id] = check.error;
    }
    return out;
  }, [drafts, currency]);
  const errorCount = Object.values(rowErrors).filter(Boolean).length;
  const userCurrencyRef = useRef(userCurrency);
  userCurrencyRef.current = userCurrency;

  const dirty = useMemo(() => {
    const ids = new Set([...Object.keys(allocationsMap), ...Object.keys(savedMap)]);
    for (const id of ids) {
      const a = allocationsMap[id];
      const b = savedMap[id];
      if ((a?.amount ?? 0) !== (b?.amount ?? 0) || (a?.rollover ?? false) !== (b?.rollover ?? false)) return true;
    }
    return false;
  }, [allocationsMap, savedMap]);

  // Keep unsaved edits when data refreshes in the background (e.g. Quick Log).
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const loadBudget = useCallback(async () => {
    setLoading(true);
    try {
      const [periodRes, catRes] = await Promise.all([
        fetchApi<{ data: any }>("/v1/budget/periods/current"),
        fetchApi<{ data: any[] }>("/v1/categories"),
      ]);

      const curPeriod = periodRes.data;
      let cur = userCurrencyRef.current || "GBP";
      setPeriod(curPeriod);
      const rawExpense = (catRes.data ?? []).filter((c: any) => c.kind === "expense");

      let allocRows: any[] = [];
      let txRows: any[] = [];
      if (curPeriod?.id) {
        const [allocRes, stsRes, txRes] = await Promise.all([
          fetchApi<{ data: any[] }>(`/v1/budget/allocations?periodId=${curPeriod.id}`),
          fetchApi<{ data: any }>(`/v1/budget/safe-to-spend?periodId=${curPeriod.id}`),
          fetchApi<{ data: any[] }>(
            `/v1/transactions?startDate=${curPeriod.startDate}&endDate=${curPeriod.endDate}&limit=5000`
          ),
        ]);
        allocRows = allocRes.data ?? [];
        txRows = txRes.data ?? [];
        setSafeToSpendData(stsRes.data);
        cur = stsRes.data?.currency || cur;
      }

      const referenced = new Set<string>([
        ...allocRows.map((a) => a.categoryId),
        ...txRows.map((t) => t.categoryId).filter(Boolean),
      ]);
      const { list, alias } = dedupeCategories(rawExpense, referenced);
      setCategories(list);
      const canon = (id: string) => alias.get(id) ?? id;

      const map: AllocationMap = {};
      allocRows.forEach((a: any) => {
        const id = canon(a.categoryId);
        if (map[id] && id !== a.categoryId) return; // keep the canonical row's own value
        map[id] = { amount: minorToMajor(a.amountMinor ?? 0, cur), rollover: a.rollover ?? false };
      });
      setSavedMap(map);
      if (!dirtyRef.current) {
        setAllocationsMap(map);
        setDrafts({});
      }

      // Actual spending per expense category in this pay cycle
      const sMap: Record<string, number> = {};
      txRows.forEach((tx: any) => {
        const amtMinor = BigInt(tx.amountMinor ?? 0);
        if (amtMinor < 0n && tx.categoryId) {
          const id = canon(tx.categoryId);
          sMap[id] = (sMap[id] || 0) + minorToMajor(-amtMinor, tx.currency || cur);
        }
      });
      setSpentMap(sMap);
    } catch (err: any) {
      console.error("Failed to load budget:", err);
      toast.error("Couldn't load your budget", err?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBudget();
  }, [loadBudget]);

  useLedgerRefresh(loadBudget);

  const setAmount = (catId: string, val: string) => {
    setDrafts((prev) => ({ ...prev, [catId]: val }));
    const check = checkAmount(val, currency, { allowZero: true, optional: true });
    // Invalid text keeps the last good amount; the row shows the message and Save is blocked.
    if (!check.ok) return;
    setAllocationsMap((prev) => ({
      ...prev,
      [catId]: { amount: check.value.major, rollover: prev[catId]?.rollover ?? false },
    }));
  };

  const setRollover = (catId: string, checked: boolean) => {
    setAllocationsMap((prev) => ({
      ...prev,
      [catId]: { amount: prev[catId]?.amount ?? 0, rollover: checked },
    }));
  };

  const handleSaveAllocations = async () => {
    if (!period?.id) return;
    if (errorCount > 0) {
      setFilter("all");
      const desktop = window.matchMedia("(min-width: 640px)").matches;
      focusFirstError(rowErrors, (id) => `alloc-${id}${desktop ? "" : "-m"}`);
      return;
    }
    setSaving(true);
    try {
      // The API only accepts UUID category ids; legacy ids would reject the whole request.
      const allocArray = Object.entries(allocationsMap)
        .filter(([categoryId]) => isUuid(categoryId))
        .map(([categoryId, { amount, rollover }]) => ({
          categoryId,
          amountMinor: majorToMinor(amount, currency).toString(),
          rollover,
        }));

      await fetchApi("/v1/budget/allocations", {
        method: "PUT",
        body: JSON.stringify({ periodId: period.id, allocations: allocArray }),
      });

      toast.success("Budget saved", "Your envelopes are up to date.");
      setSavedMap(allocationsMap);
      setDrafts({});
      dirtyRef.current = false;
      void loadBudget();
    } catch (err: any) {
      toast.error("Couldn't save budget", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAutoFillAllocations = () => {
    // Suggest 110% of what's been spent so far in each empty envelope. With no spending
    // history at all, fall back to a flat starter amount. Suggestions never push the
    // budget past what's left of this cycle's income after debt minimums.
    const hasSpending = Object.values(spentMap).some((v) => v > 0);
    const suggestions: Record<string, number> = {};
    categories.forEach((cat) => {
      if ((allocationsMap[cat.id]?.amount ?? 0) > 0) return;
      const spent = spentMap[cat.id] ?? 0;
      const suggestion = spent > 0 ? Math.ceil(spent * 1.1) : hasSpending ? 0 : 100;
      if (suggestion > 0) suggestions[cat.id] = suggestion;
    });

    const suggestedTotal = Object.values(suggestions).reduce((sum, v) => sum + v, 0);
    if (suggestedTotal === 0) {
      toast.info("Nothing to suggest", "Every envelope with spending already has an amount.");
      return;
    }
    const income = minorToMajor(safeToSpendData?.incomeMinor ?? 0, currency);
    const debt = minorToMajor(safeToSpendData?.debtReservedMinor ?? 0, currency);
    const alreadyAllocated = categories.reduce((sum, c) => sum + (allocationsMap[c.id]?.amount ?? 0), 0);
    const available = Math.max(0, income - debt - alreadyAllocated);
    const scale = income > 0 && suggestedTotal > available ? available / suggestedTotal : 1;

    setAllocationsMap((prev) => {
      const next = { ...prev };
      for (const [id, amount] of Object.entries(suggestions)) {
        const scaled = Math.floor(amount * scale);
        if (scaled <= 0) continue;
        next[id] = { amount: scaled, rollover: prev[id]?.rollover ?? false };
      }
      return next;
    });
    setDrafts((prev) => {
      const next = { ...prev };
      for (const id of Object.keys(suggestions)) delete next[id];
      return next;
    });
    toast.success(
      "Amounts suggested",
      scale < 1
        ? "Scaled to fit what's left of your income. Review and save when ready."
        : "Based on your spending so far. Review and save when ready."
    );
  };

  const handleClearAllAllocations = () => {
    setAllocationsMap((prev) => {
      const next: AllocationMap = {};
      categories.forEach((cat) => {
        next[cat.id] = { amount: 0, rollover: prev[cat.id]?.rollover ?? false };
      });
      return next;
    });
    setDrafts({});
    toast.info("All envelopes set to zero", "Save to keep this change.");
  };

  const discardChanges = () => {
    setAllocationsMap(savedMap);
    setDrafts({});
  };

  /* ── Derived numbers ───────────────────────────────────────────────── */

  const money = (major: number) => formatMoney(majorToMinor(major, currency), currency);

  const totalAllocated = useMemo(
    () => categories.reduce((sum, c) => sum + (allocationsMap[c.id]?.amount ?? 0), 0),
    [categories, allocationsMap]
  );
  const totalSpent = useMemo(() => Object.values(spentMap).reduce((sum, v) => sum + v, 0), [spentMap]);
  const remainingBalance = totalAllocated - totalSpent;

  const incomeMajor = minorToMajor(safeToSpendData?.incomeMinor ?? period?.incomeActualMinor ?? 0, currency);
  const debtMajor = minorToMajor(safeToSpendData?.debtReservedMinor ?? 0, currency);
  const leftToAllocate = incomeMajor - debtMajor - totalAllocated;

  const rows = useMemo(
    () =>
      categories.map((cat) => {
        const allocated = allocationsMap[cat.id]?.amount ?? 0;
        const spent = spentMap[cat.id] ?? 0;
        const remaining = allocated - spent;
        const isOver = allocated > 0 && spent > allocated;
        const unbudgeted = allocated === 0 && spent > 0;
        return { cat, allocated, spent, remaining, isOver, unbudgeted };
      }),
    [categories, allocationsMap, spentMap]
  );
  const overspent = rows.filter((r) => r.isOver);
  const hasAnyAllocation = Object.values(savedMap).some((a) => a.amount > 0);

  // Group envelopes under their top-level category; overspent rows float to the top of each group.
  const groups = useMemo(() => {
    const visible = rows.filter((r) =>
      filter === "overspent" ? r.isOver : filter === "budgeted" ? r.allocated > 0 || r.spent > 0 : true
    );
    const topLevel = categories
      .filter((c) => !c.parentId || !categories.some((p) => p.id === c.parentId))
      .sort(compareCategories);
    return topLevel
      .map((parent) => {
        const items = visible
          .filter((r) => r.cat.id === parent.id || r.cat.parentId === parent.id)
          .sort((a, b) => {
            if (a.isOver !== b.isOver) return a.isOver ? -1 : 1;
            if (a.unbudgeted !== b.unbudgeted) return a.unbudgeted ? -1 : 1;
            if (a.cat.id === parent.id) return -1;
            if (b.cat.id === parent.id) return 1;
            return compareCategories(a.cat, b.cat);
          });
        const allocated = items.reduce((s, r) => s + r.allocated, 0);
        const spent = items.reduce((s, r) => s + r.spent, 0);
        return { parent, items, allocated, spent };
      })
      .filter((g) => g.items.length > 0)
      .sort((a, b) => {
        const ao = a.items.some((r) => r.isOver);
        const bo = b.items.some((r) => r.isOver);
        if (ao !== bo) return ao ? -1 : 1;
        return 0;
      });
  }, [rows, categories, filter]);

  const daysRemaining = useMemo(() => {
    if (!period?.endDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((parseDate(period.endDate).getTime() - today.getTime()) / 86_400_000) + 1;
    return Math.max(0, diff);
  }, [period]);

  const cycleProgress = useMemo(() => {
    if (!period?.startDate || !period?.endDate) return 0;
    const start = parseDate(period.startDate).getTime();
    const end = parseDate(period.endDate).getTime() + 86_400_000;
    return Math.max(0, Math.min(100, ((Date.now() - start) / (end - start)) * 100));
  }, [period]);

  const initialLoading = loading && !period;

  return (
    <div className="space-y-6 pb-24 lg:space-y-8">
      <PageHeader
        title="Budget"
        description="Give every bit of your pay a job this cycle, then track it as you spend."
        actions={
          <>
            <Button variant="outline" onClick={handleAutoFillAllocations} disabled={categories.length === 0}>
              <Sparkles />
              Suggest amounts
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void loadBudget()}
              aria-label="Refresh"
              className="hidden sm:inline-flex"
            >
              <RefreshCw className={cn(loading && "animate-spin")} />
            </Button>
            <Button onClick={handleSaveAllocations} disabled={saving || (!dirty && errorCount === 0)}>
              {saving ? "Saving…" : "Save budget"}
            </Button>
          </>
        }
      />

      {/* ── Pay cycle hero ───────────────────────────────────────────── */}
      <section data-tour="budget-cycle" className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-white/75">
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4" />
                {period?.startDate
                  ? `${formatCycleDate(period.startDate)} – ${formatCycleDate(period.endDate, true)}`
                  : "Current pay cycle"}
              </span>
              {daysRemaining !== null && (
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs text-white">
                  {daysRemaining} {daysRemaining === 1 ? "day" : "days"} left
                </span>
              )}
            </div>
            {initialLoading ? (
              <div className="mt-3 h-12 w-56 animate-pulse rounded-xl bg-white/15" />
            ) : (
              <p className="num mt-2 text-[44px] font-semibold leading-none tracking-tight sm:text-6xl">
                <AnimatedValue value={`${leftToAllocate < 0 ? "−" : ""}${money(Math.abs(leftToAllocate))}`} duration={1100} />
              </p>
            )}
            <p className="mt-3 max-w-md text-sm text-white/70">
              {leftToAllocate < 0
                ? "Over-allocated. Your envelopes add up to more than this cycle's income after debt minimums."
                : "Left to allocate after debt minimums and your envelopes."}
            </p>
            <div className="mt-5 max-w-md">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-white/80" style={{ width: `${cycleProgress}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-white/60">{Math.round(cycleProgress)}% of the cycle has passed</p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur-sm sm:p-5">
            <dl className="space-y-2.5 text-sm">
              <HeroRow label="Income this cycle" value={money(incomeMajor)} />
              <HeroRow label="Debt minimums" value={`− ${money(debtMajor)}`} />
              <HeroRow label="Allocated to envelopes" value={`− ${money(totalAllocated)}`} />
              <div className="border-t border-white/15 pt-2.5">
                <HeroRow
                  label="Left to allocate"
                  value={`${leftToAllocate < 0 ? "− " : ""}${money(Math.abs(leftToAllocate))}`}
                  strong
                />
              </div>
            </dl>
            {incomeMajor === 0 && !loading && (
              <Link
                href="/settings"
                className="inline-flex items-center gap-1 text-xs font-medium text-white underline-offset-4 hover:underline"
              >
                Set your monthly income in Settings <ChevronRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── Key stats ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Income"
          icon={TrendingUp}
          tone="positive"
          loading={initialLoading}
          value={money(incomeMajor)}
          hint="Monthly baseline"
        />
        <StatCard
          label="Allocated"
          icon={PiggyBank}
          tone="primary"
          loading={initialLoading}
          value={money(totalAllocated)}
          hint={`${rows.filter((r) => r.allocated > 0).length} of ${categories.length} envelopes`}
        />
        <StatCard
          label="Spent"
          icon={Flame}
          tone="warning"
          loading={initialLoading}
          value={money(totalSpent)}
          hint={totalAllocated > 0 ? `${Math.round((totalSpent / totalAllocated) * 100)}% of allocated` : "Nothing allocated yet"}
        />
        <StatCard
          label={totalAllocated > 0 && remainingBalance < 0 ? "Overspent" : "Remaining"}
          icon={Wallet}
          tone={totalAllocated === 0 ? "neutral" : remainingBalance < 0 ? "negative" : "positive"}
          colorValue={totalAllocated > 0 && remainingBalance < 0}
          loading={initialLoading}
          value={totalAllocated === 0 ? money(0) : `${remainingBalance < 0 ? "−" : ""}${money(Math.abs(remainingBalance))}`}
          hint={totalAllocated === 0 ? "Allocate to start tracking" : "Left in your envelopes"}
        />
      </div>

      {/* ── Overspent alert ─────────────────────────────────────────── */}
      {overspent.length > 0 && !initialLoading && (
        <div className="flex items-start gap-3 rounded-2xl border border-negative/20 bg-negative-subtle p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-negative" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-fg">
              {overspent.length} {overspent.length === 1 ? "envelope is" : "envelopes are"} overspent
            </p>
            <p className="mt-0.5 text-[13px] text-fg-2">
              {overspent.map((r) => `${r.cat.name} (${money(r.spent - r.allocated)} over)`).join(" · ")}. Move money
              from another envelope to cover it.
            </p>
          </div>
          {filter !== "overspent" && (
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => setFilter("overspent")}>
              Show
            </Button>
          )}
        </div>
      )}

      {/* ── Envelopes ───────────────────────────────────────────────── */}
      <section data-tour="budget-envelopes" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-fg">Envelopes</h2>
            <p className="mt-0.5 text-[13px] text-fg-2">Type an amount to allocate. Changes are saved together.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              value={filter}
              onChange={setFilter}
              layoutId="budget-filter"
              options={[
                { value: "all", label: "All" },
                { value: "budgeted", label: "In use" },
                { value: "overspent", label: `Overspent${overspent.length ? ` (${overspent.length})` : ""}` },
              ]}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAllAllocations}
              disabled={categories.length === 0 || totalAllocated === 0}
            >
              <RotateCcw />
              Reset all
            </Button>
          </div>
        </div>

        {initialLoading ? (
          <Card className="space-y-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-1.5" />
                </div>
                <Skeleton className="h-10 w-28" />
              </div>
            ))}
          </Card>
        ) : categories.length === 0 ? (
          <Card>
            <EmptyState
              icon={Tags}
              title="No expense categories yet"
              description="Envelopes are built from your expense categories. Add a few to start budgeting."
              action={
                <Button asChild>
                  <Link href="/settings">Set up categories in Settings</Link>
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            {!hasAnyAllocation && !dirty && (
              <Card className="border-dashed">
                <EmptyState
                  icon={PiggyBank}
                  className="py-8"
                  title="Start allocating your pay"
                  description={
                    incomeMajor > 0
                      ? `You have ${money(Math.max(0, incomeMajor - debtMajor))} to share out this cycle. Set an amount for each envelope below, or let us suggest some.`
                      : "Set an amount for each envelope below, or let us suggest some from your spending."
                  }
                  action={
                    <Button onClick={handleAutoFillAllocations}>
                      <Sparkles />
                      Suggest amounts
                    </Button>
                  }
                />
              </Card>
            )}

            {groups.length === 0 ? (
              <Card>
                <EmptyState
                  icon={filter === "overspent" ? Sparkles : PiggyBank}
                  title={filter === "overspent" ? "Nothing overspent" : "No envelopes in use yet"}
                  description={
                    filter === "overspent"
                      ? "Every envelope is within its allocation. Nice."
                      : "Allocate an amount to an envelope and it will show here."
                  }
                  action={
                    <Button variant="outline" onClick={() => setFilter("all")}>
                      Show all envelopes
                    </Button>
                  }
                />
              </Card>
            ) : (
              groups.map((g) => (
                <Card key={g.parent.id} className="p-0 sm:p-0">
                  <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                    <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-fg">
                      <CategoryAvatar iconKey={g.parent.iconKey} colour={g.parent.colour} size={24} variant="soft" />
                      <span className="truncate">{g.parent.name}</span>
                    </h3>
                    <span className="num shrink-0 text-xs text-fg-3">
                      {money(g.spent)} of {money(g.allocated)}
                    </span>
                  </div>
                  <ul className="stagger divide-y divide-line">
                    {g.items.map((r) => (
                      <EnvelopeRow
                        key={r.cat.id}
                        cat={r.cat}
                        allocated={r.allocated}
                        spent={r.spent}
                        remaining={r.remaining}
                        isOver={r.isOver}
                        unbudgeted={r.unbudgeted}
                        rollover={allocationsMap[r.cat.id]?.rollover ?? false}
                        symbolCurrency={currency}
                        draft={drafts[r.cat.id]}
                        error={rowErrors[r.cat.id]}
                        money={money}
                        onAmount={(v) => setAmount(r.cat.id, v)}
                        onRollover={(v) => setRollover(r.cat.id, v)}
                      />
                    ))}
                  </ul>
                </Card>
              ))
            )}
          </>
        )}
      </section>

      {/* ── Unsaved changes bar ─────────────────────────────────────── */}
      {(dirty || errorCount > 0) && (
        <div className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl lg:bottom-6 lg:left-64">
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-overlay">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fg">Unsaved changes</p>
              {errorCount > 0 ? (
                <p className="truncate text-xs text-negative" role="alert">
                  {errorCount === 1 ? "1 amount needs fixing." : `${errorCount} amounts need fixing.`}
                </p>
              ) : (
                <p className="num truncate text-xs text-fg-3">
                  {leftToAllocate < 0 ? "Over-allocated by " : "Left to allocate: "}
                  {money(Math.abs(leftToAllocate))}
                </p>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={discardChanges} disabled={saving}>
              Discard
            </Button>
            <Button size="sm" onClick={handleSaveAllocations} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function EnvelopeRow({
  cat,
  allocated,
  spent,
  remaining,
  isOver,
  unbudgeted,
  rollover,
  symbolCurrency,
  draft,
  error,
  money,
  onAmount,
  onRollover,
}: {
  cat: any;
  allocated: number;
  spent: number;
  remaining: number;
  isOver: boolean;
  unbudgeted: boolean;
  rollover: boolean;
  symbolCurrency: string;
  draft: string | undefined;
  error: string | undefined;
  money: (major: number) => string;
  onAmount: (v: string) => void;
  onRollover: (v: boolean) => void;
}) {
  const inputId = `alloc-${cat.id}`;
  const symbol = useMemo(() => {
    try {
      return (
        new Intl.NumberFormat("en-GB", { style: "currency", currency: symbolCurrency })
          .formatToParts(0)
          .find((p) => p.type === "currency")?.value ?? ""
      );
    } catch {
      return "";
    }
  }, [symbolCurrency]);

  const status = isOver
    ? { text: "overspent", cls: "text-negative" }
    : unbudgeted
      ? { text: "not budgeted", cls: "text-warning" }
      : { text: "left", cls: "text-fg-3" };

  const barProps = unbudgeted
    ? { value: spent, max: spent, tone: "warning" as const }
    : { value: spent, max: allocated };

  const remainingEl = (
    <div className="shrink-0 text-right sm:w-24">
      <p
        className={cn(
          "num text-sm font-medium",
          isOver ? "text-negative" : unbudgeted ? "text-warning" : remaining > 0 ? "text-fg" : "text-fg-3"
        )}
      >
        {remaining < 0 && !unbudgeted ? "−" : ""}
        {money(Math.abs(remaining))}
      </p>
      <p className={cn("text-xs", status.cls)}>{status.text}</p>
    </div>
  );

  return (
    <li className={cn("px-4 py-3.5 sm:px-5", isOver && "bg-negative-subtle/40")}>
      <div className="flex items-center gap-3 sm:gap-4">
        <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={40} radius="md" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-fg">{cat.name}</p>
            {isOver && (
              <Badge variant="destructive" className="shrink-0 text-[11px]">
                Overspent
              </Badge>
            )}
          </div>
          <p className="num mt-0.5 text-xs text-fg-3">
            <span className="text-fg-2">{money(spent)}</span> of {money(allocated)}
          </p>
          <ProgressBar
            {...barProps}
            className="mt-2 hidden sm:block"
          />
        </div>

        {remainingEl}

        <div className="hidden items-center gap-4 sm:flex">
          <RolloverToggle cat={cat} rollover={rollover} onRollover={onRollover} />
          <AmountField id={inputId} cat={cat} symbol={symbol} allocated={allocated} draft={draft} error={error} onAmount={onAmount} />
        </div>
      </div>

      <div className="mt-3 space-y-3 sm:hidden">
        <ProgressBar {...barProps} />
        <div className="flex items-center justify-between gap-4">
          <RolloverToggle cat={cat} rollover={rollover} onRollover={onRollover} />
          <AmountField id={`${inputId}-m`} cat={cat} symbol={symbol} allocated={allocated} draft={draft} error={error} onAmount={onAmount} />
        </div>
      </div>

      {error && (
        <p id={`${inputId}-error`} className="mt-2 text-xs text-negative sm:text-right">
          {error}
        </p>
      )}
    </li>
  );
}

function RolloverToggle({ cat, rollover, onRollover }: { cat: any; rollover: boolean; onRollover: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs text-fg-2">
      <Switch checked={rollover} onCheckedChange={onRollover} aria-label={`Roll over unspent ${cat.name} to next cycle`} />
      Roll over
    </label>
  );
}

function AmountField({
  id,
  cat,
  symbol,
  allocated,
  draft,
  error,
  onAmount,
}: {
  id: string;
  cat: any;
  symbol: string;
  allocated: number;
  draft: string | undefined;
  error: string | undefined;
  onAmount: (v: string) => void;
}) {
  return (
    <div className="relative w-32">
      <label htmlFor={id} className="sr-only">
        Allocation for {cat.name}
      </label>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-fg-3">{symbol}</span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={draft ?? (allocated === 0 ? "" : String(allocated))}
        aria-invalid={!!error}
        aria-describedby={error ? `alloc-${cat.id}-error` : undefined}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onAmount(e.target.value)}
        className="num h-10 w-full rounded-xl border border-line bg-surface pl-7 pr-3 text-right text-sm text-fg shadow-card transition-[border-color,box-shadow] placeholder:text-fg-3 hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-negative aria-[invalid=true]:focus:ring-negative/15 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
    </div>
  );
}

function HeroRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-white/70">{label}</dt>
      <dd className={cn("num", strong ? "font-semibold text-white" : "text-white/90")}>{value}</dd>
    </div>
  );
}
