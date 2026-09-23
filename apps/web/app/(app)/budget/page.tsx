"use client";

import { useEffect, useState, useMemo } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits } from "@ledger/core";
import { toast } from "@/lib/toast";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { AmountInput } from "@/components/AmountInput";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  Save,
  RefreshCw,
  ShieldCheck,
  PiggyBank,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Clock,
  PieChart,
  ArrowRight,
  Info,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";

export default function BudgetPage() {
  const { currency: userCurrency, formatMoney } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [period, setPeriod] = useState<any | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [allocationsMap, setAllocationsMap] = useState<Record<string, { amount: number; rollover: boolean }>>({});
  const [spentMap, setSpentMap] = useState<Record<string, number>>({});
  const [safeToSpendData, setSafeToSpendData] = useState<any | null>(null);

  const loadBudget = async () => {
    setLoading(true);
    try {
      const [periodRes, catRes] = await Promise.all([
        fetchApi<{ data: any }>("/v1/budget/periods/current"),
        fetchApi<{ data: any[] }>("/v1/categories"),
      ]);

      const curPeriod = periodRes.data;
      setPeriod(curPeriod);

      const userExpenseCategories = (catRes.data ?? []).filter((c: any) => c.kind === "expense");
      setCategories(userExpenseCategories);

      if (curPeriod?.id) {
        const [allocRes, stsRes, txRes] = await Promise.all([
          fetchApi<{ data: any[] }>(`/v1/budget/allocations?periodId=${curPeriod.id}`),
          fetchApi<{ data: any }>(`/v1/budget/safe-to-spend?periodId=${curPeriod.id}`),
          fetchApi<{ data: any[] }>(`/v1/transactions?startDate=${curPeriod.startDate}&endDate=${curPeriod.endDate}&limit=2000`),
        ]);

        const map: Record<string, { amount: number; rollover: boolean }> = {};
        (allocRes.data ?? []).forEach((a: any) => {
          map[a.categoryId] = {
            amount: Number(a.amountMinor) / 100,
            rollover: a.rollover ?? false,
          };
        });
        setAllocationsMap(map);
        setSafeToSpendData(stsRes.data);

        // Aggregate actual spent per expense category in this payday period
        const sMap: Record<string, number> = {};
        (txRes.data ?? []).forEach((tx: any) => {
          const amtMinor = BigInt(tx.amountMinor ?? 0);
          if (amtMinor < 0n && tx.categoryId) {
            const absVal = Number(-amtMinor) / 100;
            sMap[tx.categoryId] = (sMap[tx.categoryId] || 0) + absVal;
          }
        });
        setSpentMap(sMap);
      }
    } catch (err) {
      console.error("Failed to load budget:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBudget();
  }, []);

  const handleAmountChange = (catId: string, val: number | string) => {
    const num = Number(val) || 0;
    setAllocationsMap((prev) => ({
      ...prev,
      [catId]: {
        amount: num,
        rollover: prev[catId]?.rollover ?? false,
      },
    }));
  };

  const handleRolloverToggle = (catId: string, checked: boolean) => {
    setAllocationsMap((prev) => ({
      ...prev,
      [catId]: {
        amount: prev[catId]?.amount ?? 0,
        rollover: checked,
      },
    }));
  };

  const handleSaveAllocations = async () => {
    if (!period?.id) return;
    setSaving(true);

    try {
      const allocArray = Object.entries(allocationsMap).map(([categoryId, { amount, rollover }]) => ({
        categoryId,
        amountMinor: Math.round(amount * 100).toString(),
        rollover,
      }));

      await fetchApi("/v1/budget/allocations", {
        method: "PUT",
        body: JSON.stringify({
          periodId: period.id,
          allocations: allocArray,
        }),
      });

      toast.show({ title: "Allocations Saved", message: "Budget envelopes updated successfully", color: "teal" });
      loadBudget();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    } finally {
      setSaving(false);
    }
  };

  // Calculations for executive budget metrics & health
  const totalAllocated = useMemo(() => {
    return Object.values(allocationsMap).reduce((sum, item) => sum + item.amount, 0);
  }, [allocationsMap]);

  const totalSpent = useMemo(() => {
    return Object.values(spentMap).reduce((sum, val) => sum + val, 0);
  }, [spentMap]);

  const remainingBalance = totalAllocated - totalSpent;

  // Compute category budget health & overbudget warnings
  const categoryHealthList = useMemo(() => {
    return categories.map((cat) => {
      const allocated = allocationsMap[cat.id]?.amount ?? 0;
      const spent = spentMap[cat.id] ?? 0;
      const remaining = allocated - spent;
      const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : spent > 0 ? 100 : 0;
      const isOver = spent > allocated && allocated > 0;
      const overAmount = isOver ? spent - allocated : 0;

      return {
        cat,
        allocated,
        spent,
        remaining,
        pct,
        isOver,
        overAmount,
      };
    });
  }, [categories, allocationsMap, spentMap]);

  const overBudgetCategories = useMemo(() => {
    return categoryHealthList.filter((item) => item.isOver);
  }, [categoryHealthList]);

  // Days remaining in payday period
  const daysRemaining = useMemo(() => {
    if (!period?.endDate) return null;
    const today = new Date();
    const end = new Date(period.endDate);
    const diffTime = end.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  }, [period]);

  const handleAutoFillAllocations = () => {
    setAllocationsMap((prev) => {
      const nextMap = { ...prev };
      categories.forEach((cat) => {
        const spent = spentMap[cat.id] ?? 0;
        const currentVal = nextMap[cat.id]?.amount ?? 0;
        const defaultSuggest = spent > 0 ? Math.ceil(spent * 1.1) : 100;
        nextMap[cat.id] = {
          amount: currentVal > 0 ? currentVal : defaultSuggest,
          rollover: nextMap[cat.id]?.rollover ?? false,
        };
      });
      return nextMap;
    });
    toast.success("1-Click Auto-Fill Applied", "Populated envelope budgets based on spending.");
  };

  const handleClearAllAllocations = () => {
    setAllocationsMap((prev) => {
      const nextMap: Record<string, { amount: number; rollover: boolean }> = {};
      categories.forEach((cat) => {
        nextMap[cat.id] = { amount: 0, rollover: prev[cat.id]?.rollover ?? false };
      });
      return nextMap;
    });
    toast.info("Allocations reset to zero");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Payday Budgeting Workspace
          </h1>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
            Plan allocations anchored around your monthly payday — real-time envelope tracking & balance analysis
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAutoFillAllocations}
            className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-xs font-bold hover:bg-emerald-100 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
            <span>1-Click Auto-Fill</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={loadBudget}
            className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>

          <Button
            type="button"
            onClick={handleSaveAllocations}
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
          >
            <Save className="w-4 h-4 mr-1.5" />
            <span>{saving ? "Saving..." : "Save Allocations"}</span>
          </Button>
        </div>
      </div>

      {/* Payday Cycle Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 border border-emerald-500/20 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 text-emerald-300">
              <Calendar className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                  Payday Anchored Budget
                </span>
                {daysRemaining !== null && (
                  <span className="text-[10px] font-bold text-slate-300 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-400" />
                    <span>{daysRemaining} {daysRemaining === 1 ? "day" : "days"} remaining</span>
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-black text-white mt-1">
                {period?.startDate ? `${period.startDate} — ${period.endDate}` : "Active Payday Cycle"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">Baseline Income</span>
              <span className="text-xl font-black text-emerald-300">
                {period?.incomeMinor
                  ? format(fromMinorUnits(BigInt(period.incomeMinor), userCurrency))
                  : formatMoney(420000)}
              </span>
            </div>
            <div className="h-8 w-px bg-white/15" />
            <div className="text-right">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">Total Allocated</span>
              <span className="text-xl font-black text-white">
                {formatMoney(Math.round(totalAllocated * 100))}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Overbudget / Overlap Alert Banner */}
      {overBudgetCategories.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black">
                ⚠️ Overbudget Overlap Alert ({overBudgetCategories.length} {overBudgetCategories.length === 1 ? "Envelope" : "Envelopes"})
              </p>
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300 mt-0.5">
                {overBudgetCategories.map((item) => `${item.cat.name} (+${formatMoney(Math.round(item.overAmount * 100))} overlap)`).join(", ")}. Reallocate envelope funds to balance your budget.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Executive Summary Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Allocated Envelopes */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Envelope Budget</span>
            <PiggyBank className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-3">
            <p className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {formatMoney(Math.round(totalAllocated * 100))}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Planned across {categories.length} expense envelopes
            </p>
          </div>
        </Card>

        {/* Card 2: Total Spent So Far */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Spent in Current Cycle</span>
            <TrendingUp className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-3">
            <p className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {formatMoney(Math.round(totalSpent * 100))}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {totalAllocated > 0 ? `${Math.round((totalSpent / totalAllocated) * 100)}% of total envelope budget used` : "No allocations set"}
            </p>
          </div>
        </Card>

        {/* Card 3: Remaining Envelope Balance */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Remaining Balance</span>
            <div className={`p-1.5 rounded-lg text-xs font-black ${remainingBalance >= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
              {remainingBalance >= 0 ? "Available" : "Overbudget"}
            </div>
          </div>
          <div className="mt-3">
            <p className={`text-2xl lg:text-3xl font-black tracking-tight ${remainingBalance >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {formatMoney(Math.round(remainingBalance * 100))}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {remainingBalance >= 0 ? "Unspent cash remaining in envelopes" : "Total envelope deficit overlap"}
            </p>
          </div>
        </Card>

        {/* Card 4: Envelope Health Status */}
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Envelope Health</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-3">
            <p className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {categories.length - overBudgetCategories.length} / {categories.length}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {overBudgetCategories.length === 0 ? "100% of envelopes within limit" : `${overBudgetCategories.length} envelope over budget limit`}
            </p>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Allocations Table */}
        <Card className="lg:col-span-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <CardTitle className="text-lg font-black text-slate-900 dark:text-white">Envelope Allocations & Usage</CardTitle>
              <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                Track allocated budget, actual spent, and remaining balance for each category
              </CardDescription>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-slate-400 block uppercase">Total Budgeted</span>
              <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatMoney(Math.round(totalAllocated * 100))}</span>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {loading ? (
              <div className="py-12 text-center text-slate-400 text-sm">Loading envelope allocations & spending data...</div>
            ) : categories.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">No expense categories set up.</div>
            ) : (
              categoryHealthList.map((item) => {
                const { cat, allocated, spent, remaining, pct, isOver, overAmount } = item;
                const currentVal = allocationsMap[cat.id]?.amount ?? 0;
                const rolloverVal = allocationsMap[cat.id]?.rollover ?? false;

                // Color tokens for usage progress
                const barColor = isOver ? "#F43F5E" : pct >= 80 ? "#F59E0B" : "#10B981";

                return (
                  <motion.div
                    key={cat.id}
                    whileHover={{ scale: 1.003 }}
                    className={`p-4 rounded-2xl border transition-all ${
                      isOver
                        ? "bg-rose-500/5 border-rose-500/30 dark:bg-rose-950/20"
                        : "bg-slate-50 dark:bg-slate-800/60 border-slate-100 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* Left: Avatar & Category Info */}
                      <div className="flex items-center gap-3">
                        <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={40} radius="md" />
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white">{cat.name}</h4>
                            {isOver && (
                              <Badge variant="outline" className="text-[10px] font-bold bg-rose-500/10 text-rose-600 border-rose-500/30">
                                ⚠️ Overby {formatMoney(Math.round(overAmount * 100))}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                            <span>Spent: <strong className="text-slate-900 dark:text-white">{formatMoney(Math.round(spent * 100))}</strong></span>
                            <span>•</span>
                            <span>
                              Bal:{" "}
                              <strong className={remaining >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                                {remaining >= 0 ? formatMoney(Math.round(remaining * 100)) : `-${formatMoney(Math.round(Math.abs(remaining) * 100))}`}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Allocation Input & Rollover Toggle */}
                      <div className="flex items-center gap-4 self-end sm:self-auto">
                        <div className="w-36">
                          <AmountInput
                            size="xs"
                            value={currentVal}
                            onChange={(val) => handleAmountChange(cat.id, val)}
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Rollover</span>
                          <Switch
                            checked={rolloverVal}
                            onCheckedChange={(checked) => handleRolloverToggle(cat.id, checked)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Usage Progress Bar & Visual Indicator */}
                    <div className="mt-3 pt-3 border-t border-slate-200/50 dark:border-slate-700/50 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-500 dark:text-slate-400">
                          Usage: {formatMoney(Math.round(spent * 100))} of {formatMoney(Math.round(allocated * 100))}
                        </span>
                        <span style={{ color: barColor }}>
                          {pct}% {isOver ? "(OVER BUDGET)" : pct >= 80 ? "(Near Limit)" : "(On Track)"}
                        </span>
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: barColor }}
                          className="h-full rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Safe To Spend Side Impact & Payday Rules */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <CardTitle className="text-base font-black text-slate-900 dark:text-white">Safe-To-Spend Impact</CardTitle>
              </div>
              <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                Live impact of current envelope allocations on discretionary cash
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {safeToSpendData && (
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Baseline Monthly Income</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {format(fromMinorUnits(BigInt(safeToSpendData.incomeMinor), safeToSpendData.currency))}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Debt Servicing Reserved</span>
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      − {format(fromMinorUnits(BigInt(safeToSpendData.debtReservedMinor), safeToSpendData.currency))}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Allocated Envelopes</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      − {formatMoney(Math.round(totalAllocated * 100))}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">Safe to Spend Power</span>
                    <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                      {format(fromMinorUnits(BigInt(safeToSpendData.safeToSpendMinor), safeToSpendData.currency))}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Envelope Budgeting Methodology Card */}
          <Card className="p-5 bg-emerald-500/5 border-emerald-500/20 text-slate-800 dark:text-slate-200">
            <div className="flex items-center gap-2 mb-2 text-emerald-600 dark:text-emerald-400 font-extrabold text-xs uppercase tracking-wider">
              <Info className="w-4 h-4" />
              <span>Payday Budgeting Methodology</span>
            </div>
            <p className="text-xs leading-relaxed font-medium text-slate-600 dark:text-slate-400">
              Money is allocated to zero out remaining unassigned cash every payday. If an envelope is overbudget, adjust other categories to keep your <strong>Safe-To-Spend</strong> cash strictly positive.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
