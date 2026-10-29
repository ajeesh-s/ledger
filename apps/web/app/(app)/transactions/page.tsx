"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { currencyExponent, format, fromMinorUnits, getCurrencyInfo, minorToMajor } from "@ledger/core";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/lib/currency-context";
import { useLedgerRefresh } from "@/lib/use-ledger-refresh";
import { checkAmount, checkDate, focusFirstError } from "@/lib/validation";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { CategorySelect, dedupeCategories } from "@/components/CategorySelect";
import { AmountInput } from "@/components/AmountInput";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, ProgressBar, SegmentedControl, Skeleton, StatCard } from "@/components/ui/kit";
import {
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  RotateCcw,
  Download,
  Upload,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";

/* ── Helpers ───────────────────────────────────────────────────────────── */

type Errors = Record<string, string | undefined>;
const NOTE_MAX = 500;
/** Error key → input id suffix; forms use ids like `tx-create-amount`, `tx-quick-date`, `tx-edit-note`. */
const CREATE_IDS: Record<string, string> = {
  amount: "amount",
  categoryId: "category",
  accountId: "account",
  occurredOn: "date",
  note: "note",
};
const QUICK_LABELS: Record<string, string> = {
  amount: "Amount",
  categoryId: "Category",
  accountId: "Account",
  occurredOn: "Date",
  note: "Note",
};
const hasErrors = (e: Errors) => Object.values(e).some(Boolean);
/** Removes one key's error (used when the user edits that field). */
const without = (key: string) => (prev: Errors) => (prev[key] ? { ...prev, [key]: undefined } : prev);

/** Shared checks for a transaction form. Returns the errors and, when valid, the signed-later minor amount. */
function checkTransaction(input: {
  amount: number | string;
  currency: string;
  accountId: string;
  accountExists: boolean;
  category: { kind: string } | undefined;
  kind: Kind;
  occurredOn: string;
  note: string;
}) {
  const errors: Errors = {};
  const amt = checkAmount(input.amount, input.currency);
  if (!amt.ok) errors.amount = amt.error;
  if (input.category && input.category.kind !== input.kind) {
    errors.categoryId = input.kind === "expense" ? "Pick an expense category." : "Pick an income category.";
  }
  if (!input.accountId || !input.accountExists) errors.accountId = "Choose an account.";
  const date = checkDate(input.occurredOn);
  if (!date.ok) errors.occurredOn = date.error;
  if (input.note.trim().length > NOTE_MAX) errors.note = `Keep it under ${NOTE_MAX} characters.`;
  return { errors, minor: amt.ok ? amt.value.minor : null };
}

/** Error for one side of the custom date filter (empty is allowed — it leaves that side open). */
function rangeErrors(start: string, end: string): { start?: string; end?: string } {
  const out: { start?: string; end?: string } = {};
  if (start) {
    const s = checkDate(start);
    if (!s.ok) out.start = s.error;
  }
  if (end) {
    const e = checkDate(end);
    if (!e.ok) out.end = e.error;
  }
  if (start && end && !out.start && !out.end && end < start) out.end = "The end date must be on or after the start date.";
  return out;
}

/** YYYY-MM-DD in the user's local timezone (toISOString() shifts to UTC and can be off by a day). */
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayIso = () => isoDate(new Date());

/** The date one billing period after `ymd` (month-end clamped), for a repeating transaction's next charge. */
function nextPeriodDate(ymd: string, frequency: string) {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  if (frequency === "weekly") return isoDate(new Date(y, m - 1, d + 7));
  const targetYear = frequency === "yearly" ? y + 1 : y;
  const targetMonth = frequency === "yearly" ? m - 1 : m;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return isoDate(new Date(targetYear, targetMonth, Math.min(d, lastDay)));
}

const getPresetDates = (preset: string, period: any) => {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();

  if (preset === "payday_cycle" && period?.startDate && period?.endDate) {
    return { start: period.startDate as string, end: period.endDate as string };
  }
  if (preset === "this_month") {
    return { start: isoDate(new Date(year, month, 1)), end: isoDate(new Date(year, month + 1, 0)) };
  }
  if (preset === "last_30_days") {
    const startObj = new Date(today);
    startObj.setDate(startObj.getDate() - 30);
    return { start: isoDate(startObj), end: isoDate(today) };
  }
  if (preset === "this_quarter") {
    const qMonth = Math.floor(month / 3) * 3;
    return { start: isoDate(new Date(year, qMonth, 1)), end: isoDate(new Date(year, qMonth + 3, 0)) };
  }
  if (preset === "this_year") {
    return { start: `${year}-01-01`, end: `${year}-12-31` };
  }
  return { start: "", end: "" };
};

type Kind = "expense" | "income";
type KindFilter = "all" | Kind;
type DatePreset = "payday_cycle" | "this_month" | "last_30_days" | "this_quarter" | "this_year" | "all" | "custom";

const TIMEFRAMES: { value: DatePreset; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "payday_cycle", label: "Pay cycle" },
  { value: "this_month", label: "This month" },
  { value: "last_30_days", label: "30 days" },
  { value: "this_quarter", label: "Quarter" },
  { value: "this_year", label: "Year" },
  { value: "custom", label: "Custom" },
];

const KIND_OPTIONS: { value: KindFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "expense", label: "Expenses" },
  { value: "income", label: "Income" },
];

/** Fetch the whole filtered set at once so totals, day groups and CSV cover every match. */
const FETCH_LIMIT = 5000;
const PAGE_SIZE = 50;

function dayLabel(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (iso === isoDate(today)) return "Today";
  if (iso === isoDate(yesterday)) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
  });
}

function shortDate(iso?: string | null) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement ||
    !!el?.isContentEditable
  );
};

/* ── Page ──────────────────────────────────────────────────────────────── */

