"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits, toMinorUnits } from "@ledger/core";
import { toast } from "@/lib/toast";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { CategorySelect } from "@/components/CategorySelect";
import { AmountInput } from "@/components/AmountInput";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Search,
  Filter,
  Trash2,
  Pencil,
  Check,
  X,
  Zap,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  CornerDownRight,
  Calendar,
  RotateCcw,
  Sparkles,
  Download,
  TrendingUp,
  TrendingDown,
  PieChart,
  FileSpreadsheet,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";

const getPresetDates = (preset: string, period: any) => {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();

  if (preset === "payday_cycle" && period?.startDate && period?.endDate) {
    return { start: period.startDate, end: period.endDate };
  }
  if (preset === "this_month") {
    const start = new Date(year, month, 1).toISOString().split("T")[0]!;
    const end = new Date(year, month + 1, 0).toISOString().split("T")[0]!;
    return { start, end };
  }
  if (preset === "last_30_days") {
    const startObj = new Date(today);
    startObj.setDate(startObj.getDate() - 30);
    const start = startObj.toISOString().split("T")[0]!;
    const end = today.toISOString().split("T")[0]!;
    return { start, end };
  }
  if (preset === "this_quarter") {
    const qMonth = Math.floor(month / 3) * 3;
    const start = new Date(year, qMonth, 1).toISOString().split("T")[0]!;
    const end = new Date(year, qMonth + 3, 0).toISOString().split("T")[0]!;
    return { start, end };
  }
  if (preset === "this_year") {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    return { start, end };
  }
  return { start: "", end: "" };
};

