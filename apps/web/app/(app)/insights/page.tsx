"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits } from "@ledger/core";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, AlertTriangle, TrendingUp, TrendingDown, RefreshCw, BarChart3, PieChart, ShieldCheck, Wallet } from "lucide-react";
import { motion } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";
import { ProLockBanner } from "@/components/ProLockBanner";

export default function InsightsPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [userPlan, setUserPlan] = useState<"free" | "pro">("pro");
  const [insights, setInsights] = useState<any[]>([]);
  const [trends, setTrends] = useState<any | null>(null);

  const loadInsights = async () => {
    setLoading(true);
    try {
      const meRes = await fetchApi<{ data: any }>("/v1/users/me").catch(() => null);
      if (meRes?.data?.planTier) {
        setUserPlan(meRes.data.planTier === "pro" ? "pro" : "free");
      }

      const [res, trendsRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/insights"),
        fetchApi<{ data: any }>("/v1/insights/trends").catch(() => ({ data: null })),
      ]);
      setInsights(res.data ?? []);
      setTrends(trendsRes.data);
    } catch (err) {
      console.error("Failed to load insights:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  const totalIncomeMinor = BigInt(trends?.summary?.totalIncomeMinor ?? 0);
  const totalExpenseMinor = BigInt(trends?.summary?.totalExpenseMinor ?? 0);
  const netCashflowMinor = BigInt(trends?.summary?.netCashflowMinor ?? 0);

  const categoryBreakdown = trends?.categoryBreakdown ?? [];
  const grandExpenseTotal = categoryBreakdown.reduce((sum: number, c: any) => sum + Number(c.totalMinor), 0);

  if (!loading && userPlan === "free") {
    return (
      <ProLockBanner
        title="Algorithmic Insights & Cashflow Analytics"
        description="Predictive payday analytics, algorithmic overspending alerts, and real-time category expense breakdowns."
        features={[
          "Algorithmic Overspending Warnings",
          "Visual Category Expense Breakdown",
          "Payday Cycle Cashflow Projections",
          "High-Velocity Spend Anomaly Detection",
        ]}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Financial Insights & Analytics</h1>
            <Badge variant="default" className="bg-emerald-600 text-white">Live Engine</Badge>
          </div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
            Algorithmic warnings for overspending, category breakdown, and payday projections
          </p>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={loadInsights}
          className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
        >
          <RefreshCw className={`w-4 h-4 text-slate-600 dark:text-slate-400 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Analytics Trends Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Income (+)</span >
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {format(fromMinorUnits(totalIncomeMinor, userCurrency))}
            </h3>
            <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">Aggregated inflow deposits</p>
          </div>
        </Card>

        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Expenses (−)</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">
              {format(fromMinorUnits(totalExpenseMinor, userCurrency))}
            </h3>
            <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">Aggregated category outflows</p>
          </div>
        </Card>

        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Net Cashflow</span>
            <div className={`p-2 rounded-xl ${netCashflowMinor >= 0n ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className={`text-2xl font-extrabold ${netCashflowMinor >= 0n ? "text-slate-900 dark:text-white" : "text-rose-600 dark:text-rose-400"}`}>
              {format(fromMinorUnits(netCashflowMinor, userCurrency))}
            </h3>
            <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">Overall net margin</p>
          </div>
        </Card>
      </div>

      {/* Category Spending Breakdown Visualizer */}
      {categoryBreakdown.length > 0 && (
        <Card className="p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <PieChart className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Category Expense Allocation</h2>
          </div>

          <div className="space-y-4">
            {categoryBreakdown.map((cat: any) => {
              const catMinor = BigInt(cat.totalMinor);
              const percentage = grandExpenseTotal > 0 ? Math.round((Number(catMinor) / grandExpenseTotal) * 100) : 0;
              const formatted = format(fromMinorUnits(catMinor, userCurrency));

              return (
                <div key={cat.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: cat.colour }} />
                      <span>{cat.name}</span>
                    </span>
                    <span className="text-slate-900 dark:text-white">
                      {formatted} <span className="text-slate-400 font-normal">({percentage}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%`, backgroundColor: cat.colour }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Algorithmic Warnings & Recommended Actions */}
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <span>Algorithmic Warnings & Envelope Status</span>
        </h2>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-sm font-semibold">Analyzing cashflow & envelopes...</div>
        ) : insights.length === 0 ? (
          <Card className="p-12 text-center bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            <div className="flex flex-col items-center gap-3">
              <ShieldCheck className="w-12 h-12 text-emerald-500" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">All clear! No financial alerts detected.</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                Your envelope allocations, debt servicing, and subscription spending are within normal bounds.
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {insights.map((item, i) => (
              <motion.div key={i} whileHover={{ y: -4 }}>
                <Card className="p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-2xl shrink-0 ${
                      item.type === "warning" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400" : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    }`}>
                      {item.type === "warning" ? <AlertTriangle className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{item.title}</h3>
                        <Badge variant={item.type === "warning" ? "destructive" : "default"}>
                          {item.type}
                        </Badge>
                      </div>

                      <p className="text-sm text-slate-600 dark:text-slate-400 font-medium leading-relaxed">{item.description}</p>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