export default function TransactionsPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [serverTotal, setServerTotal] = useState(0);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [currentPayPeriod, setCurrentPayPeriod] = useState<any | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filterAccount, setFilterAccount] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterKind, setFilterKind] = useState<KindFilter>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  // The custom range only reaches the API once both sides are valid and in order.
  const [appliedRange, setAppliedRange] = useState<{ start: string; end: string }>({ start: "", end: "" });
  const customRangeErrors = useMemo(() => rangeErrors(startDate, endDate), [startDate, endDate]);
  useEffect(() => {
    if (!customRangeErrors.start && !customRangeErrors.end) {
      setAppliedRange((prev) => (prev.start === startDate && prev.end === endDate ? prev : { start: startDate, end: endDate }));
    }
  }, [startDate, endDate, customRangeErrors]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Client-side paging over the fetched set
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Create dialog
  const [modalOpen, setModalOpen] = useState(false);
  const [accountId, setAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [kind, setKind] = useState<Kind>("expense");
  const [amount, setAmount] = useState<number | string>("");
  const [occurredOn, setOccurredOn] = useState(todayIso());
  const [note, setNote] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<string>("monthly");
  const [saving, setSaving] = useState(false);
  const [createErrors, setCreateErrors] = useState<Errors>({});

  // Edit dialog
  const [editingTx, setEditingTx] = useState<any | null>(null);
  const [editOccurredOn, setEditOccurredOn] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<string>("");
  const [editAccountId, setEditAccountId] = useState<string>("");
  const [editAmount, setEditAmount] = useState<number | string>(0);
  const [editSaving, setEditSaving] = useState(false);
  const [editErrors, setEditErrors] = useState<Errors>({});

  // Inline quick add
  const [quickKind, setQuickKind] = useState<Kind>("expense");
  const [quickOccurredOn, setQuickOccurredOn] = useState(todayIso());
  const [quickNote, setQuickNote] = useState("");
  const [quickCategoryId, setQuickCategoryId] = useState<string>("");
  const [quickAccountId, setQuickAccountId] = useState<string>("");
  const [quickAmount, setQuickAmount] = useState<number | string>("");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickErrors, setQuickErrors] = useState<Errors>({});

  // Budget envelope health
  const [budgetAllocationsMap, setBudgetAllocationsMap] = useState<Record<string, bigint>>({});
  const [categorySpentMap, setCategorySpentMap] = useState<Record<string, bigint>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, catRes, periodRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/accounts"),
        fetchApi<{ data: any[] }>("/v1/categories"),
        fetchApi<{ data: any }>("/v1/budget/periods/current"),
      ]);
      setAccounts(accRes.data ?? []);
      setCategories(dedupeCategories(catRes.data ?? []));
      const period = periodRes.data ?? null;
      setCurrentPayPeriod(period);

      if (period?.id) {
        const [allocRes, periodTxRes] = await Promise.all([
          fetchApi<{ data: any[] }>(`/v1/budget/allocations?periodId=${period.id}`),
          fetchApi<{ data: any[] }>(`/v1/transactions?startDate=${period.startDate}&endDate=${period.endDate}&limit=2000`),
        ]);

        const allocMap: Record<string, bigint> = {};
        (allocRes.data ?? []).forEach((a: any) => {
          allocMap[a.categoryId] = BigInt(a.amountMinor ?? 0);
        });
        setBudgetAllocationsMap(allocMap);

        const spentMap: Record<string, bigint> = {};
        (periodTxRes.data ?? []).forEach((tx: any) => {
          const amt = BigInt(tx.amountMinor ?? 0);
          if (amt < 0n && tx.categoryId) {
            spentMap[tx.categoryId] = (spentMap[tx.categoryId] || 0n) + -amt;
          }
        });
        setCategorySpentMap(spentMap);
      }

      let effectiveStart = appliedRange.start;
      let effectiveEnd = appliedRange.end;
      if (datePreset !== "custom" && datePreset !== "all") {
        const computed = getPresetDates(datePreset, period);
        effectiveStart = computed.start;
        effectiveEnd = computed.end;
      } else if (datePreset === "all") {
        effectiveStart = "";
        effectiveEnd = "";
      }

      let url = `/v1/transactions?limit=${FETCH_LIMIT}&offset=0`;
      if (appliedSearch) url += `&search=${encodeURIComponent(appliedSearch)}`;
      if (filterAccount && filterAccount !== "all") url += `&accountId=${filterAccount}`;
      if (filterCategory && filterCategory !== "all") url += `&categoryId=${filterCategory}`;
      if (effectiveStart) url += `&startDate=${effectiveStart}`;
      if (effectiveEnd) url += `&endDate=${effectiveEnd}`;

      const txRes = await fetchApi<{ data: any[]; meta: { total: number } }>(url);
      let items = txRes.data ?? [];

      if (filterKind === "expense") {
        items = items.filter((tx) => BigInt(tx.amountMinor) < 0n);
      } else if (filterKind === "income") {
        items = items.filter((tx) => BigInt(tx.amountMinor) > 0n);
      }

      setTransactions(items);
      setServerTotal(Number(txRes.meta?.total ?? items.length));
    } catch (err: any) {
      console.error("Failed to load transactions:", err);
      toast.error("Couldn't load transactions", err?.message);
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, filterAccount, filterCategory, filterKind, datePreset, appliedRange]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    void loadData();
  }, [loadData]);

  // Refresh after a transaction is logged from the global Quick Log.
  useLedgerRefresh(loadData);

  // Debounced search-as-you-type (Enter applies immediately).
  useEffect(() => {
    const t = setTimeout(() => setAppliedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const resetFilters = () => {
    setSearch("");
    setAppliedSearch("");
    setFilterAccount("all");
    setFilterCategory("all");
    setFilterKind("all");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
  };

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const money = useCallback(
    (minor: bigint, cur?: string | null) => format(fromMinorUnits(minor, cur || userCurrency || "GBP")),
    [userCurrency]
  );

  /* ── Summary for the filtered set ─────────────────────────────────── */

  const stats = useMemo(() => {
    let incomeMinor = 0n;
    let expenseMinor = 0n;
    let incomeCount = 0;
    let expenseCount = 0;
    const categoryTotals = new Map<string, bigint>();

    transactions.forEach((tx) => {
      const amt = BigInt(tx.amountMinor ?? 0);
      if (amt > 0n) {
        incomeMinor += amt;
        incomeCount++;
      } else {
        const absAmt = -amt;
        expenseMinor += absAmt;
        expenseCount++;
        const key = tx.categoryId || "__none";
        categoryTotals.set(key, (categoryTotals.get(key) || 0n) + absAmt);
      }
    });

    const netMinor = incomeMinor - expenseMinor;
    const expNum = Number(expenseMinor);
    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([catId, totalMinor]) => {
        const cat = categoryMap.get(catId);
        const amtNum = Number(totalMinor);
        return {
          catId,
          name: cat?.name ?? "Uncategorised",
          colour: cat?.colour ?? "var(--chart-8)",
          iconKey: cat?.iconKey ?? "IconCircleQuestionMark",
          amountFormatted: money(totalMinor),
          amountNum: amtNum,
          pct: expNum > 0 ? (amtNum / expNum) * 100 : 0,
        };
      })
      .sort((a, b) => b.amountNum - a.amountNum);

    return {
      netMinor,
      incomeFormatted: money(incomeMinor),
      expenseFormatted: money(expenseMinor),
      netFormatted: money(netMinor < 0n ? -netMinor : netMinor),
      incomeCount,
      expenseCount,
      avgExpenseFormatted: expenseCount > 0 ? money(expenseMinor / BigInt(expenseCount)) : "—",
      categoryBreakdown,
    };
  }, [transactions, categoryMap, money]);

  const activeCategoryBudgetInfo = useMemo(() => {
    if (!filterCategory || filterCategory === "all") return null;
    const cat = categoryMap.get(filterCategory);
    if (!cat) return null;

    const allocatedMinor = budgetAllocationsMap[filterCategory] || 0n;
    const spentMinor = categorySpentMap[filterCategory] || 0n;
    const remainingMinor = allocatedMinor - spentMinor;
    const pct = allocatedMinor > 0n ? Number((spentMinor * 100n) / allocatedMinor) : spentMinor > 0n ? 100 : 0;

    return {
      cat,
      allocatedMinor,
      allocatedFormatted: money(allocatedMinor),
      spentFormatted: money(spentMinor),
      remainingFormatted: money(remainingMinor < 0n ? -remainingMinor : remainingMinor),
      pct,
      isOver: spentMinor > allocatedMinor,
    };
  }, [filterCategory, categoryMap, budgetAllocationsMap, categorySpentMap, money]);

  /* ── Day groups ───────────────────────────────────────────────────── */

  const visible = useMemo(() => transactions.slice(0, visibleCount), [transactions, visibleCount]);

  const dayGroups = useMemo(() => {
    const groups: { date: string; items: any[]; netMinor: bigint }[] = [];
    let current: (typeof groups)[number] | null = null;
    for (const tx of visible) {
      if (!current || current.date !== tx.occurredOn) {
        current = { date: tx.occurredOn, items: [], netMinor: 0n };
        groups.push(current);
      }
      current.items.push(tx);
      current.netMinor += BigInt(tx.amountMinor ?? 0);
    }
    return groups;
  }, [visible]);

  /* ── CSV export ───────────────────────────────────────────────────── */

  const handleExportCSV = () => {
    if (transactions.length === 0) {
      toast.show({ title: "Nothing to export", message: "No transactions match the current filters.", color: "amber" });
      return;
    }

    const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const headers = ["ID", "Date", "Note/Memo", "Kind", "Category", "Account", "Amount", "Currency"];
    const rows = transactions.map((tx) => {
      const cat = categoryMap.get(tx.categoryId)?.name || "Uncategorised";
      const acc = accountMap.get(tx.accountId)?.name || "Unknown account";
      const minor = BigInt(tx.amountMinor);
      const cur = tx.currency || userCurrency || "GBP";
      // Plain signed decimal (no symbols / grouping) so spreadsheets parse it, using the currency's real decimals.
      const amount = minorToMajor(minor, cur).toFixed(currencyExponent(cur));

      return [
        tx.id,
        tx.occurredOn,
        csvCell(tx.note || ""),
        minor > 0n ? "Income" : "Expense",
        csvCell(cat),
        csvCell(acc),
        amount,
        cur,
      ].join(",");
    });

    // Blob URL, not a data: URI — encodeURI leaves "#" alone, which silently truncated the file at the first "#" in a note.
    const blob = new Blob([[headers.join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ledger_transactions_${todayIso()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("CSV exported", `${transactions.length} transaction${transactions.length === 1 ? "" : "s"} downloaded`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    if (q === appliedSearch) void loadData();
    else setAppliedSearch(q);
  };

  /* ── Create ───────────────────────────────────────────────────────── */

  const openCreateModal = useCallback(() => {
    setAccountId(accounts[0]?.id ?? "");
    setCategoryId("");
    setKind("expense");
    setAmount("");
    setOccurredOn(todayIso());
    setNote("");
    setIsRecurring(false);
    setFrequency("monthly");
    setCreateErrors({});
    setModalOpen(true);
  }, [accounts]);

  // Keyboard shortcuts: Ctrl/⌘+N opens the full form, "/" focuses search.
  const openCreateRef = useRef(openCreateModal);
  openCreateRef.current = openCreateModal;
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        openCreateRef.current();
      } else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping()) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const changeCreateKind = (next: Kind) => {
    setKind(next);
    setCreateErrors(without("categoryId"));
    // Repeating is only for bills (they feed Subscriptions as outgoing charges).
    if (next === "income") setIsRecurring(false);
    if (categoryId) {
      const selected = categories.find((c) => c.id === categoryId);
      if (selected && selected.kind !== next) setCategoryId("");
    }
  };

  const handleSaveTransaction = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;

    const txCurrency: string = accountMap.get(accountId)?.currency || userCurrency || "GBP";
    const { errors: next, minor } = checkTransaction({
      amount,
      currency: txCurrency,
      accountId,
      accountExists: accountMap.has(accountId),
      category: categoryId ? categoryMap.get(categoryId) : undefined,
      kind,
      occurredOn,
      note,
    });
    setCreateErrors(next);
    if (hasErrors(next) || minor === null) {
      focusFirstError(next, (k) => `tx-create-${CREATE_IDS[k] ?? k}`);
      return;
    }

    const minorUnits = minor;
    const finalAmountMinor = kind === "expense" ? -minorUnits : minorUnits;
    const clientId = crypto.randomUUID();

    setSaving(true);
    try {
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          accountId,
          categoryId: categoryId || null,
          amountMinor: finalAmountMinor.toString(),
          currency: txCurrency,
          occurredOn,
          note: note.trim() || undefined,
        }),
      });

      if (isRecurring && kind === "expense") {
        // This payment is already logged for `occurredOn`, so the next charge is one period later.
        await fetchApi("/v1/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            // Subscription names are capped at 100 characters; a note can be up to 500.
            name: (note.trim() || categoryMap.get(categoryId)?.name || "Recurring expense").slice(0, 100),
            amountMinor: minorUnits.toString(),
            currency: txCurrency,
            frequency,
            billingDay: Number(occurredOn.slice(8, 10)) || 1,
            nextBillingDate: nextPeriodDate(occurredOn, frequency),
            categoryId: categoryId || null,
            accountId,
            autoLog: true,
          }),
        });
      }

      toast.success(
        isRecurring && kind === "expense"
          ? "Saved and added to Subscriptions"
          : `${kind === "income" ? "Income" : "Expense"} saved`
      );
      setModalOpen(false);
      void loadData();
    } catch (err: any) {
      toast.error("Couldn't save", err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Inline quick add ─────────────────────────────────────────────── */

  const handleQuickAdd = async () => {
    if (quickLoading) return;
    const accId: string = quickAccountId || accounts[0]?.id || "";
    const quickCurrency: string = accountMap.get(accId)?.currency || userCurrency || "GBP";
    const { errors: next, minor } = checkTransaction({
      amount: quickAmount,
      currency: quickCurrency,
      accountId: accId,
      accountExists: accountMap.has(accId),
      category: quickCategoryId ? categoryMap.get(quickCategoryId) : undefined,
      kind: quickKind,
      occurredOn: quickOccurredOn,
      note: quickNote,
    });
    setQuickErrors(next);
    if (hasErrors(next) || minor === null) {
      focusFirstError(next, (k) => `tx-quick-${CREATE_IDS[k] ?? k}`);
      return;
    }

    setQuickLoading(true);
    const minorUnits = minor;
    const finalAmountMinor = quickKind === "expense" ? -minorUnits : minorUnits;
    const clientId = crypto.randomUUID();

    try {
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          accountId: accId,
          categoryId: quickCategoryId || null,
          amountMinor: finalAmountMinor.toString(),
          currency: quickCurrency,
          occurredOn: quickOccurredOn,
          note: quickNote.trim() || undefined,
        }),
      });

      toast.success("Added", `${quickKind === "income" ? "+" : "−"}${money(minorUnits, quickCurrency)}`);
      setQuickNote("");
      setQuickAmount("");
      void loadData();
    } catch (err: any) {
      toast.error("Couldn't add", err.message);
    } finally {
      setQuickLoading(false);
    }
  };

  const changeQuickKind = (next: Kind) => {
    setQuickKind(next);
    setQuickErrors(without("categoryId"));
    const selected = categories.find((c) => c.id === quickCategoryId);
    if (selected && selected.kind !== next) setQuickCategoryId("");
  };

  /* ── Edit / delete ────────────────────────────────────────────────── */

  const startEdit = (tx: any) => {
    setEditingTx(tx);
    setEditOccurredOn(tx.occurredOn);
    setEditNote(tx.note || "");
    setEditCategoryId(tx.categoryId || "");
    setEditAccountId(tx.accountId);
    const cur: string = tx.currency || accountMap.get(tx.accountId)?.currency || userCurrency || "GBP";
    const abs = BigInt(tx.amountMinor) < 0n ? -BigInt(tx.amountMinor) : BigInt(tx.amountMinor);
    setEditAmount(minorToMajor(abs, cur).toFixed(currencyExponent(cur)));
    setEditErrors({});
  };

  const handleSaveEdit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const tx = editingTx;
    if (!tx || editSaving) return;

    const wasIncome = BigInt(tx.amountMinor) > 0n;
    const editCurrency: string = accountMap.get(editAccountId)?.currency || tx.currency || userCurrency || "GBP";
    const { errors: next, minor } = checkTransaction({
      amount: editAmount,
      currency: editCurrency,
      accountId: editAccountId,
      // An archived account isn't in the list, but its own transactions can still be edited.
      accountExists: accountMap.has(editAccountId) || editAccountId === tx.accountId,
      category: editCategoryId ? categoryMap.get(editCategoryId) : undefined,
      kind: wasIncome ? "income" : "expense",
      occurredOn: editOccurredOn,
      note: editNote,
    });
    setEditErrors(next);
    if (hasErrors(next) || minor === null) {
      focusFirstError(next, (k) => `tx-edit-${CREATE_IDS[k] ?? k}`);
      return;
    }

    const minorUnits = minor;
    const finalAmountMinor = wasIncome ? minorUnits : -minorUnits;

    setEditSaving(true);
    try {
      await fetchApi(`/v1/transactions/${tx.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          occurredOn: editOccurredOn,
          note: editNote.trim() || null,
          categoryId: editCategoryId || null,
          accountId: editAccountId,
          amountMinor: finalAmountMinor.toString(),
          currency: editCurrency,
        }),
      });

      toast.success("Transaction updated");
      setEditingTx(null);
      void loadData();
    } catch (err: any) {
      toast.error("Couldn't update", err.message);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this transaction? This can't be undone.")) return;

    try {
      await fetchApi(`/v1/transactions/${id}`, { method: "DELETE" });
      toast.show({ title: "Transaction deleted", color: "gray" });
      if (editingTx?.id === id) setEditingTx(null);
      void loadData();
    } catch (err: any) {
      toast.error("Couldn't delete", err.message);
    }
  };

  /* ── Derived UI bits ──────────────────────────────────────────────── */

  const changeKindFilter = (next: KindFilter) => {
    setFilterKind(next);
    if (next !== "all" && filterCategory !== "all" && categoryMap.get(filterCategory)?.kind !== next) {
      setFilterCategory("all");
    }
  };

  const hasFilters =
    !!search ||
    filterAccount !== "all" ||
    filterCategory !== "all" ||
    filterKind !== "all" ||
    datePreset !== "all" ||
    !!startDate ||
    !!endDate;
  const secondaryFilterCount =
    (filterAccount !== "all" ? 1 : 0) + (filterCategory !== "all" ? 1 : 0) + (datePreset !== "all" ? 1 : 0);

  const rangeHint = (() => {
    if (datePreset === "all") return null;
    if (datePreset === "custom") {
      if (customRangeErrors.start || customRangeErrors.end) return null;
      if (startDate || endDate) return `${shortDate(startDate) || "…"} – ${shortDate(endDate) || "…"}`;
      return "Pick a start and end date";
    }
    if (datePreset === "payday_cycle" && !currentPayPeriod?.startDate) return "No pay cycle set — showing everything";
    const { start, end } = getPresetDates(datePreset, currentPayPeriod);
    return start && end ? `${shortDate(start)} – ${shortDate(end)}` : null;
  })();

  const initialLoading = loading && transactions.length === 0;
  const remaining = transactions.length - visible.length;

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Transactions"
        description="Search, filter and tidy up everything you've logged."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/transactions/import">
                <Upload />
                Import statement
              </Link>
            </Button>
            <Button variant="outline" onClick={handleExportCSV}>
              <Download />
              Export CSV
            </Button>
            <Button onClick={openCreateModal} title="Ctrl/⌘ + N">
              <Plus />
              Add transaction
            </Button>
          </>
        }
      />

      {/* ── Filters ─────────────────────────────────────────────────── */}
      <Card data-tour="tx-filters" className="space-y-3 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2" role="search">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-3" />
              <Input
                ref={searchRef}
                type="search"
                placeholder="Search notes"
                aria-label="Search transactions by note"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-10"
              />
              {search ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-fg-3 hover:bg-surface-2 hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-surface-2 px-1.5 font-mono text-xs text-fg-3 sm:block">
                  /
                </kbd>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="relative md:hidden"
              aria-label="Show filters"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal />
              {secondaryFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-on-primary">
                  {secondaryFilterCount}
                </span>
              )}
            </Button>
          </form>

          <SegmentedControl
            value={filterKind}
            onChange={changeKindFilter}
            options={KIND_OPTIONS}
            layoutId="tx-kind"
            className="w-full justify-between sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
          />
        </div>

        <div className={cn("space-y-3", !filtersOpen && "hidden md:block")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select value={filterAccount} onValueChange={setFilterAccount}>
              <SelectTrigger aria-label="Filter by account">
                <SelectValue placeholder="All accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All accounts</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <CategorySelect
              categories={categories}
              value={filterCategory === "all" ? undefined : filterCategory}
              onChange={(val) => setFilterCategory(val || "all")}
              kindFilter={filterKind}
              clearLabel="All categories"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <SegmentedControl
                value={datePreset}
                onChange={setDatePreset}
                options={TIMEFRAMES}
                layoutId="tx-timeframe"
                size="sm"
              />
              {rangeHint && <span className="num text-xs text-fg-3">{rangeHint}</span>}
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="self-start sm:self-auto">
                <RotateCcw />
                Clear filters
              </Button>
            )}
          </div>

          {datePreset === "custom" && (
            <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
              <Field label="From" htmlFor="tx-from" error={customRangeErrors.start}>
                <Input
                  id="tx-from"
                  type="date"
                  value={startDate}
                  aria-invalid={!!customRangeErrors.start}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </Field>
              <Field label="To" htmlFor="tx-to" error={customRangeErrors.end}>
                <Input
                  id="tx-to"
                  type="date"
                  value={endDate}
                  aria-invalid={!!customRangeErrors.end}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </Field>
            </div>
          )}
        </div>
      </Card>

      {/* ── Category envelope (when filtering by one category) ─────── */}
      {activeCategoryBudgetInfo && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <CategoryAvatar
              iconKey={activeCategoryBudgetInfo.cat.iconKey}
              colour={activeCategoryBudgetInfo.cat.colour}
              size={40}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-semibold text-fg">{activeCategoryBudgetInfo.cat.name} budget</span>
                {activeCategoryBudgetInfo.allocatedMinor > 0n && (
                  <Badge variant={activeCategoryBudgetInfo.isOver ? "destructive" : "positive"}>
                    {activeCategoryBudgetInfo.isOver ? "Over budget" : "On track"}
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 text-[13px] text-fg-2">
                {activeCategoryBudgetInfo.allocatedMinor > 0n ? (
                  <>
                    <span className="num">{activeCategoryBudgetInfo.spentFormatted}</span> of{" "}
                    <span className="num">{activeCategoryBudgetInfo.allocatedFormatted}</span> spent this pay cycle
                  </>
                ) : (
                  <>
                    <span className="num">{activeCategoryBudgetInfo.spentFormatted}</span> spent this pay cycle · no budget
                    set
                  </>
                )}
              </p>
            </div>
            {activeCategoryBudgetInfo.allocatedMinor > 0n && (
              <div className="shrink-0 text-right">
                <p className="text-xs text-fg-3">{activeCategoryBudgetInfo.isOver ? "Over by" : "Left"}</p>
                <p
                  className={cn(
                    "num text-base font-semibold",
                    activeCategoryBudgetInfo.isOver ? "text-negative" : "text-fg"
                  )}
                >
                  {activeCategoryBudgetInfo.remainingFormatted}
                </p>
              </div>
            )}
          </div>
          {activeCategoryBudgetInfo.allocatedMinor > 0n && (
            <ProgressBar value={activeCategoryBudgetInfo.pct} className="mt-3" />
          )}
        </Card>
      )}

      {/* ── Summary ─────────────────────────────────────────────────── */}
      <div className="space-y-3">
        {/* Smaller figures on phones so 5-figure totals aren't truncated in the half-width cards. */}
        <div className="grid grid-cols-2 gap-3 max-sm:[&_.num.truncate]:text-lg sm:grid-cols-3 sm:gap-4">
          <StatCard
            label="Income"
            icon={ArrowDownLeft}
            tone="positive"
            loading={initialLoading}
            value={`+${stats.incomeFormatted}`}
            hint={`${stats.incomeCount} payment${stats.incomeCount === 1 ? "" : "s"}`}
          />
          <StatCard
            label="Spending"
            icon={ArrowUpRight}
            tone="neutral"
            loading={initialLoading}
            value={stats.expenseFormatted}
            hint={`${stats.expenseCount} expense${stats.expenseCount === 1 ? "" : "s"} · avg ${stats.avgExpenseFormatted}`}
          />
          <StatCard
            label="Net"
            icon={stats.netMinor < 0n ? Wallet : TrendingUp}
            tone={stats.netMinor < 0n ? "negative" : "positive"}
            colorValue
            loading={initialLoading}
            value={`${stats.netMinor > 0n ? "+" : stats.netMinor < 0n ? "−" : ""}${stats.netFormatted}`}
            hint={`${transactions.length} transaction${transactions.length === 1 ? "" : "s"} in view`}
            className="col-span-2 sm:col-span-1"
          />
        </div>

        {stats.categoryBreakdown.length > 0 && (
          <div className="rounded-card border border-line bg-surface px-4 py-3 shadow-card">
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
              {stats.categoryBreakdown.map((item) => (
                <div
                  key={item.catId}
                  style={{ width: `${Math.max(item.pct, 1.5)}%`, backgroundColor: item.colour }}
                  title={`${item.name}: ${item.amountFormatted} (${item.pct.toFixed(1)}%)`}
                  className="h-full"
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
              {stats.categoryBreakdown.slice(0, 4).map((item) => (
                <button
                  key={item.catId}
                  type="button"
                  disabled={item.catId === "__none"}
                  onClick={() => setFilterCategory(item.catId)}
                  className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs text-fg-2 transition-colors enabled:hover:text-fg"
                  title={item.catId === "__none" ? undefined : `Show only ${item.name}`}
                >
                  <CategoryAvatar iconKey={item.iconKey} colour={item.colour} size={20} variant="soft" shape="circle" />
                  <span className="max-w-[11rem] truncate">{item.name}</span>
                  <span className="num shrink-0 text-fg-3">{Math.round(item.pct)}%</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Inline quick add (desktop) ──────────────────────────────── */}
      <Card className="hidden p-4 md:block">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleQuickAdd();
          }}
          noValidate
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-fg">Quick add</h2>
              <p className="text-[13px] text-fg-2">Press Enter to save.</p>
            </div>
            <SegmentedControl
              value={quickKind}
              onChange={changeQuickKind}
              layoutId="tx-quick-kind"
              size="sm"
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 items-center gap-2 lg:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,13rem)_minmax(0,10rem)_8rem_auto]">
            <Input
              id="tx-quick-date"
              type="date"
              aria-label="Date"
              value={quickOccurredOn}
              aria-invalid={!!quickErrors.occurredOn}
              onChange={(e) => {
                setQuickOccurredOn(e.target.value);
                setQuickErrors(without("occurredOn"));
              }}
            />
            <Input
              id="tx-quick-note"
              placeholder="Note"
              aria-label="Note"
              value={quickNote}
              maxLength={NOTE_MAX}
              aria-invalid={!!quickErrors.note}
              onChange={(e) => {
                setQuickNote(e.target.value);
                setQuickErrors(without("note"));
              }}
            />
            <CategorySelect
              id="tx-quick-category"
              categories={categories}
              value={quickCategoryId}
              onChange={(v) => {
                setQuickCategoryId(v);
                setQuickErrors(without("categoryId"));
              }}
              kindFilter={quickKind}
              placeholder="Category"
            />
            <Select
              value={quickAccountId || accounts[0]?.id || ""}
              onValueChange={(v) => {
                if (!v) return;
                setQuickAccountId(v);
                setQuickErrors((prev) => ({ ...prev, accountId: undefined, amount: undefined }));
              }}
            >
              <SelectTrigger id="tx-quick-account" aria-label="Account" aria-invalid={!!quickErrors.accountId}>
                <SelectValue placeholder="Account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <AmountInput
              id="tx-quick-amount"
              value={quickAmount}
              onChange={(v) => {
                setQuickAmount(v);
                setQuickErrors(without("amount"));
              }}
              currency={accountMap.get(quickAccountId || accounts[0]?.id)?.currency || userCurrency}
              currencySymbol={getCurrencyInfo(accountMap.get(quickAccountId || accounts[0]?.id)?.currency || userCurrency || "GBP").symbol}
              invalid={!!quickErrors.amount}
              aria-label="Amount"
              toneClassName={quickKind === "income" ? "text-positive" : undefined}
            />
            <Button type="submit" disabled={quickLoading}>
              <Plus />
              {quickLoading ? "Adding…" : "Add"}
            </Button>
          </div>
          {hasErrors(quickErrors) && (
            <ul className="space-y-0.5 text-xs text-negative" aria-live="polite">
              {(Object.keys(CREATE_IDS) as string[])
                .filter((k) => quickErrors[k])
                .map((k) => (
                  <li key={k}>
                    <label htmlFor={`tx-quick-${CREATE_IDS[k]}`} className="cursor-pointer">
                      {QUICK_LABELS[k]}: {quickErrors[k]}
                    </label>
                  </li>
                ))}
            </ul>
          )}
        </form>
      </Card>

      {/* ── Ledger ──────────────────────────────────────────────────── */}
      <Card data-tour="tx-list" className="overflow-hidden p-0 sm:p-0">
        {initialLoading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 3 }).map((_, g) => (
              <div key={g}>
                <div className="flex items-center justify-between bg-surface-2/50 px-4 py-2.5">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
                {Array.from({ length: 3 }).map((__, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <Skeleton className="size-9 rounded-xl" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-2/5" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={hasFilters ? "No matching transactions" : "No transactions yet"}
            description={
              hasFilters
                ? "Try a different search or clear the filters."
                : "Log your first income or expense to start building your ledger."
            }
            action={
              hasFilters ? (
                <Button variant="outline" onClick={resetFilters}>
                  <RotateCcw />
                  Clear filters
                </Button>
              ) : (
                <Button onClick={openCreateModal}>
                  <Plus />
                  Add transaction
                </Button>
              )
            }
          />
        ) : (
          <div className={cn("stagger transition-opacity", loading && "opacity-60")}>
            {dayGroups.map((group) => (
              <section key={group.date} aria-label={dayLabel(group.date)}>
                <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/50 px-4 py-2">
                  <h3 className="text-[13px] font-medium text-fg-2">{dayLabel(group.date)}</h3>
                  <span
                    className={cn("num text-xs font-medium", group.netMinor > 0n ? "text-positive" : "text-fg-3")}
                  >
                    {group.netMinor > 0n ? "+" : group.netMinor < 0n ? "−" : ""}
                    {money(group.netMinor < 0n ? -group.netMinor : group.netMinor)}
                  </span>
                </div>
                <ul className="divide-y divide-line border-b border-line">
                  {group.items.map((tx) => {
                    const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : null;
                    const parent = cat?.parentId ? categoryMap.get(cat.parentId) : null;
                    const acc = accountMap.get(tx.accountId);
                    const amt = BigInt(tx.amountMinor);
                    const isIncome = amt > 0n;
                    const abs = money(isIncome ? amt : -amt, tx.currency);
                    const catLabel = cat ? (parent ? `${parent.name} › ${cat.name}` : cat.name) : "Uncategorised";

                    return (
                      <li key={tx.id} className="group relative flex items-center">
                        <button
                          type="button"
                          onClick={() => startEdit(tx)}
                          className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60 focus-visible:bg-surface-2/60 focus-visible:outline-none md:pr-14"
                          aria-label={`Edit ${tx.note || cat?.name || "transaction"}, ${isIncome ? "+" : "−"}${abs}`}
                        >
                          {cat ? (
                            <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={36} />
                          ) : (
                            <span
                              className={cn(
                                "grid size-9 shrink-0 place-items-center rounded-[11px]",
                                isIncome ? "bg-positive-subtle text-positive" : "bg-surface-2 text-fg-2"
                              )}
                            >
                              {isIncome ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-fg">
                              {tx.note || cat?.name || (isIncome ? "Income" : "Expense")}
                            </span>
                            <span className="block truncate text-xs text-fg-3">
                              {catLabel}
                              {acc?.name ? ` · ${acc.name}` : ""}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "num shrink-0 text-sm font-medium",
                              isIncome ? "text-positive" : "text-fg"
                            )}
                          >
                            {isIncome ? "+" : "−"}
                            {abs}
                          </span>
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Delete transaction"
                          onClick={() => void handleDelete(tx.id)}
                          className="absolute right-3 hidden text-fg-3 opacity-0 transition-opacity hover:text-negative focus-visible:opacity-100 group-hover:opacity-100 md:inline-flex"
                        >
                          <Trash2 />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}

            <div className="flex flex-col items-center gap-2 px-4 py-4 text-center">
              <p className="text-xs text-fg-3">
                Showing <span className="num">{visible.length}</span> of <span className="num">{transactions.length}</span>
                {serverTotal > FETCH_LIMIT && " (latest 5,000 — narrow the dates to see older ones)"}
              </p>
              {remaining > 0 && (
                <Button variant="outline" size="sm" onClick={() => setVisibleCount((n) => n + PAGE_SIZE * 2)}>
                  Show more
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* ── Create dialog ───────────────────────────────────────────── */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add transaction</DialogTitle>
            <DialogDescription>Log a one-off payment, or make it repeat.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTransaction} noValidate className="min-w-0 space-y-4">
            <div className="flex justify-center">
              <SegmentedControl
                value={kind}
                onChange={changeCreateKind}
                layoutId="tx-create-kind"
                options={[
                  { value: "expense", label: "Expense", icon: ArrowUpRight },
                  { value: "income", label: "Income", icon: ArrowDownLeft },
                ]}
              />
            </div>

            <AmountInput
              id="tx-create-amount"
              size="xl"
              value={amount}
              onChange={(v) => {
                setAmount(v);
                setCreateErrors(without("amount"));
              }}
              currency={accountMap.get(accountId)?.currency || userCurrency}
              currencySymbol={getCurrencyInfo(accountMap.get(accountId)?.currency || userCurrency || "GBP").symbol}
              error={createErrors.amount}
              autoFocus
              quickPills
              aria-label={`${kind === "expense" ? "Expense" : "Income"} amount`}
              toneClassName={kind === "income" ? "text-positive" : undefined}
            />

            <Field label="Category" htmlFor="tx-create-category" error={createErrors.categoryId}>
              <CategorySelect
                invalid={!!createErrors.categoryId}
                id="tx-create-category"
                categories={categories}
                value={categoryId}
                onChange={(v) => {
                  setCategoryId(v);
                  setCreateErrors(without("categoryId"));
                }}
                kindFilter={kind}
                placeholder={`Choose ${kind === "expense" ? "an expense" : "an income"} category`}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Account" htmlFor="tx-create-account" error={createErrors.accountId}>
                <Select
                  value={accountId}
                  onValueChange={(v) => {
                    if (!v) return;
                    setAccountId(v);
                    setCreateErrors((prev) => ({ ...prev, accountId: undefined, amount: undefined }));
                  }}
                >
                  <SelectTrigger id="tx-create-account" aria-invalid={!!createErrors.accountId}>
                    <SelectValue placeholder="Choose account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Date" htmlFor="tx-create-date" error={createErrors.occurredOn}>
                <Input
                  id="tx-create-date"
                  type="date"
                  value={occurredOn}
                  aria-invalid={!!createErrors.occurredOn}
                  onChange={(e) => {
                    setOccurredOn(e.target.value);
                    setCreateErrors(without("occurredOn"));
                  }}
                />
              </Field>
            </div>

            <Field label="Note" htmlFor="tx-create-note" error={createErrors.note}>
              <Input
                id="tx-create-note"
                placeholder={kind === "expense" ? "e.g. Groceries, Rent" : "e.g. Salary"}
                value={note}
                maxLength={NOTE_MAX}
                aria-invalid={!!createErrors.note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setCreateErrors(without("note"));
                }}
              />
            </Field>

            {kind === "expense" && (
            <div className="space-y-3 rounded-xl border border-line bg-surface-2/50 p-3">
              <label className="flex items-center justify-between gap-3">
                <span>
                  <span className="block text-sm font-medium text-fg">Repeat this expense</span>
                  <span className="block text-xs text-fg-3">Also adds it to your recurring bills.</span>
                </span>
                <Switch checked={isRecurring} onCheckedChange={setIsRecurring} aria-label="Repeat this transaction" />
              </label>
              {isRecurring && (
                <Select value={frequency} onValueChange={(v) => v && setFrequency(v)}>
                  <SelectTrigger aria-label="How often">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Every week</SelectItem>
                    <SelectItem value="monthly">Every month</SelectItem>
                    <SelectItem value="yearly">Every year</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit dialog ─────────────────────────────────────────────── */}
      <Dialog open={!!editingTx} onOpenChange={(o) => !o && setEditingTx(null)}>
        <DialogContent className="sm:max-w-md">
          {editingTx &&
            (() => {
              const editIsIncome = BigInt(editingTx.amountMinor) > 0n;
              const editCurrencyCode: string =
                accountMap.get(editAccountId)?.currency || editingTx.currency || userCurrency || "GBP";
              return (
                <>
                  <DialogHeader>
                    <DialogTitle>Edit {editIsIncome ? "income" : "expense"}</DialogTitle>
                    <DialogDescription>
                      {(() => {
                        const label = dayLabel(editingTx.occurredOn);
                        return label === "Today" || label === "Yesterday" ? `Logged ${label.toLowerCase()}.` : `Logged on ${label}.`;
                      })()}
                    </DialogDescription>
                  </DialogHeader>

                  <form onSubmit={handleSaveEdit} noValidate className="min-w-0 space-y-4">
                    <AmountInput
                      id="tx-edit-amount"
                      size="xl"
                      value={editAmount}
                      onChange={(v) => {
                        setEditAmount(v);
                        setEditErrors(without("amount"));
                      }}
                      currency={editCurrencyCode}
                      currencySymbol={getCurrencyInfo(editCurrencyCode).symbol}
                      error={editErrors.amount}
                      aria-label="Amount"
                      toneClassName={editIsIncome ? "text-positive" : undefined}
                    />

                    <Field label="Category" htmlFor="tx-edit-category" error={editErrors.categoryId}>
                      <CategorySelect
                        invalid={!!editErrors.categoryId}
                        id="tx-edit-category"
                        categories={categories}
                        value={editCategoryId}
                        onChange={(v) => {
                          setEditCategoryId(v);
                          setEditErrors(without("categoryId"));
                        }}
                        kindFilter={editIsIncome ? "income" : "expense"}
                        placeholder="Uncategorised"
                      />
                    </Field>

                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Account" htmlFor="tx-edit-account" error={editErrors.accountId}>
                        <Select
                          value={editAccountId}
                          onValueChange={(v) => {
                            if (!v) return;
                            setEditAccountId(v);
                            setEditErrors((prev) => ({ ...prev, accountId: undefined, amount: undefined }));
                          }}
                        >
                          <SelectTrigger id="tx-edit-account" aria-invalid={!!editErrors.accountId}>
                            <SelectValue placeholder="Account" />
                          </SelectTrigger>
                          <SelectContent>
                            {accounts.map((a) => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field label="Date" htmlFor="tx-edit-date" error={editErrors.occurredOn}>
                        <Input
                          id="tx-edit-date"
                          type="date"
                          value={editOccurredOn}
                          aria-invalid={!!editErrors.occurredOn}
                          onChange={(e) => {
                            setEditOccurredOn(e.target.value);
                            setEditErrors(without("occurredOn"));
                          }}
                        />
                      </Field>
                    </div>

                    <Field label="Note" htmlFor="tx-edit-note" error={editErrors.note}>
                      <Input
                        id="tx-edit-note"
                        value={editNote}
                        maxLength={NOTE_MAX}
                        aria-invalid={!!editErrors.note}
                        onChange={(e) => {
                          setEditNote(e.target.value);
                          setEditErrors(without("note"));
                        }}
                      />
                    </Field>

                    <DialogFooter>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void handleDelete(editingTx.id)}
                        className="text-negative hover:bg-negative-subtle hover:text-negative sm:mr-auto"
                      >
                        <Trash2 />
                        Delete
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setEditingTx(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={editSaving}>
                        {editSaving ? "Saving…" : "Save changes"}
                      </Button>
                    </DialogFooter>
                  </form>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
