"use client";

/**
 * Guided product tour. Walks through the real app page by page, spotlighting
 * elements marked with `data-tour="…"`. Steps whose element isn't on screen
 * (e.g. an empty state) fall back to a centred card, so the tour never breaks.
 */

import * as React from "react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  BarChart3,
  Compass,
  Heart,
  LayoutDashboard,
  PiggyBank,
  Plus,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  TrendingDown,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";

export interface TourStep {
  id: string;
  route?: Route;
  /** Value of the data-tour attribute to spotlight. */
  target?: string;
  icon: LucideIcon;
  title: string;
  body: string;
  /** Shown instead of `body` when the target isn't on the page (e.g. nothing added yet). */
  emptyBody?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    icon: Compass,
    title: "Welcome to Calm Coins",
    body: "A one-minute tour of how Calm Coins helps you budget from payday to payday. Use the arrow keys or the buttons below.",
  },
  {
    id: "safe-to-spend",
    route: "/dashboard",
    target: "safe-to-spend",
    icon: ShieldCheck,
    title: "Safe to spend",
    body: "Your most important number: what's left of your monthly income after debt minimums and budgeted envelopes. This is yours to spend freely.",
  },
  {
    id: "stats",
    route: "/dashboard",
    target: "stats",
    icon: LayoutDashboard,
    title: "Your month at a glance",
    body: "Spending today, income, total spending and net cashflow. Switch the period with Today, Week, Month or Pay cycle at the top.",
  },
  {
    id: "spending",
    route: "/dashboard",
    target: "spending",
    icon: BarChart3,
    title: "Where your money went",
    body: "Spending by category next to your latest transactions, so surprises stand out straight away.",
  },
  {
    id: "new-transaction",
    route: "/dashboard",
    target: "new-transaction",
    icon: Plus,
    title: "Log money in seconds",
    body: "Add an expense or income here. On a computer, just press N from anywhere. Everything updates instantly.",
  },
  {
    id: "tx-filters",
    route: "/transactions",
    target: "tx-filters",
    icon: Search,
    title: "Find anything",
    body: "Search notes and filter by type, account, category or pay cycle. Export what you see to CSV.",
  },
  {
    id: "tx-list",
    route: "/transactions",
    target: "tx-list",
    icon: ArrowLeftRight,
    title: "Your ledger",
    body: "Transactions grouped by day with a daily total. Tap any one to edit or delete it.",
    emptyBody: "Once you log something, your transactions show up here grouped by day. Tap any one to edit or delete it.",
  },
  {
    id: "budget-cycle",
    route: "/budget",
    target: "budget-cycle",
    icon: PiggyBank,
    title: "Budget by pay cycle",
    body: "Your budget runs from one payday to the next, so it matches the money you actually have. Here's how much is still waiting for a job.",
  },
  {
    id: "budget-envelopes",
    route: "/budget",
    target: "budget-envelopes",
    icon: PiggyBank,
    title: "Envelopes",
    body: "Give each category an amount. Bars turn amber near the limit and red when you overspend. Try 'Suggest amounts' for a head start.",
    emptyBody: "Give each category an amount for the pay cycle. Bars turn amber near the limit and red when you overspend.",
  },
  {
    id: "accounts",
    route: "/accounts",
    target: "accounts",
    icon: Wallet,
    title: "Accounts",
    body: "Where your money lives: everyday, bills, savings. Every transaction belongs to one, and Transfer moves money between them.",
    emptyBody: "Where your money lives: everyday, bills, savings. Add your first account here. Every transaction belongs to one.",
  },
  {
    id: "debts",
    route: "/debts",
    target: "debt-plan",
    icon: TrendingDown,
    title: "Plan your way out of debt",
    body: "Compare Avalanche (pay the least interest) with Snowball (quick wins). Add an extra monthly amount to see how much sooner you'll be debt-free.",
    emptyBody: "No debts yet, which is great. If you add one (a card, loan or overdraft), this page compares Avalanche and Snowball and shows your debt-free date.",
  },
  {
    id: "subscriptions",
    route: "/subscriptions",
    target: "subs-list",
    icon: Repeat,
    title: "Recurring bills",
    body: "Subscriptions and bills in the order they'll charge you, with the yearly cost. Pause one or mark it paid in a tap.",
    emptyBody: "Add subscriptions and bills here to see them in the order they'll charge you, with the yearly cost.",
  },
  {
    id: "insights",
    route: "/insights",
    target: "insights",
    icon: BarChart3,
    title: "Insights",
    body: "Plain-language tips about your money, like a category that's creeping up or a budget that needs attention.",
    emptyBody: "Plain-language tips about your money appear here once you've logged a few transactions.",
  },
  {
    id: "settings",
    route: "/settings",
    target: "settings-money",
    icon: Settings,
    title: "Make it yours",
    body: "Set your currency, payday and usual income. This powers Safe to spend. Categories and light or dark mode live here too.",
  },
  {
    id: "done",
    target: "tour-button",
    icon: Heart,
    title: "You're all set",
    body: "Replay this tour any time from here. Calm Coins is free forever. If it helps you, you can support it from the Support page.",
  },
];

