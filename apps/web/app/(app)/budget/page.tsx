"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits } from "@ledger/core";
import { toast } from "@/lib/toast";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { AmountInput } from "@/components/AmountInput";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Calendar, Save, RefreshCw, ShieldCheck, PiggyBank } from "lucide-react";
import { motion } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";

export default function BudgetPage() {
  const { formatMoney } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [period, setPeriod] = useState<any | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [allocationsMap, setAllocationsMap] = useState<Record<string, { amount: number; rollover: boolean }>>({});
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
        const [allocRes, stsRes] = await Promise.all([
          fetchApi<{ data: any[] }>(`/v1/budget/allocations?periodId=${curPeriod.id}`),
          fetchApi<{ data: any }>(`/v1/budget/safe-to-spend?periodId=${curPeriod.id}`),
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

  const totalAllocated = Object.values(allocationsMap).reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Payday Budgeting Workspace
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Plan allocations anchored around your monthly payday — envelope style budgeting
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={loadBudget}>
            <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button onClick={handleSaveAllocations} disabled={saving}>
            <Save className="w-4 h-4 mr-1.5" />
            <span>Save Allocations</span>
          </Button>
        </div>
      </div>

      {/* Payday Banner */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3.5 rounded-2xl bg-emerald-100 text-emerald-700">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                CURRENT PAYDAY CYCLE PERIOD
              </p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {period?.startDate ? `${period.startDate} — ${period.endDate}` : "Active Payday Period"}
              </h3>
            </div>
          </div>

          <Badge variant="default" className="w-fit">
            Envelope Budget Active
          </Badge>
        </div>
      </Card>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Allocations Table */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Envelope Allocations</CardTitle>
              <CardDescription>Allocate funds to your expense categories</CardDescription>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-slate-400 block">Total Budgeted</span>
              <span className="text-lg font-extrabold text-emerald-600">{formatMoney(Math.round(totalAllocated * 100))}</span>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {loading ? (
              <div className="py-12 text-center text-slate-400 text-sm">Loading envelope allocations...</div>
            ) : categories.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">No expense categories set up.</div>
            ) : (
              categories.map((cat) => {
                const currentVal = allocationsMap[cat.id]?.amount ?? 0;
                const rolloverVal = allocationsMap[cat.id]?.rollover ?? false;

                return (
                  <motion.div
                    key={cat.id}
                    whileHover={{ scale: 1.005 }}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={36} radius="md" />
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{cat.name}</h4>
                        <p className="text-[10px] text-slate-400 font-medium">Expense Envelope</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="w-36">
                        <AmountInput
                          size="xs"
                          value={currentVal}
                          onChange={(val) => handleAmountChange(cat.id, val)}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500">Rollover</span>
                        <Switch
                          checked={rolloverVal}
                          onCheckedChange={(checked) => handleRolloverToggle(cat.id, checked)}
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Safe To Spend Side Impact */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <CardTitle>Safe-To-Spend Impact</CardTitle>
            </div>
            <CardDescription>Live impact of current envelope allocations</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {safeToSpendData && (
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Baseline Monthly Income</span>
                  <span className="font-bold text-slate-900">
                    {format(fromMinorUnits(BigInt(safeToSpendData.incomeMinor), safeToSpendData.currency))}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Debt Servicing Reserved</span>
                  <span className="font-bold text-rose-600">
                    − {format(fromMinorUnits(BigInt(safeToSpendData.debtReservedMinor), safeToSpendData.currency))}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Allocated Envelopes</span>
                  <span className="font-bold text-amber-600">− {formatMoney(Math.round(totalAllocated * 100))}</span>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-sm font-extrabold text-slate-900">Safe to Spend Power</span>
                  <span className="text-lg font-extrabold text-emerald-600">
                    {format(fromMinorUnits(BigInt(safeToSpendData.safeToSpendMinor), safeToSpendData.currency))}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
