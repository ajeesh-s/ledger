"use client";

/**
 * Small layout + display building blocks shared by every page.
 * Use these instead of re-styling headers, stat tiles, empty and loading states per page.
 */

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Logo ──────────────────────────────────────────────────────────────── */

export function LogoMark({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 148 148" aria-hidden className={cn("size-7", className)}>
      <g transform="translate(12,12) translate(-38,-38)">
        <path
          d="M136.8 63.2 A52 52 0 1 0 136.8 136.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="20"
          strokeLinecap="round"
        />
        <path
          d="M100 76 a24 24 0 1 0 0.001 0 Z M100 82.25 a17.75 17.75 0 1 0 0.001 0 Z M100 84.75 a15.25 15.25 0 1 0 0.001 0 Z"
          fill="currentColor"
          fillRule="evenodd"
        />
      </g>
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string | undefined; compact?: boolean | undefined }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-primary", className)}>
      <LogoMark />
      {!compact && <span className="text-[17px] font-semibold tracking-tight text-fg">Calm Coins</span>}
    </span>
  );
}

/* ── Scroll reveal ─────────────────────────────────────────────────────── */

/** Mount once per page: adds `in-view` to every `.reveal` group as it scrolls into view. */
export function RevealOnScroll() {
  React.useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal:not(.in-view)"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in-view");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}

/* ── Page header ───────────────────────────────────────────────────────── */

interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode | undefined;
  actions?: React.ReactNode | undefined;
  className?: string | undefined;
}

export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-fg-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ── Section header (inside a page) ───────────────────────────────────── */

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode | undefined;
  action?: React.ReactNode | undefined;
  className?: string | undefined;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-fg-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ── Animated value (count-up for formatted money/numbers) ─────────────── */

interface ParsedNumber {
  prefix: string;
  suffix: string;
  value: number;
  decimals: number;
  group: string;
  decimal: string;
}

