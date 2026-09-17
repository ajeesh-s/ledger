"use client";

import { useEffect, useState, useMemo } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits } from "@ledger/core";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { motion } from "framer-motion";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Flame,
  PieChart,
  Repeat,
  Plus,
  RefreshCw,
  Sparkles,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
} from "lucide-react";
import Link from "next/link";
import { useCurrency } from "@/lib/currency-context";

type TimeframeOption = "today" | "this_week" | "this_month" | "payday_cycle" | "custom";

export default function DashboardPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeOption>("this_month");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    try {
      let queryParams = `?timeframe=${timeframe}`;
      if (timeframe === "custom" && customStartDate && customEndDate) {
        queryParams += `&startDate=${customStartDate}&endDate=${customEndDate}`;
      }

      const res = await fetchApi<{ data: any }>(`/v1/dashboard${queryParams}`);
      setData(res.data);
    } catch (err) {
      console.error("Failed to load dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [timeframe]);

  const currency = data?.currency || userCurrency || "GBP";

  const safeToSpend = useMemo(() => {
    if (!data?.safeToSpend) return null;
    const { safeToSpendMinor, incomeMinor, debtReservedMinor, categoryBudgetedMinor } = data.safeToSpend;
    return {
      safeToSpendFormatted: format(fromMinorUnits(BigInt(safeToSpendMinor), currency)),
      incomeFormatted: format(fromMinorUnits(BigInt(incomeMinor), currency)),
      debtReservedFormatted: format(fromMinorUnits(BigInt(debtReservedMinor), currency)),
      categoryBudgetedFormatted: format(fromMinorUnits(BigInt(categoryBudgetedMinor), currency)),
    };
  }, [data, currency]);

  // Donut Arc Calculations for Category Pie Chart
  const pieSlices = useMemo(() => {
    const list = data?.categorySpending ?? [];
    if (list.length === 0) return [];
    const grandTotal = list.reduce((sum: number, c: any) => sum + Number(c.spentMinor), 0);
    if (grandTotal === 0) return [];

    let currentAngle = 0;
    return list.map((item: any) => {
      const val = Number(item.spentMinor);
      const percentage = Math.round((val / grandTotal) * 100);
      const angle = (val / grandTotal) * 360;

      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;

      const x1 = Math.cos((Math.PI * (startAngle - 90)) / 180);
      const y1 = Math.sin((Math.PI * (startAngle - 90)) / 180);
      const x2 = Math.cos((Math.PI * (endAngle - 90)) / 180);
      const y2 = Math.sin((Math.PI * (endAngle - 90)) / 180);

      const largeArcFlag = angle > 180 ? 1 : 0;
      const pathData = `M ${x1} ${y1} A 1 1 0 ${largeArcFlag} 1 ${x2} ${y2}`;

      return {
        ...item,
        percentage,
        spentFormatted: format(fromMinorUnits(BigInt(item.spentMinor), currency)),
        pathData,
        colour: item.colour || "#10B981",
      };
    });
  }, [data, currency]);

  return (
    <div className="space-y-8">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Financial Workspace</h1>
            <Badge variant="default">Live Sync</Badge>
          </div>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Payday-anchored budget tracking, timeframe analytics & safe-to-spend power
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={loadDashboard}>
            <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
          </Button>

          <Button asChild>
            <Link href="/transactions">
              <Plus className="w-4 h-4 mr-1.5" />
              <span>Log Transaction</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Timeframe Filter Bar */}
      <Card className="p-3 bg-white/90 shadow-xs border-slate-200">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
            <Calendar className="w-4 h-4 text-emerald-600" />
            <span>Timeframe Filter:</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "today", label: "Today" },
              { id: "this_week", label: "This Week" },
              { id: "this_month", label: "This Month" },
              { id: "payday_cycle", label: "Payday Cycle" },
              { id: "custom", label: "Custom Range" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeframe(t.id as TimeframeOption)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  timeframe === t.id
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {timeframe === "custom" && (
          <div className="flex items-center gap-3 pt-3 border-t border-slate-100 mt-3">
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
            />
            <span className="text-xs font-bold text-slate-400">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
            />
            <Button size="sm" onClick={loadDashboard}>Apply</Button>
          </div>
        )}
      </Card>

      {/* Safe-To-Spend Hero Card */}
      {safeToSpend && (
        <Card className="glass-card-hero overflow-hidden relative">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-white/10 backdrop-blur-md">
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
                </div>
                <span className="text-xs font-extrabold tracking-wider uppercase text-emerald-200">
                  SAFE-TO-SPEND POWER
                </span>
              </div>

              <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
                {safeToSpend.safeToSpendFormatted}
              </h2>
              <p className="text-xs font-medium text-emerald-100/90 maw-xl">
                Unreserved cash available to spend freely after accounting for debt servicing & budget reserves.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 space-y-2 border border-white/15 min-w-[280px]">
              <div className="flex justify-between items-center text-xs">
                <span className="text-emerald-200 font-medium">Baseline Monthly Income</span>
                <span className="font-bold">{safeToSpend.incomeFormatted}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-emerald-200 font-medium">High-APR Debt Reserved</span>
                <span className="font-bold text-rose-300">− {safeToSpend.debtReservedFormatted}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-emerald-200 font-medium">Allocated Category Budgets</span>
                <span className="font-bold text-amber-300">− {safeToSpend.categoryBudgetedFormatted}</span>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Metric Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Spending */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Today's Spending</span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-extrabold text-slate-900">
              {format(fromMinorUnits(BigInt(data?.todaySpentMinor ?? 0), currency))}
            </h3>
            <p className="text-xs font-semibold text-slate-400 mt-0.5">
              {data?.todayTxCount ?? 0} transactions logged today
            </p>
          </div>
        </Card>

        {/* Period Income */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Period Income</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-extrabold text-slate-900">
              {format(fromMinorUnits(BigInt(data?.periodIncomeMinor ?? 0), currency))}
            </h3>
            <Badge variant="default" className="mt-1">
              +{data?.netCashflowPercentage ?? 0}% Net Rate
            </Badge>
          </div>
        </Card>

        {/* Daily Burn Rate */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Daily Burn Rate</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-extrabold text-slate-900">
              {format(fromMinorUnits(BigInt(data?.dailyBurnRateMinor ?? 0), currency))}/day
            </h3>
            <p className="text-xs font-semibold text-slate-400 mt-0.5">
              Total spent: {format(fromMinorUnits(BigInt(data?.periodExpenseMinor ?? 0), currency))}
            </p>
          </div>
        </Card>

        {/* Net Cashflow */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Net Cashflow</span>
            <div className="p-2 rounded-xl bg-cyan-50 text-cyan-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-extrabold text-emerald-600">
              {format(fromMinorUnits(BigInt(data?.netCashflowMinor ?? 0), currency))}
            </h3>
            <p className="text-xs font-semibold text-slate-400 mt-0.5">
              Over {data?.windowDays ?? 30} days window
            </p>
          </div>
        </Card>
      </div>

      {/* Main Analytics Row: Pie Chart & Recurring Commitments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Spending Pie Chart */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <PieChart className="w-5 h-5" />
              </div>
              <div>
                <CardTitle>Category Spending Pie Chart</CardTitle>
                <CardDescription>Breakdown by category for selected timeframe</CardDescription>
              </div>
            </div>

            <Badge variant="outline">{pieSlices.length} Categories</Badge>
          </CardHeader>

          <CardContent>
            {pieSlices.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm font-semibold">
                No expense transactions logged for this timeframe.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center pt-2">
                {/* SVG Donut */}
                <div className="relative flex justify-center items-center">
                  <svg viewBox="-1.2 -1.2 2.4 2.4" className="w-48 h-48 transform -rotate-90">
                    {pieSlices.map((slice: any, i: number) => (
                      <path
                        key={i}
                        d={slice.pathData}
                        fill="none"
                        stroke={slice.colour}
                        strokeWidth="0.36"
                        className="transition-all hover:opacity-80"
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">TOTAL</span>
                    <span className="text-sm font-extrabold text-slate-900">
                      {format(fromMinorUnits(BigInt(data?.periodExpenseMinor ?? 0), currency))}
                    </span>
                  </div>
                </div>

                {/* Legend List */}
                <div className="space-y-2.5">
                  {pieSlices.map((slice: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs font-bold">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: slice.colour }} />
                        <span className="text-slate-800 truncate max-w-[120px]">{slice.name}</span>
                      </div>
                      <span className="text-slate-500">{slice.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recurring Commitments Summary */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
                <Repeat className="w-5 h-5" />
              </div>
              <div>
                <CardTitle>Recurring Commitments</CardTitle>
                <CardDescription>Subscriptions & auto-logged bills</CardDescription>
              </div>
            </div>

            <Button variant="ghost" size="sm" asChild>
              <Link href="/subscriptions">Manage</Link>
            </Button>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-purple-50/60 border border-purple-100 text-xs font-bold">
              <span className="text-purple-900">Active Recurring Expenses ({data?.subscriptions?.length ?? 0})</span>
              <span className="text-purple-700 font-extrabold">
                {format(fromMinorUnits(BigInt(data?.recurringMonthlyMinor ?? 0), currency))}/mo
              </span>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {(data?.subscriptions ?? []).slice(0, 5).map((sub: any) => (
                <div key={sub.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 transition-colors">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-slate-900">{sub.name}</p>
                    <p className="text-[10px] text-slate-400 font-medium capitalize">
                      {sub.frequency} • Due Day {sub.billingDay}
                    </p>
                  </div>
                  <Badge variant="secondary">
                    {format(fromMinorUnits(BigInt(sub.amountMinor), currency))}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
