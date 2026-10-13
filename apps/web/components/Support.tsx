"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import type { Route } from "next";
import { Heart, X, Coffee } from "lucide-react";
import { DONATION_TIERS, formatDonation } from "@/lib/donate";
import { cn } from "@/lib/utils";

/** Goes to the donation widget (public /donate page by default, or /support#donate inside the app). */
export function DonateButton({
  children = "Support Calm Coins",
  className,
  variant = "gold",
  href = "/donate",
}: {
  children?: React.ReactNode;
  className?: string | undefined;
  variant?: "gold" | "light";
  href?: Route | undefined;
}) {
  const base =
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-[filter,transform] active:scale-[0.98] [&_svg]:size-4";
  const tone =
    variant === "gold" ? "bg-gold text-[#2a1d05] shadow-card hover:brightness-105" : "bg-white text-[#4d1821] hover:bg-white/90";
  return (
    <Link href={href} className={cn(base, tone, className)}>
      <Coffee />
      {children}
    </Link>
  );
}

/**
 * The playful tier cards: coffee, pizza, phone fund, laptop fund.
 * With `onSelect` they act as a picker; otherwise each links to the donate page with its amount.
 */
export function DonationTiers({
  className,
  selected,
  onSelect,
  compact = false,
}: {
  className?: string | undefined;
  selected?: number | null | undefined;
  onSelect?: ((amount: number) => void) | undefined;
  compact?: boolean | undefined;
}) {
  return (
    <div
      role={onSelect ? "radiogroup" : undefined}
      aria-label={onSelect ? "Donation amount" : undefined}
      className={cn("stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}
    >
      {DONATION_TIERS.map((tier) => {
        const Icon = tier.icon;
        const active = onSelect !== undefined && selected === tier.amount;
        const inner = (
          <>
            <div className="flex items-center justify-between">
              <motion.span
                whileHover={{ rotate: -8, scale: 1.08 }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
                className={cn("grid place-items-center rounded-2xl bg-gold-subtle text-gold-fg", compact ? "size-9" : "size-11")}
              >
                <Icon className="size-5" />
              </motion.span>
              <span
                className={cn(
                  "num rounded-full px-2.5 py-1 text-xs font-semibold",
                  active ? "bg-gold text-[#2a1d05]" : "bg-surface-2 text-fg-2"
                )}
              >
                {formatDonation(tier.amount)}
              </span>
            </div>
            <p className={cn("font-semibold text-fg", compact ? "mt-3 text-sm" : "mt-4 text-[15px]")}>{tier.title}</p>
            {!compact && <p className="mt-1 text-[13px] text-fg-2">{tier.blurb}</p>}
          </>
        );
        const cls = cn(
          "lift group flex flex-col rounded-card border bg-surface text-left shadow-card",
          compact ? "p-4" : "p-5",
          active ? "border-gold ring-2 ring-gold/40" : "border-line"
        );
        return onSelect ? (
          <button
            key={tier.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelect(tier.amount)}
            className={cls}
          >
            {inner}
          </button>
        ) : (
          <Link key={tier.id} href={`/donate?amount=${tier.amount}` as Route} className={cls}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

const NUDGE_KEY = "ledger_support_nudge_hidden_until";

/**
 * Small, dismissible sidebar card. Hidden for 30 days after dismissal so it never nags.
 */
export function SupportNudge({ className }: { className?: string | undefined }) {
  const [hidden, setHidden] = React.useState(true);

  React.useEffect(() => {
    let until = 0;
    try {
      until = Number(localStorage.getItem(NUDGE_KEY) ?? 0);
    } catch {}
    // Reading browser storage after mount avoids a hydration mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(Date.now() < until);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(NUDGE_KEY, String(Date.now() + 30 * 24 * 60 * 60 * 1000));
    } catch {}
    setHidden(true);
  };

  if (hidden) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className={cn("relative rounded-2xl border border-gold/30 bg-gold-subtle p-4", className)}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide for now"
        className="absolute right-2 top-2 rounded-md p-1 text-fg-3 transition-colors hover:bg-surface/60 hover:text-fg"
      >
        <X className="size-3.5" />
      </button>
      <div className="flex items-center gap-2 text-sm font-semibold text-fg">
        <motion.span
          animate={{ rotate: [0, -10, 10, -6, 0] }}
          transition={{ duration: 1.2, delay: 1, repeat: Infinity, repeatDelay: 6 }}
          className="inline-flex"
        >
          <Coffee className="size-4 text-gold-fg" />
        </motion.span>
        Free, forever
      </div>
      <p className="mt-1 pr-3 text-xs text-fg-2">No ads, no data selling. If Calm Coins helps you, a coffee helps me.</p>
      <Link
        href="/support"
        className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-gold text-[13px] font-semibold text-[#2a1d05] transition hover:brightness-105"
      >
        <Heart className="heartbeat size-3.5 fill-current" /> Support
      </Link>
    </motion.div>
  );
}
