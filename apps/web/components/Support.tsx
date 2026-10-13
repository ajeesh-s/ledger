"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Heart, ExternalLink, X, Coffee } from "lucide-react";
import { DONATE_URL, DONATIONS_ENABLED, DONATION_TIERS } from "@/lib/donate";
import { cn } from "@/lib/utils";

/** Opens the donation page in a new tab, or shows "coming soon" when no link is configured. */
export function DonateButton({
  children = "Support Calm Coins",
  className,
  variant = "gold",
}: {
  children?: React.ReactNode;
  className?: string | undefined;
  variant?: "gold" | "light";
}) {
  const base =
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-[filter,transform] active:scale-[0.98] [&_svg]:size-4";
  const tone =
    variant === "gold" ? "bg-gold text-[#2a1d05] shadow-card hover:brightness-105" : "bg-white text-[#4d1821] hover:bg-white/90";

  if (!DONATIONS_ENABLED) {
    return (
      <span className={cn(base, tone, "cursor-not-allowed opacity-60", className)} title="Donation link coming soon">
        <Coffee /> Donations coming soon
      </span>
    );
  }
  return (
    <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={cn(base, tone, className)}>
      <Coffee />
      {children}
      <ExternalLink className="size-3.5! opacity-60" />
    </a>
  );
}

/** The playful tier cards: coffee, pizza, phone fund, laptop fund. */
export function DonationTiers({ className }: { className?: string | undefined }) {
  return (
    <div className={cn("stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {DONATION_TIERS.map((tier) => {
        const Icon = tier.icon;
        const inner = (
          <>
            <div className="flex items-center justify-between">
              <motion.span
                whileHover={{ rotate: -8, scale: 1.08 }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
                className="grid size-11 place-items-center rounded-2xl bg-gold-subtle text-gold-fg"
              >
                <Icon className="size-5" />
              </motion.span>
              <span className="num rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-fg-2">
                ~{tier.amount}
              </span>
            </div>
            <p className="mt-4 text-[15px] font-semibold text-fg">{tier.title}</p>
            <p className="mt-1 text-[13px] text-fg-2">{tier.blurb}</p>
          </>
        );
        // Only look clickable when there's somewhere to go.
        const cls = cn(
          "group flex flex-col rounded-card border border-line bg-surface p-5 text-left shadow-card",
          DONATIONS_ENABLED && "lift"
        );
        return DONATIONS_ENABLED ? (
          <a key={tier.id} href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={cls}>
            {inner}
          </a>
        ) : (
          <div key={tier.id} className={cls}>
            {inner}
          </div>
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