/** Per-user browser cache of "tour done" (the server flag on the user is the source of truth). */
export const TOUR_SEEN_KEY = "ledger_tour_seen";

const PAD = 8;

function findTarget(id: string): HTMLElement | null {
  const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`));
  return (
    els.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    }) ?? null
  );
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function ProductTour({ open, onClose }: { open: boolean; onClose: (completed: boolean) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [index, setIndex] = React.useState(0);
  const [rect, setRect] = React.useState<Rect | null>(null);
  const [searching, setSearching] = React.useState(false);
  const [viewport, setViewport] = React.useState({ w: 1280, h: 800 });
  const targetRef = React.useRef<HTMLElement | null>(null);

  const step = TOUR_STEPS[index]!;
  const isLast = index === TOUR_STEPS.length - 1;

  // Restart from the beginning every time the tour is opened.
  React.useEffect(() => {
    if (open) {
      setIndex(0);
    }
  }, [open]);

  // Navigate to the step's page when needed.
  React.useEffect(() => {
    if (open && step.route && pathname !== step.route) {
      router.push(step.route);
    }
  }, [open, step, pathname, router]);

  // Find the step's element (pages load data, so poll briefly), then scroll it into view.
  React.useEffect(() => {
    if (!open) return;
    targetRef.current = null;
    setRect(null);
    if (!step.target || (step.route && pathname !== step.route)) {
      setSearching(!!step.target);
      return;
    }
    setSearching(true);
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      const el = findTarget(step.target!);
      if (el) {
        targetRef.current = el;
        if (window.innerWidth < 640) {
          // Phones: keep the element near the top so the docked guide card doesn't cover it.
          const r = el.getBoundingClientRect();
          const fixedParent = el.closest("nav, header");
          if (!fixedParent) window.scrollTo({ top: window.scrollY + r.top - 72, behavior: "smooth" });
        } else {
          const r = el.getBoundingClientRect();
          // Tall sections: show their top instead of their middle.
          if (r.height > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + r.top - 96, behavior: "smooth" });
          else el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
        // Let smooth scroll and the page's entrance animation settle before measuring.
        timer = setTimeout(() => setSearching(false), 450);
        return;
      }
      if (++tries > 30) {
        setSearching(false); // Not on screen (e.g. empty state) → centred card.
        return;
      }
      timer = setTimeout(look, 100);
    };
    timer = setTimeout(look, 150);
    return () => clearTimeout(timer);
  }, [open, step, pathname]);

  // Track the element's position while the step is shown.
  React.useEffect(() => {
    if (!open) return;
    let raf = 0;
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el = targetRef.current;
      if (el && el.isConnected) {
        const r = el.getBoundingClientRect();
        setRect((prev) =>
          prev && Math.abs(prev.top - r.top) < 0.5 && Math.abs(prev.left - r.left) < 0.5 && prev.width === r.width && prev.height === r.height
            ? prev
            : { top: r.top, left: r.left, width: r.width, height: r.height }
        );
      }
      raf = requestAnimationFrame(measure);
    };
    raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [open, index]);

  const finish = React.useCallback(
    (completed: boolean) => {
      track(completed ? "tour_completed" : "tour_skipped");
      onClose(completed);
    },
    [onClose]
  );

  const next = React.useCallback(() => {
    if (isLast) finish(true);
    else setIndex((i) => i + 1);
  }, [isLast, finish]);
  const back = React.useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
      // Enter on a focused button (Back, Close…) should press that button, not skip ahead.
      else if (e.key === "ArrowRight" || (e.key === "Enter" && !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, back, finish]);

  if (!open) return null;

  const showSpot = !!rect && !searching && !!targetRef.current;
  // Keep the highlight inside the viewport so its outline is always visible.
  const spot = showSpot
    ? (() => {
        const top = Math.max(8, rect!.top - PAD);
        const bottom = Math.min(viewport.h - 8, rect!.top + rect!.height + PAD);
        return { top, left: rect!.left - PAD, width: rect!.width + PAD * 2, height: Math.max(0, bottom - top) };
      })()
    : null;

  const mobile = viewport.w < 640;
  const cardW = Math.min(360, viewport.w - 24);
  let cardStyle: { top?: number; left?: number; width?: number };
  const dockTop = mobile && !!spot && spot.top > viewport.h / 2;
  if (mobile) {
    cardStyle = dockTop ? { top: 64 } : {};
  } else if (spot) {
    const below = spot.top + spot.height + 14;
    const estH = 230;
    const fitsBelow = below + estH < viewport.h;
    const fitsAbove = spot.top - 14 - estH > 0;
    const left = Math.min(Math.max(12, spot.left + spot.width / 2 - cardW / 2), viewport.w - cardW - 12);
    if (fitsBelow) cardStyle = { top: below, left, width: cardW };
    else if (fitsAbove) cardStyle = { top: spot.top - 14 - estH, left, width: cardW };
    else cardStyle = { top: Math.max(12, viewport.h - estH - 24), left: viewport.w - cardW - 24, width: cardW };
  } else {
    cardStyle = { top: viewport.h / 2 - 130, left: viewport.w / 2 - cardW / 2, width: cardW };
  }

  const Icon = step.icon;
  const progress = ((index + 1) / TOUR_STEPS.length) * 100;

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Product tour">
      {/* Dim layer — a spotlight hole when there's a target, otherwise a full veil. */}
      <AnimatePresence>
        {spot ? (
          <motion.div
            key="spot"
            className="pointer-events-none absolute rounded-2xl"
            initial={{ opacity: 0, ...spot }}
            animate={{ opacity: 1, ...spot }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
            style={{ boxShadow: "0 0 0 9999px rgb(18 12 13 / 0.6)" }}
          >
            <motion.span
              className="absolute inset-0 rounded-2xl ring-2 ring-[#e3c67f]"
              animate={{ opacity: [0.9, 0.35, 0.9] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="veil"
            className="absolute inset-0 bg-[#120c0d]/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>

      {/* Guide card */}
      <motion.div
        key={step.id}
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        style={cardStyle}
        className={cn(
          "absolute rounded-2xl border border-line bg-surface p-5 text-fg shadow-overlay",
          mobile && "inset-x-3",
          mobile && !dockTop && "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]"
        )}
      >
        <button
          type="button"
          onClick={() => finish(false)}
          className="absolute right-3 top-3 rounded-lg p-1.5 text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
          aria-label="Close tour"
        >
          <X className="size-4" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary-subtle-fg">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-fg-3">
              Step {index + 1} of {TOUR_STEPS.length}
            </p>
            <h2 className="truncate text-base font-semibold tracking-tight">{step.title}</h2>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-fg-2">
          {step.target && !searching && !showSpot && step.emptyBody ? step.emptyBody : step.body}
        </p>

        <div className="mt-4 h-1 overflow-hidden rounded-full bg-surface-2">
          <motion.div
            className="h-full rounded-full bg-accent"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {index === 0 ? (
            <button
              type="button"
              onClick={() => finish(false)}
              className="h-9 rounded-lg px-2 text-[13px] font-medium text-fg-2 transition-colors hover:text-fg"
            >
              Maybe later
            </button>
          ) : (
            <button
              type="button"
              onClick={back}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <ArrowLeft className="size-4" /> Back
            </button>
          )}
          <button
            type="button"
            onClick={next}
            autoFocus
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-[13px] font-medium text-on-primary shadow-card transition-colors hover:bg-primary-hover"
          >
            {index === 0 ? "Start tour" : isLast ? "Finish" : "Next"}
            {!isLast && <ArrowRight className="size-4" />}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
