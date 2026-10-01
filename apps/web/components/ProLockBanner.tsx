"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Crown, Sparkles, Lock, CheckCircle2 } from "lucide-react";
import { SubscriptionModal } from "@/components/SubscriptionModal";

export interface ProLockBannerProps {
  title: string;
  description: string;
  features: string[];
}

export function ProLockBanner({ title, description, features }: ProLockBannerProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="relative rounded-3xl overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg p-8 sm:p-12 text-center space-y-6 max-w-3xl mx-auto my-8">
      {/* Background Glow */}
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-[var(--color-primary)]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Lock Badge */}
      <div className="inline-flex items-center justify-center p-4 rounded-full bg-[var(--color-primary-subtle)] text-[var(--color-primary)] shadow-sm">
        <Lock className="w-8 h-8" />
      </div>

      <div className="space-y-2 max-w-xl mx-auto">
        <div className="flex items-center justify-center gap-2">
          <Badge className="bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] border border-[var(--color-border)] font-black text-xs">
            <Crown className="w-3.5 h-3.5 mr-1" />
            PRO FEATURE
          </Badge>
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-[var(--color-text-primary)] tracking-tight">
          {title}
        </h2>

        <p className="text-sm font-medium text-[var(--color-text-secondary)] leading-relaxed">
          {description}
        </p>
      </div>

      {/* Feature Bullet Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left max-w-lg mx-auto p-4 rounded-2xl bg-[var(--color-surface-2)] border border-[var(--color-border)]">
        {features.map((feat, i) => (
          <div key={i} className="flex items-center gap-2 text-xs font-bold text-[var(--color-text-primary)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
            <span>{feat}</span>
          </div>
        ))}
      </div>

      {/* Action Button */}
      <div className="pt-2">
        <Button
          size="lg"
          onClick={() => setModalOpen(true)}
          className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black text-sm px-8 py-3 rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4 mr-2 text-[var(--color-secondary)]" />
          <span>Upgrade to Pro to Unlock Access</span>
        </Button>
      </div>

      <SubscriptionModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        currentPlan="free"
        onPlanUpdated={() => {
          window.location.reload();
        }}
      />
    </div>
  );
}