/** Splits "−£3,915.00/day" into prefix/number/suffix, detecting group & decimal separators. */
function parseFormatted(text: string): ParsedNumber | null {
  const m = text.match(/^(.*?)(\d[\d.,\s\u00a0\u202f']*\d|\d)(\D*)$/);
  if (!m) return null;
  const [, prefix = "", run = "", suffix = ""] = m;
  // Words before the number usually mean a date or label ("Dec 2030") — don't count those up.
  if (/\p{L}{2,}/u.test(prefix)) return null;
  const seps = run.replace(/\d/g, "");
  let decimal = "";
  if (seps.length) {
    const last = seps[seps.length - 1]!;
    const tail = run.slice(run.lastIndexOf(last) + 1);
    const mixed = new Set(seps).size > 1;
    if ((last === "." || last === ",") && (mixed || (seps.length === 1 && tail.length <= 2))) decimal = last;
  }
  const [intPart = "", decPart = ""] = decimal ? [run.slice(0, run.lastIndexOf(decimal)), run.slice(run.lastIndexOf(decimal) + 1)] : [run, ""];
  const group = intPart.replace(/\d/g, "")[0] ?? "";
  const value = Number(`${intPart.replace(/\D/g, "")}.${decPart || "0"}`);
  if (!Number.isFinite(value)) return null;
  return { prefix, suffix, value, decimals: decPart.length, group, decimal };
}

function formatLike(p: ParsedNumber, v: number) {
  const fixed = Math.abs(v).toFixed(p.decimals);
  const [i = "0", d] = fixed.split(".");
  const grouped = p.group ? i.replace(/\B(?=(\d{3})+(?!\d))/g, p.group) : i;
  return `${p.prefix}${grouped}${d ? p.decimal + d : ""}${p.suffix}`;
}

/**
 * Renders a pre-formatted value (e.g. "£3,915.00") and counts up to it on mount and
 * whenever it changes. Falls back to plain text for anything it can't parse.
 */
export function AnimatedValue({ value, duration = 900 }: { value: string; duration?: number | undefined }) {
  const reduce = useReducedMotion();
  const parsed = React.useMemo(() => parseFormatted(value), [value]);
  const fromRef = React.useRef(0);
  const [display, setDisplay] = React.useState<string>(() => (parsed && !reduce ? formatLike(parsed, 0) : value));

  React.useEffect(() => {
    if (!parsed || reduce) {
      setDisplay(value);
      return;
    }
    const from = fromRef.current;
    const to = parsed.value;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const current = from + (to - from) * eased;
      fromRef.current = current;
      setDisplay(t >= 1 ? value : formatLike(parsed, current));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, parsed, reduce, duration]);

  return <span className="num">{display}</span>;
}

/* ── Stat card ─────────────────────────────────────────────────────────── */

type Tone = "neutral" | "positive" | "negative" | "warning" | "info" | "primary" | "gold";

const toneIcon: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-2",
  positive: "bg-positive-subtle text-positive",
  negative: "bg-negative-subtle text-negative",
  warning: "bg-warning-subtle text-warning",
  info: "bg-info-subtle text-info",
  primary: "bg-primary-subtle text-primary-subtle-fg",
  gold: "bg-gold-subtle text-gold-fg",
};

const toneValue: Partial<Record<Tone, string>> = {
  positive: "text-positive",
  negative: "text-negative",
};

interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode | undefined;
  icon?: LucideIcon | undefined;
  tone?: Tone | undefined;
  /** Colour the value itself with the tone (positive/negative only). */
  colorValue?: boolean | undefined;
  loading?: boolean | undefined;
  className?: string | undefined;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  colorValue = false,
  loading = false,
  className,
}: StatCardProps) {
  return (
    <div className={cn("lift rounded-card border border-line bg-surface p-4 shadow-card sm:p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-fg-2">{label}</span>
        {Icon && (
          <span className={cn("grid size-8 place-items-center rounded-lg", toneIcon[tone])}>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-28" />
      ) : (
        <div
          className={cn(
            "num mt-2 truncate text-[clamp(1rem,4.6vw,1.375rem)] font-semibold tracking-tight text-fg sm:text-2xl",
            colorValue && toneValue[tone]
          )}
        >
          {typeof value === "string" ? <AnimatedValue value={value} /> : value}
        </div>
      )}
      {hint && <div className="mt-1 text-xs text-fg-3">{hint}</div>}
    </div>
  );
}

/* ── Empty state ───────────────────────────────────────────────────────── */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon | undefined;
  title: React.ReactNode;
  description?: React.ReactNode | undefined;
  action?: React.ReactNode | undefined;
  className?: string | undefined;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {Icon && (
        <motion.span
          initial={{ opacity: 0, scale: 0.8, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className="mb-4 grid size-12 place-items-center rounded-2xl bg-surface-2 text-fg-3"
        >
          <Icon className="size-6" />
        </motion.span>
      )}
      <p className="text-[15px] font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-fg-2">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ── Skeleton ──────────────────────────────────────────────────────────── */

export function Skeleton({ className }: { className?: string | undefined }) {
  return <div className={cn("animate-pulse rounded-lg bg-surface-2", className)} />;
}

/* ── Segmented control (timeframes, type filters, view switches) ─────── */

interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: LucideIcon | undefined;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = "md",
  className,
  layoutId,
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  size?: "sm" | "md" | undefined;
  className?: string | undefined;
  /** Unique id when several controls are on one page. */
  layoutId?: string | undefined;
}) {
  const id = React.useId();
  return (
    <div
      role="radiogroup"
      className={cn(
        "scrollbar-none inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-surface-2 p-1",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]",
              active ? "text-fg" : "text-fg-2 hover:text-fg"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId ?? `seg-${id}`}
                className="absolute inset-0 rounded-lg bg-surface shadow-card"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            {Icon && <Icon className="relative size-3.5" />}
            <span className="relative">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ── Progress bar ──────────────────────────────────────────────────────── */

export function ProgressBar({
  value,
  max = 100,
  tone,
  className,
  color,
}: {
  value: number;
  max?: number | undefined;
  /** Defaults to primary, switching to warning ≥ 85% and negative > 100%. */
  tone?: "primary" | "positive" | "warning" | "negative" | undefined;
  className?: string | undefined;
  /** Explicit colour (e.g. a category colour) overriding tone. */
  color?: string | undefined;
}) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  const autoTone = pct > 100 ? "negative" : pct >= 85 ? "warning" : "primary";
  const t = tone ?? autoTone;
  const bar = {
    primary: "bg-primary",
    positive: "bg-positive",
    warning: "bg-warning",
    negative: "bg-negative",
  }[t];
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}
    >
      <motion.div
        className={cn("h-full rounded-full", !color && bar)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        style={{ backgroundColor: color }}
      />
    </div>
  );
}

/* ── Icon tile (leading icon in list rows) ─────────────────────────────── */

export function IconTile({
  icon: Icon,
  tone = "neutral",
  className,
}: {
  icon: LucideIcon;
  tone?: Tone | undefined;
  className?: string | undefined;
}) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", toneIcon[tone], className)}>
      <Icon className="size-4" />
    </span>
  );
}
