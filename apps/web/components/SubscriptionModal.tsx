"use client";

import React, { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { Sparkles, Check, Crown } from "lucide-react";

export interface SubscriptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan?: "free" | "pro";
  onPlanUpdated?: (newPlan: "free" | "pro") => void;
}

export function SubscriptionModal({
  open,
  onOpenChange,
  currentPlan = "free",
  onPlanUpdated,
}: SubscriptionModalProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("yearly");
  const [loading, setLoading] = useState(false);

  const handleSelectPlan = async (targetPlan: "free" | "pro") => {
    if (targetPlan === currentPlan) return;

    setLoading(true);
    try {
      await fetchApi("/v1/users/me/plan", {
        method: "PATCH",
        body: JSON.stringify({ planTier: targetPlan }),
      });

      toast.show({
        title: targetPlan === "pro" ? "🎉 Welcome to Calm Coins Pro!" : "Plan Updated",
        message: targetPlan === "pro" ? "All premium features and Pro styling unlocked!" : "Switched back to Free plan.",
        color: "teal",
      });

      if (onPlanUpdated) {
        onPlanUpdated(targetPlan);
      }

      onOpenChange(false);
    } catch (err) {
      console.error("Failed to update plan:", err);
      toast.show({ title: "Error", message: "Failed to update subscription plan.", color: "red" });
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { name: "Account Envelopes", free: "Up to 2 Envelopes", pro: "Unlimited Envelopes & Vaults" },
    { name: "Category Customization", free: "Standard Taxonomy", pro: "Infinite Tree & Custom Subcategories" },
    { name: "Payday Cashflow Insights", free: "Basic Summary", pro: "Advanced Algorithmic Forecasting" },
    { name: "Subscriptions & Recurring Bills", free: "Up to 3 Active Bills", pro: "Unlimited Auto-Logging & Rules" },
    { name: "Export Financial Data", free: "Standard CSV", pro: "High-Res PDF Audit & CSV Reports" },
    { name: "Pro Visual Styling & Badge", free: "Default Light & Dark", pro: "Glowing Metallic PRO Badge" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0 overflow-hidden bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)] rounded-3xl shadow-2xl">
        {/* Header Banner */}
        <div className="relative p-6 sm:p-8 bg-[var(--color-primary)] text-[var(--color-on-primary)] overflow-hidden">
          <div className="absolute top-4 right-4 flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] text-xs font-bold">
            <Crown className="w-3.5 h-3.5" />
            <span>CALM COINS PRO</span>
          </div>

          <div className="relative z-10 space-y-2">
            <Badge className="bg-white/20 text-white border-white/30 font-mono text-[10px] uppercase tracking-wider">
              Upgrade Your Financial Intelligence
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
              <span>Unlock Calm Coins Pro</span>
              <Sparkles className="w-6 h-6 text-[var(--color-secondary)]" />
            </h2>
            <p className="text-sm opacity-90 max-w-md font-medium">
              Eliminate money anxiety with unlimited account envelopes, predictive payday analytics, and custom subcategory trees.
            </p>
          </div>

          {/* Billing Cycle Toggle */}
          <div className="mt-6 inline-flex items-center p-1 rounded-full bg-black/20 border border-white/20">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                billingCycle === "monthly" ? "bg-[var(--color-on-primary)] text-[var(--color-primary)] shadow-sm" : "opacity-80 hover:opacity-100"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                billingCycle === "yearly" ? "bg-[var(--color-on-primary)] text-[var(--color-primary)] shadow-sm" : "opacity-80 hover:opacity-100"
              }`}
            >
              <span>Annual Billing</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--color-secondary)] text-[var(--color-on-primary)] text-[9px] font-black uppercase">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Free Plan Card */}
            <div className={`p-5 rounded-2xl border transition-all ${
              currentPlan === "free"
                ? "bg-[var(--color-surface-2)] border-[var(--color-primary)] shadow-sm"
                : "bg-[var(--color-surface)] border-[var(--color-border)] opacity-80 hover:opacity-100"
            }`}>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--color-text-primary)]">Free Plan</h3>
                {currentPlan === "free" && <Badge variant="secondary">Current Plan</Badge>}
              </div>

              <div className="mt-3">
                <span className="text-2xl font-black text-[var(--color-text-primary)]">$0</span>
                <span className="text-xs text-[var(--color-text-secondary)] font-semibold"> / forever</span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1 font-medium">Essential payday budgeting & core ledger.</p>

              <Button
                variant={currentPlan === "free" ? "outline" : "secondary"}
                disabled={currentPlan === "free" || loading}
                onClick={() => handleSelectPlan("free")}
                className="w-full mt-4 text-xs font-bold cursor-pointer"
              >
                {currentPlan === "free" ? "Active Plan" : "Switch to Free"}
              </Button>
            </div>

            {/* Pro Plan Card */}
            <div className={`relative p-5 rounded-2xl border-2 transition-all ${
              currentPlan === "pro"
                ? "bg-[var(--color-primary-subtle)] border-[var(--color-primary)] shadow-lg"
                : "bg-[var(--color-surface-2)] border-[var(--color-border)] hover:border-[var(--color-primary)]"
            }`}>
              <div className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-[10px] font-black uppercase tracking-wider shadow-sm flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[var(--color-secondary)]" />
                <span>Recommended</span>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--color-text-primary)] flex items-center gap-1.5">
                  <span>Pro Plan</span>
                  <Badge className="bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] border-[var(--color-border)] text-[9px] font-black">
                    PRO
                  </Badge>
                </h3>
                {currentPlan === "pro" && <Badge className="bg-[var(--color-primary)] text-[var(--color-on-primary)]">Current Plan</Badge>}
              </div>

              <div className="mt-3">
                <span className="text-3xl font-black text-[var(--color-text-primary)]">
                  {billingCycle === "yearly" ? "$7.99" : "$9.99"}
                </span>
                <span className="text-xs text-[var(--color-text-secondary)] font-semibold"> / month</span>
                {billingCycle === "yearly" && (
                  <p className="text-[10px] font-bold text-[var(--color-primary)] mt-0.5">
                    Billed annually ($95.88/yr)
                  </p>
                )}
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1 font-medium">Unlimited envelopes, subcategories & Pro styling.</p>

              <Button
                disabled={currentPlan === "pro" || loading}
                onClick={() => handleSelectPlan("pro")}
                className="w-full mt-4 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] text-xs font-black shadow-md cursor-pointer"
              >
                {loading ? "Updating..." : currentPlan === "pro" ? "You Are Pro!" : "Upgrade to Pro Now"}
              </Button>
            </div>
          </div>

          {/* Feature Matrix Checklist */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
              Plan Comparison Breakdown
            </h4>

            <div className="divide-y divide-[var(--color-border)] text-xs font-semibold">
              {features.map((f, i) => (
                <div key={i} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-[var(--color-text-primary)] font-bold">{f.name}</span>
                  <div className="flex items-center gap-4 text-right">
                    <span className="text-[var(--color-text-secondary)] font-normal text-[11px] hidden sm:inline">{f.free}</span>
                    <span className="text-[var(--color-primary)] font-extrabold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{f.pro}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