export default function TransactionsPage() {
  const { currency: userCurrency, symbol } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [currentPayPeriod, setCurrentPayPeriod] = useState<any | null>(null);

  // Expanded Filters
  const [search, setSearch] = useState("");
  const [filterAccount, setFilterAccount] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterKind, setFilterKind] = useState<"all" | "expense" | "income">("all");
  const [datePreset, setDatePreset] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const limit = 20;

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [accountId, setAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState<number | string>(0);
  const [occurredOn, setOccurredOn] = useState(new Date().toISOString().split("T")[0]!);
  const [note, setNote] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<string>("monthly");

  // Inline Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editOccurredOn, setEditOccurredOn] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<string>("");
  const [editAccountId, setEditAccountId] = useState<string>("");
  const [editAmount, setEditAmount] = useState<number | string>(0);

  // Inline Quick Add State
  const [quickKind, setQuickKind] = useState<"expense" | "income">("expense");
  const [quickOccurredOn, setQuickOccurredOn] = useState(new Date().toISOString().split("T")[0]!);
  const [quickNote, setQuickNote] = useState("");
  const [quickCategoryId, setQuickCategoryId] = useState<string>("");
  const [quickAccountId, setQuickAccountId] = useState<string>("");
  const [quickAmount, setQuickAmount] = useState<number | string>(0);
  const [quickLoading, setQuickLoading] = useState(false);

  // Budget envelope health state
  const [budgetAllocationsMap, setBudgetAllocationsMap] = useState<Record<string, bigint>>({});
  const [categorySpentMap, setCategorySpentMap] = useState<Record<string, bigint>>({});

  const loadData = async () => {
    setLoading(true);
    try {
      const [accRes, catRes, periodRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/accounts"),
        fetchApi<{ data: any[] }>("/v1/categories"),
        fetchApi<{ data: any }>("/v1/budget/periods/current"),
      ]);
      setAccounts(accRes.data ?? []);
      setCategories(catRes.data ?? []);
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
            spentMap[tx.categoryId] = (spentMap[tx.categoryId] || 0n) + (-amt);
          }
        });
        setCategorySpentMap(spentMap);
      }

      let effectiveStart = startDate;
      let effectiveEnd = endDate;

      if (datePreset !== "custom" && datePreset !== "all") {
        const computed = getPresetDates(datePreset, period);
        effectiveStart = computed.start;
        effectiveEnd = computed.end;
      }

      let url = `/v1/transactions?limit=${limit}&offset=${(page - 1) * limit}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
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
      setTotalCount(txRes.meta?.total ?? 0);
    } catch (err) {
      console.error("Failed to load transactions:", err);
    } finally {
      setLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setFilterAccount("all");
    setFilterCategory("all");
    setFilterKind("all");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  useEffect(() => {
    loadData();
  }, [page, filterAccount, filterCategory, filterKind, datePreset, startDate, endDate]);

  // Keyboard shortcut Ctrl+N
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        openCreateModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [accounts]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const getCategoryOptions = useCallback(
    (targetKind: "expense" | "income") => {
      const filtered = categories.filter((c) => c.kind === targetKind);
      const parents = filtered.filter((c) => !c.parentId);
      const subMap = new Map<string, any[]>();

      filtered.forEach((c) => {
        if (c.parentId) {
          const arr = subMap.get(c.parentId) || [];
          arr.push(c);
          subMap.set(c.parentId, arr);
        }
      });

      const options: { value: string; label: string; cat: any }[] = [];

      parents.forEach((parent) => {
        options.push({ value: parent.id, label: parent.name, cat: parent });
        const subs = subMap.get(parent.id) || [];
        subs.forEach((sub) => {
          options.push({ value: sub.id, label: `↳ ${sub.name} (${parent.name})`, cat: sub });
        });
      });

      return options;
    },
    [categories]
  );

  const modalCategoryOptions = useMemo(() => getCategoryOptions(kind), [getCategoryOptions, kind]);
  const quickCategoryOptions = useMemo(() => getCategoryOptions(quickKind), [getCategoryOptions, quickKind]);

  // Executive KPI Summary & Category Breakdown Calculation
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

        if (tx.categoryId) {
          const prev = categoryTotals.get(tx.categoryId) || 0n;
          categoryTotals.set(tx.categoryId, prev + absAmt);
        }
      }
    });

    const netMinor = incomeMinor - expenseMinor;
    const incomeMoney = fromMinorUnits(incomeMinor, userCurrency);
    const expenseMoney = fromMinorUnits(expenseMinor, userCurrency);
    const netMoney = fromMinorUnits(netMinor, userCurrency);

    const incomeFormatted = format(incomeMoney);
    const expenseFormatted = format(expenseMoney);
    const netFormatted = format(netMoney);

    const avgExpenseMoney = expenseCount > 0 ? fromMinorUnits(expenseMinor / BigInt(expenseCount), userCurrency) : null;
    const avgExpenseFormatted = avgExpenseMoney ? format(avgExpenseMoney) : "—";

    const expNum = Number(toMinorUnits(expenseMoney));
    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([catId, totalMinor]) => {
        const cat = categoryMap.get(catId);
        const money = fromMinorUnits(totalMinor, userCurrency);
        const amtNum = Number(totalMinor);
        const pct = expNum > 0 ? (amtNum / expNum) * 100 : 0;
        return {
          catId,
          name: cat?.name ?? "Uncategorized",
          colour: cat?.colour ?? "#94A3B8",
          iconKey: cat?.iconKey ?? "IconTag",
          amountFormatted: format(money),
          amountNum: amtNum,
          pct,
        };
      })
      .sort((a, b) => b.amountNum - a.amountNum);

    return {
      netFormatted,
      netMinor,
      incomeFormatted,
      expenseFormatted,
      incomeCount,
      expenseCount,
      totalCount: transactions.length,
      avgExpenseFormatted,
      categoryBreakdown,
    };
  }, [transactions, userCurrency, categoryMap]);

  // Active Category Budget Envelope Status Memo
  const activeCategoryBudgetInfo = useMemo(() => {
    if (!filterCategory || filterCategory === "all") return null;
    const cat = categoryMap.get(filterCategory);
    if (!cat) return null;

    const allocatedMinor = budgetAllocationsMap[filterCategory] || 0n;
    const spentMinor = categorySpentMap[filterCategory] || 0n;
    const remainingMinor = allocatedMinor - spentMinor;

    const allocatedFormatted = format(fromMinorUnits(allocatedMinor, userCurrency));
    const spentFormatted = format(fromMinorUnits(spentMinor, userCurrency));
    const absRemainingMinor = remainingMinor < 0n ? -remainingMinor : remainingMinor;
    const remainingFormatted = format(fromMinorUnits(absRemainingMinor, userCurrency));

    const pct = allocatedMinor > 0n ? Number((spentMinor * 100n) / allocatedMinor) : (spentMinor > 0n ? 100 : 0);
    const isOver = spentMinor > allocatedMinor;

    return {
      cat,
      allocatedFormatted,
      spentFormatted,
      remainingFormatted,
      pct,
      isOver,
      remainingMinor,
    };
  }, [filterCategory, categoryMap, budgetAllocationsMap, categorySpentMap, userCurrency]);

  // CSV Export
  const handleExportCSV = () => {
    if (transactions.length === 0) {
      toast.show({ title: "Export Warning", message: "No transactions available in current view to export", color: "amber" });
      return;
    }

    const headers = ["ID", "Date", "Note/Memo", "Kind", "Category", "Account", `Amount (${userCurrency})`];
    const rows = transactions.map((tx) => {
      const cat = categoryMap.get(tx.categoryId)?.name || "Uncategorized";
      const acc = accountMap.get(tx.accountId)?.name || "Default Account";
      const isIncome = BigInt(tx.amountMinor) > 0n;
      const amtNum = Number(toMinorUnits(fromMinorUnits(BigInt(tx.amountMinor), userCurrency))) / 100;

      return [
        tx.id,
        tx.occurredOn,
        `"${(tx.note || "").replace(/"/g, '""')}"`,
        isIncome ? "Income" : "Expense",
        `"${cat.replace(/"/g, '""')}"`,
        `"${acc.replace(/"/g, '""')}"`,
        amtNum.toFixed(2),
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `ledger_transactions_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.show({ title: "CSV Exported!", message: `Downloaded ${transactions.length} transaction entries to CSV`, color: "teal" });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const openCreateModal = () => {
    setAccountId(accounts[0]?.id ?? "");
    setCategoryId("");
    setKind("expense");
    setAmount(0);
    setOccurredOn(new Date().toISOString().split("T")[0]!);
    setNote("");
    setIsRecurring(false);
    setFrequency("monthly");
    setModalOpen(true);
  };

  const handleSaveTransaction = async () => {
    if (!accountId) {
      toast.show({ title: "Validation Error", message: "Please select an account", color: "red" });
      return;
    }
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.show({ title: "Validation Error", message: "Amount must be greater than zero", color: "red" });
      return;
    }

    const minorUnits = BigInt(Math.round(numAmount * 100));
    const finalAmountMinor = kind === "expense" ? -minorUnits : minorUnits;
    const clientId = crypto.randomUUID();

    try {
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          accountId,
          categoryId: categoryId || null,
          amountMinor: finalAmountMinor.toString(),
          currency: userCurrency || "GBP",
          occurredOn,
          note: note.trim() || undefined,
        }),
      });

      if (isRecurring) {
        await fetchApi("/v1/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            name: `${note.trim() || (kind === "income" ? "Recurring Income" : "Recurring Expense")}`,
            amountMinor: minorUnits.toString(),
            frequency: frequency,
            billingDay: new Date(occurredOn).getDate() || 1,
            autoLog: true,
          }),
        });
      }

      toast.show({
        title: "Transaction Logged",
        message: isRecurring ? `Saved as recurring ${kind}!` : "Transaction saved successfully",
        color: "teal",
      });
      setModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleQuickAdd = async () => {
    const accId = quickAccountId || accounts[0]?.id;
    if (!accId) {
      toast.show({ title: "Validation Error", message: "Please select an account", color: "red" });
      return;
    }
    const numAmount = Number(quickAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.show({ title: "Validation Error", message: "Please enter a valid positive amount", color: "red" });
      return;
    }

    setQuickLoading(true);
    const minorUnits = BigInt(Math.round(numAmount * 100));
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
          currency: userCurrency || "GBP",
          occurredOn: quickOccurredOn,
          note: quickNote.trim() || undefined,
        }),
      });

      toast.show({ title: "Quick Transaction Added", message: "Logged to ledger", color: "teal" });
      setQuickNote("");
      setQuickAmount(0);
      loadData();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    } finally {
      setQuickLoading(false);
    }
  };

  const startEdit = (tx: any) => {
    setEditingId(tx.id);
    setEditOccurredOn(tx.occurredOn);
    setEditNote(tx.note || "");
    setEditCategoryId(tx.categoryId || "");
    setEditAccountId(tx.accountId);
    const absVal = Math.abs(Number(tx.amountMinor) / 100);
    setEditAmount(absVal);
  };

  const handleSaveEdit = async (tx: any) => {
    const numAmount = Number(editAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.show({ title: "Validation Error", message: "Amount must be greater than zero", color: "red" });
      return;
    }

    const wasIncome = BigInt(tx.amountMinor) > 0n;
    const minorUnits = BigInt(Math.round(numAmount * 100));
    const finalAmountMinor = wasIncome ? minorUnits : -minorUnits;

    try {
      await fetchApi(`/v1/transactions/${tx.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          occurredOn: editOccurredOn,
          note: editNote.trim() || null,
          categoryId: editCategoryId || null,
          accountId: editAccountId,
          amountMinor: finalAmountMinor.toString(),
        }),
      });

      toast.show({ title: "Updated", message: "Transaction updated", color: "teal" });
      setEditingId(null);
      loadData();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transaction?")) return;

    try {
      await fetchApi(`/v1/transactions/${id}`, { method: "DELETE" });
      toast.show({ title: "Deleted", message: "Transaction deleted", color: "gray" });
      loadData();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Transaction Ledger</h1>
            <Badge variant="outline" className="hidden sm:inline-flex">Ctrl+N Quick Log</Badge>
          </div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
            Log, filter, inline-edit, and audit income and expense transactions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCSV}
            className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4 mr-1.5 text-emerald-600 dark:text-emerald-400" />
            <span>Export CSV</span>
          </Button>

          <Button type="button" onClick={openCreateModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Log Transaction</span>
          </Button>
        </div>
      </div>

      {/* Primary Income / Expense Workspace Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full sm:w-auto self-start shadow-xs">
        <button
          type="button"
          onClick={() => {
            setFilterKind("all");
            setFilterCategory("all");
            setPage(1);
          }}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            filterKind === "all"
              ? "bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm border border-slate-200/80 dark:border-slate-700"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
          }`}
        >
          <Receipt className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>All Transactions</span>
          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
            {stats.totalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterKind("expense");
            if (filterCategory !== "all" && categoryMap.get(filterCategory)?.kind === "income") {
              setFilterCategory("all");
            }
            setPage(1);
          }}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            filterKind === "expense"
              ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
              : "text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          }`}
        >
          <ArrowUpRight className="w-4 h-4 text-rose-200" />
          <span>Expenses (−)</span>
          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${filterKind === "expense" ? "bg-rose-600 text-white" : "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"}`}>
            {stats.expenseCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterKind("income");
            if (filterCategory !== "all" && categoryMap.get(filterCategory)?.kind === "expense") {
              setFilterCategory("all");
            }
            setPage(1);
          }}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            filterKind === "income"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
          }`}
        >
          <ArrowDownLeft className="w-4 h-4 text-emerald-200" />
          <span>Income (+)</span>
          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${filterKind === "income" ? "bg-emerald-700 text-white" : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"}`}>
            {stats.incomeCount}
          </span>
        </button>
      </div>

      {/* Executive Overview & Total Amount KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Net Transaction Amount */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Net Amount</span>
            <div className={`px-2 py-1 rounded-lg text-xs font-black flex items-center gap-1 ${stats.netMinor >= 0n ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
              {stats.netMinor >= 0n ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              <span>{stats.netMinor >= 0n ? "Inflow" : "Outflow"}</span>
            </div>
          </div>
          <div className="mt-3">
            <p className={`text-2xl lg:text-3xl font-black tracking-tight ${stats.netMinor >= 0n ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {stats.netFormatted}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Net balance across {stats.totalCount} filtered {stats.totalCount === 1 ? "entry" : "entries"}
            </p>
          </div>
        </Card>

        {/* Card 2: Total Income Card */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Inflow (+)</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              +{stats.incomeFormatted}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {stats.incomeCount} income {stats.incomeCount === 1 ? "deposit" : "deposits"} logged
            </p>
          </div>
        </Card>

        {/* Card 3: Total Expenses Card */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Outflow (−)</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-black">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              -{stats.expenseFormatted}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Avg {stats.avgExpenseFormatted} across {stats.expenseCount} {stats.expenseCount === 1 ? "expense" : "expenses"}
            </p>
          </div>
        </Card>

        {/* Card 4: Spending Allocation Progress Bar */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Spending Breakdown</span>
            <PieChart className="w-4 h-4 text-emerald-500" />
          </div>

          <div className="my-2 space-y-2">
            {/* Visual Stacked Spending Allocation Bar */}
            <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {stats.categoryBreakdown.length === 0 ? (
                <div className="w-full bg-slate-200 dark:bg-slate-700" />
              ) : (
                stats.categoryBreakdown.map((item) => (
                  <div
                    key={item.catId}
                    style={{ width: `${Math.max(item.pct, 3)}%`, backgroundColor: item.colour }}
                    title={`${item.name}: ${item.amountFormatted} (${item.pct.toFixed(1)}%)`}
                    className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                  />
                ))
              )}
            </div>

            {/* Top Categories Badges */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {stats.categoryBreakdown.slice(0, 3).map((item) => (
                <span
                  key={item.catId}
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.colour }} />
                  <span>{item.name}</span>
                  <span className="text-slate-400">({item.pct.toFixed(0)}%)</span>
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Enhanced Multi-Filter Workspace */}
      <Card className="p-5 bg-white/95 border-slate-200 space-y-4">
        {/* Top Row: Search + Primary Dropdowns */}
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="relative sm:col-span-4">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <Input
              placeholder="Search by note, memo, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="sm:col-span-2">
            <Select value={filterKind} onValueChange={(val: any) => { setFilterKind(val); setPage(1); }}>
              <SelectTrigger>
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="expense">Expenses (−)</SelectItem>
                <SelectItem value="income">Income (+)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-3">
            <Select value={filterAccount} onValueChange={(val) => { setFilterAccount(val); setPage(1); }}>
              <SelectTrigger>
                <SelectValue placeholder="All Accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Accounts</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-3">
            <CategorySelect
              categories={categories}
              value={filterCategory === "all" ? undefined : filterCategory}
              onChange={(val) => {
                setFilterCategory(val || "all");
                setPage(1);
              }}
              kindFilter={filterKind as any}
              placeholder="All Categories & Subcategories"
            />
          </div>
        </form>

        {/* Selected Category Envelope Health Banner */}
        {activeCategoryBudgetInfo && (
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
            activeCategoryBudgetInfo.isOver
              ? "bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
          }`}>
            <div className="flex items-center gap-3">
              <CategoryAvatar iconKey={activeCategoryBudgetInfo.cat.iconKey} colour={activeCategoryBudgetInfo.cat.colour} size={38} radius="md" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white">{activeCategoryBudgetInfo.cat.name} Budget Envelope</span>
                  <Badge variant="outline" className={`text-[10px] font-bold ${activeCategoryBudgetInfo.isOver ? "bg-rose-500/20 text-rose-600 border-rose-500/30" : "bg-emerald-500/20 text-emerald-600 border-emerald-500/30"}`}>
                    {activeCategoryBudgetInfo.isOver ? "⚠️ OVER BUDGET" : "ON TRACK"}
                  </Badge>
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 block">
                  Spent {activeCategoryBudgetInfo.spentFormatted} of {activeCategoryBudgetInfo.allocatedFormatted} allocated ({activeCategoryBudgetInfo.pct}% envelope usage)
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Remaining Envelope Balance</span>
              <span className={`text-lg font-black ${activeCategoryBudgetInfo.isOver ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                {activeCategoryBudgetInfo.isOver ? `-${activeCategoryBudgetInfo.remainingFormatted}` : activeCategoryBudgetInfo.remainingFormatted}
              </span>
            </div>
          </div>
        )}

        {/* Date Filter Pills & Options */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 wrap flex-wrap">
            <span className="text-xs font-bold text-slate-400 mr-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Timeframe:</span>
            </span>

            {/* Current Payday Cycle Preset Pill */}
            <button
              type="button"
              onClick={() => { setDatePreset("payday_cycle"); setPage(1); }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                datePreset === "payday_cycle"
                  ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 ring-2 ring-emerald-600/30"
                  : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Current Pay Cycle</span>
              {currentPayPeriod?.startDate && (
                <span className="text-[10px] opacity-90 font-semibold bg-emerald-700/50 px-1.5 py-0.5 rounded-md">
                  {currentPayPeriod.startDate} — {currentPayPeriod.endDate}
                </span>
              )}
            </button>

            {[
              { id: "this_month", label: "This Month" },
              { id: "last_30_days", label: "Last 30 Days" },
              { id: "this_quarter", label: "This Quarter" },
              { id: "this_year", label: "This Year" },
              { id: "custom", label: "Custom Range" },
              { id: "all", label: "All Time" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setDatePreset(p.id); setPage(1); }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  datePreset === p.id
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {(search || filterAccount !== "all" || filterCategory !== "all" || filterKind !== "all" || datePreset !== "all" || startDate || endDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 h-8 self-start lg:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              <span>Reset Filters</span>
            </Button>
          )}
        </div>

        {/* Custom Date Pickers (visible when Custom Range is selected) */}
        {datePreset === "custom" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100"
          >
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600">Start Date</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600">End Date</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                className="h-9 text-xs"
              />
            </div>
          </motion.div>
        )}
      </Card>

      {/* Ledger Table Card with Inline Quick Add Header */}
      <Card className="overflow-hidden border-slate-200">
        {/* Inline Quick Add Bar */}
        <div className="p-4 bg-emerald-50/70 border-b border-emerald-100 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-emerald-600 text-white">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">
                INLINE QUICK ADD ENTRY
              </span>
            </div>

            <div className="flex items-center p-0.5 bg-emerald-100 rounded-full text-xs font-bold">
              <button
                type="button"
                onClick={() => setQuickKind("expense")}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  quickKind === "expense" ? "bg-rose-600 text-white shadow-xs" : "text-emerald-800"
                }`}
              >
                Expense (−)
              </button>
              <button
                type="button"
                onClick={() => setQuickKind("income")}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  quickKind === "income" ? "bg-emerald-600 text-white shadow-xs" : "text-emerald-800"
                }`}
              >
                Income (+)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-2">
              <Input
                type="date"
                value={quickOccurredOn}
                onChange={(e) => setQuickOccurredOn(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <Input
                placeholder="Note / Description..."
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleQuickAdd()}
                className="h-9 text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <CategorySelect
                categories={categories}
                value={quickCategoryId}
                onChange={setQuickCategoryId}
                kindFilter={quickKind}
                placeholder={`Select ${quickKind === "expense" ? "Expense" : "Income"} Category`}
              />
            </div>
            <div className="sm:col-span-2">
              <Select value={quickAccountId || accounts[0]?.id || ""} onValueChange={setQuickAccountId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <AmountInput
                size="xs"
                value={quickAmount}
                onChange={setQuickAmount}
                onKeyDown={(e) => e.key === "Enter" && handleQuickAdd()}
              />
              <Button size="sm" className="h-8 px-3 shrink-0" onClick={handleQuickAdd} disabled={quickLoading}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Ledger Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Note / Description</TableHead>
              <TableHead>Category Avatar</TableHead>
              <TableHead>Account Envelope</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right w-20">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-slate-400">Loading ledger...</TableCell>
              </TableRow>
            ) : transactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <Receipt className="w-8 h-8" />
                    <p className="font-bold text-slate-700">No transactions found.</p>
                    <p className="text-xs">Adjust filters or add an entry above.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              transactions.map((tx) => {
                const isEditing = editingId === tx.id;
                const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : null;
                const acc = accountMap.get(tx.accountId);
                const isIncome = BigInt(tx.amountMinor) > 0n;
                const formatted = format(fromMinorUnits(BigInt(tx.amountMinor), tx.currency || userCurrency || "GBP"));
                const targetKind = isIncome ? "income" : "expense";
                const rowCatOptions = getCategoryOptions(targetKind);

                if (isEditing) {
                  return (
                    <TableRow key={tx.id} className="bg-emerald-50/50">
                      <TableCell>
                        <Input
                          type="date"
                          className="h-8 text-xs"
                          value={editOccurredOn}
                          onChange={(e) => setEditOccurredOn(e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-xs"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Select value={editCategoryId} onValueChange={setEditCategoryId}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Category" />
                          </SelectTrigger>
                          <SelectContent>
                            {rowCatOptions.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Select value={editAccountId} onValueChange={setEditAccountId}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Account" />
                          </SelectTrigger>
                          <SelectContent>
                            {accounts.map((a) => (
                              <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <AmountInput size="xs" value={editAmount} onChange={setEditAmount} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-600 hover:bg-emerald-100" onClick={() => handleSaveEdit(tx)}>
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:bg-slate-200" onClick={() => setEditingId(null)}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }

                return (
                  <TableRow key={tx.id}>
                    <TableCell className="whitespace-nowrap font-bold text-slate-700 text-xs">
                      {tx.occurredOn}
                    </TableCell>
                    <TableCell className="font-bold text-slate-900">
                      {tx.note || "Unnoted Transaction"}
                    </TableCell>
                    <TableCell>
                      {cat ? (
                        <div className="flex items-center gap-2.5">
                          <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={30} radius="md" />
                          <div>
                            <p className="text-xs font-bold text-slate-900">{cat.name}</p>
                            {cat.parentId && (
                              <p className="text-[10px] font-medium text-slate-400 flex items-center gap-0.5">
                                <CornerDownRight className="w-2.5 h-2.5" /> Subcategory
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <Badge variant="outline">Uncategorized</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{acc?.name || "Account"}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-extrabold whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <div className={`p-1 rounded-md ${isIncome ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                          {isIncome ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                        </div>
                        <span className={isIncome ? "text-emerald-600" : "text-slate-900"}>
                          {isIncome ? `+${formatted}` : formatted}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-500 hover:bg-slate-100" onClick={() => startEdit(tx)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-500 hover:bg-rose-50" onClick={() => handleDelete(tx.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Modal Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log New Transaction</DialogTitle>
            <DialogDescription>Add a single transaction or configure it as recurring</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={kind === "expense" ? "destructive" : "outline"}
                onClick={() => {
                  setKind("expense");
                  if (categoryId) {
                    const selected = categories.find((c) => c.id === categoryId);
                    if (selected && selected.kind !== "expense") setCategoryId("");
                  }
                }}
              >
                Expense (−)
              </Button>
              <Button
                type="button"
                variant={kind === "income" ? "default" : "outline"}
                onClick={() => {
                  setKind("income");
                  if (categoryId) {
                    const selected = categories.find((c) => c.id === categoryId);
                    if (selected && selected.kind !== "income") setCategoryId("");
                  }
                }}
              >
                Income (+)
              </Button>
            </div>

            <AmountInput
              label={`Amount (${symbol})`}
              value={amount}
              onChange={setAmount}
              quickPills
              required
            />

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Account Envelope *</label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Category & Subcategory ({kind})</label>
              <CategorySelect
                categories={categories}
                value={categoryId}
                onChange={setCategoryId}
                kindFilter={kind}
                placeholder={`Select ${kind === "expense" ? "Expense" : "Income"} Category...`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Date *</label>
              <Input
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Note / Description</label>
              <Input
                placeholder="e.g. Organic Produce, Monthly Rent"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Set as Recurring {kind === "income" ? "Income" : "Expense"}?
                </span>
                <Switch checked={isRecurring} onCheckedChange={setIsRecurring} />
              </div>

              {isRecurring && (
                <Select value={frequency} onValueChange={setFrequency}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly (Every month)</SelectItem>
                    <SelectItem value="weekly">Weekly (Every week)</SelectItem>
                    <SelectItem value="yearly">Yearly (Annual)</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveTransaction}>Save Transaction</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
