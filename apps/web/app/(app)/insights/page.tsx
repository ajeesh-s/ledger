"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits } from "@ledger/core";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, AlertTriangle, TrendingUp, RefreshCw, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";

export default function InsightsPage() {
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<any[]>([]);

  const loadInsights = async () => {
    setLoading(true);
    try {
      const res = await fetchApi<{ data: any[] }>("/v1/insights");
      setInsights(res.data ?? []);
    } catch (err) {
      console.error("Failed to load insights:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Financial Insights & Alerts</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Algorithmic warnings for overspending, subscription rate changes, and payday projections
          </p>
        </div>

        <Button variant="outline" size="icon" onClick={loadInsights}>
          <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm font-semibold">Analyzing cashflow & envelopes...</div>
      ) : insights.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="flex flex-col items-center gap-3">
            <Sparkles className="w-12 h-12 text-emerald-500" />
            <h3 className="text-lg font-bold text-slate-900">All clear! No financial alerts detected.</h3>
            <p className="text-sm text-slate-500 max-w-sm">
              Your envelope allocations, debt servicing, and subscription spending are within normal bounds.
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {insights.map((item, i) => (
            <motion.div key={i} whileHover={{ y: -4 }}>
              <Card className="p-6">
                <div className="flex items-start gap-4">
                  <div className={`p-3 rounded-2xl shrink-0 ${
                    item.type === "warning" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                  }`}>
                    {item.type === "warning" ? <AlertTriangle className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
                      <Badge variant={item.type === "warning" ? "destructive" : "default"}>
                        {item.type}
                      </Badge>
                    </div>

                    <p className="text-sm text-slate-600 font-medium leading-relaxed">{item.description}</p>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
