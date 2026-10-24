"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { PieChart, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { SectionHeader, SegmentedControl } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import { toAmountInput } from "@/lib/validation";
import { CurrencySelect, MoneyInput, useTrackToolOnce } from "../_components/inputs";
import {
  BUCKETS,
  PRESETS,
  computeSplit,
  validateSplitForm,
  type Bucket,
  type BucketResult,
  type SplitResult,
} from "../_lib/budget-split";
import { currencySymbol, formatMinor, type ToolCurrency } from "../_lib/money";

const INFO: Record<Bucket, { label: string; examples: string; hero: string; color: string }> = {
  needs: { label: "Needs", examples: "Rent, groceries, utilities, transport, insurance, minimum debt payments.", hero: "bg-[#e3c67f]", color: "var(--chart-2)" },
  wants: { label: "Wants", examples: "Eating out, shopping, hobbies, streaming, holidays.", hero: "bg-[#ff9a9f]", color: "var(--chart-1)" },
  savings: { label: "Savings & debt", examples: "Emergency fund, retirement, extra debt payments.", hero: "bg-[#9fd8c0]", color: "var(--chart-3)" },
};

type Period = "monthly" | "yearly";

export function BudgetSplitCalculator() {
  const [period, setPeriod] = useState<Period>("monthly");
  const [income, setIncome] = useState("4000");
  const [split, setSplit] = useState<Record<Bucket, string>>({ needs: "50", wants: "30", savings: "20" });
  const [actualNeeds, setActualNeeds] = useState("2250");
  const [actualWants, setActualWants] = useState("1050");
  const [currency, setCurrency] = useState<ToolCurrency>("USD");
  const markUsed = useTrackToolOnce("50-30-20");

  const symbol = currencySymbol(currency);
  const money = (m: bigint) => formatMinor(m, currency);

  const validation = useMemo(
    () => validateSplitForm({ income, period, split, actualNeeds, actualWants }, currency),
    [income, period, split, actualNeeds, actualWants, currency],
  );
  const result = useMemo(() => (validation.input ? computeSplit(validation.input) : null), [validation]);
  const { errors } = validation;
  const activePreset = PRESETS.find((p) => BUCKETS.every((b) => split[b].trim() === String(p.split[b])))?.label ?? "custom";

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    markUsed();
    set(v);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        {/* ── Inputs ─────────────────────────────────────────────────── */}
        <Card className="space-y-5">
          <SectionHeader title="Your income" description="We've filled in an example — replace it with your numbers." />
          <div className="space-y-2">
            <SegmentedControl<Period>
              value={period}
              onChange={(p) => {
                markUsed();
                // Keep the same pay when switching, just entered the other way.
                const c = validation.input;
                if (c && p !== period) {
                  const r = computeSplit(c);
                  setIncome(stripZeros(p === "yearly" ? r.yearlyMinor : r.monthlyMinor, currency));
                }
                setPeriod(p);
              }}
              options={[
                { value: "monthly", label: "Monthly" },
                { value: "yearly", label: "Yearly" },
              ]}
              size="sm"
              layoutId="split-period"
            />
            <Field
              label={period === "monthly" ? "Monthly take-home pay" : "Yearly take-home pay"}
              htmlFor="split-income"
              hint="What lands in your account after tax."
              error={errors.income}
            >
              <MoneyInput id="split-income" symbol={symbol} value={income} invalid={!!errors.income} onChange={touch(setIncome)} />
            </Field>
          </div>

          <fieldset className="space-y-3 border-t border-line pt-5">
            <legend className="sr-only">Budget split</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold tracking-tight text-fg">Your split</h3>
              <SegmentedControl<string>
                value={activePreset}
                onChange={(label) => {
                  const p = PRESETS.find((x) => x.label === label);
                  if (!p) return;
                  markUsed();
                  setSplit({ needs: String(p.split.needs), wants: String(p.split.wants), savings: String(p.split.savings) });
                }}
                options={[...PRESETS.map((p) => ({ value: p.label, label: p.label })), ...(activePreset === "custom" ? [{ value: "custom", label: "Custom" }] : [])]}
                size="sm"
                layoutId="split-preset"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {BUCKETS.map((b) => (
                <Field key={b} label={INFO[b].label} htmlFor={`split-${b}`} error={errors[b]}>
                  <div className="relative">
                    <Input
                      id={`split-${b}`}
                      inputMode="numeric"
                      autoComplete="off"
                      value={split[b]}
                      aria-invalid={!!errors[b] || !!errors.splitTotal}
                      aria-describedby={errors.splitTotal ? "split-total-error" : undefined}
                      onChange={(e) => touch(setSplit)({ ...split, [b]: e.target.value })}
                      className="num pr-8"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3" aria-hidden>
                      %
                    </span>
                  </div>
                </Field>
              ))}
            </div>
            {errors.splitTotal ? (
              <p id="split-total-error" className="text-xs text-negative">
                {errors.splitTotal}
              </p>
            ) : (
              <p className="text-xs text-fg-3">Whole percentages that add up to 100%.</p>
            )}
          </fieldset>

          <div className="space-y-3 border-t border-line pt-5">
            <SectionHeader title="Your actual spending" description="Optional, per month. Leave blank to see the targets only." />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Needs" htmlFor="split-actual-needs" error={errors.actualNeeds} hint="Bills and essentials.">
                <MoneyInput id="split-actual-needs" symbol={symbol} value={actualNeeds} invalid={!!errors.actualNeeds} onChange={touch(setActualNeeds)} placeholder="Optional" />
              </Field>
              <Field label="Wants" htmlFor="split-actual-wants" error={errors.actualWants} hint="Everything non-essential.">
                <MoneyInput id="split-actual-wants" symbol={symbol} value={actualWants} invalid={!!errors.actualWants} onChange={touch(setActualWants)} placeholder="Optional" />
              </Field>
            </div>
          </div>

          <div className="border-t border-line pt-5">
            <div className="sm:w-64">
              <CurrencySelect id="split-currency" value={currency} onChange={touch(setCurrency)} />
            </div>
          </div>
        </Card>

        {/* ── Targets ────────────────────────────────────────────────── */}
        <section aria-labelledby="split-result" aria-live="polite" className="lg:sticky lg:top-24">
          <div className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
            <h2 id="split-result" className="flex items-center gap-2 text-sm font-medium text-white/75">
              <PieChart className="size-4" aria-hidden />
              Your monthly budget
            </h2>
            {!result ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-white/85">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                Fix the highlighted fields to see your budget split.
              </p>
            ) : (
              <Targets result={result} money={money} />
            )}
          </div>
        </section>
      </div>

      {result && <Comparison result={result} money={money} />}
    </div>
  );
}

/** Minor units → plain input text without trailing zero decimals ("4000", "4166.67"). */
function stripZeros(minor: bigint, currency: string): string {
  return toAmountInput(minor, currency).replace(/\.0+$/, "");
}

function Targets({ result, money }: { result: SplitResult; money: (m: bigint) => string }) {
  return (
    <>
      <p className="num mt-2 text-[40px] font-semibold leading-none tracking-tight sm:text-5xl">{money(result.monthlyMinor)}</p>
      <p className="mt-2 text-sm text-white/75">
        Take-home pay a month · <span className="num">{money(result.yearlyMinor)}</span> a year
      </p>

      <div className="mt-6 space-y-4 rounded-2xl bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur-sm sm:p-5">
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
          {BUCKETS.map((b, i) =>
            result.buckets[b].percent > 0 ? (
              <motion.span
                key={b}
                className={INFO[b].hero}
                initial={{ width: 0 }}
                animate={{ width: `${result.buckets[b].percent}%` }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
              />
            ) : null,
          )}
        </div>
        <dl className="space-y-3 text-sm">
          {BUCKETS.map((b) => {
            const r = result.buckets[b];
            return (
              <div key={b} className="flex items-start justify-between gap-4">
                <dt className="flex min-w-0 items-start gap-2 text-white/75">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", INFO[b].hero)} aria-hidden />
                  <span>
                    <span className="font-medium text-white">{INFO[b].label}</span> <span className="num">{r.percent}%</span>
                    <span className="block text-xs text-white/60">{INFO[b].examples}</span>
                  </span>
                </dt>
                <dd className="shrink-0 text-right">
                  <span className="num block font-semibold text-white">{money(r.targetMinor)}</span>
                  <span className="num block text-xs text-white/60">{money(r.targetYearlyMinor)}/yr</span>
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </>
  );
}

function Comparison({ result, money }: { result: SplitResult; money: (m: bigint) => string }) {
  const any = BUCKETS.some((b) => result.buckets[b].actualMinor !== null);
  return (
    <Card className="space-y-5">
      <SectionHeader
        title="Targets vs your spending"
        description={any ? "Bars show each amount as a share of your monthly pay; the line marks the target." : "Add your actual needs and wants above to compare them with the targets."}
      />
      {result.overspending && (
        <div className="flex items-start gap-3 rounded-xl bg-negative-subtle p-3.5 text-sm text-fg">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-negative" aria-hidden />
          <p>
            Your needs and wants add up to {money(-(result.buckets.savings.actualMinor ?? 0n))} more than your pay, so
            nothing is left for savings or debt. Start with the wants — they&apos;re the quickest to change.
          </p>
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-3">
        {BUCKETS.map((b) => (
          <BucketRow key={b} r={result.buckets[b]} money={money} />
        ))}
      </ul>
    </Card>
  );
}

function BucketRow({ r, money }: { r: BucketResult; money: (m: bigint) => string }) {
  const info = INFO[r.bucket];
  const actualPct = r.actualPercent === null ? null : Math.max(0, Math.min(100, r.actualPercent));
  const badge =
    r.status === null ? null : r.status === "on-target" ? (
      <Badge variant="positive">On target</Badge>
    ) : r.status === "over" ? (
      <Badge variant={r.bucket === "savings" ? "positive" : "warning"}>Over</Badge>
    ) : (
      <Badge variant={r.bucket === "savings" ? "warning" : "positive"}>Under</Badge>
    );
  return (
    <li className="rounded-2xl border border-line bg-surface-2/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: info.color }} aria-hidden />
          {info.label}
        </h3>
        {badge}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-xs text-fg-3">Target ({r.percent}%)</dt>
          <dd className="num font-semibold text-fg">{money(r.targetMinor)}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-3">{r.bucket === "savings" ? "Left for it" : "You spend"}</dt>
          <dd className={cn("num font-semibold", r.actualMinor !== null && r.actualMinor < 0n ? "text-negative" : "text-fg")}>
            {r.actualMinor === null ? "—" : `${money(r.actualMinor)} (${r.actualPercent}%)`}
          </dd>
        </div>
      </dl>
      <div
        className="relative mt-3 h-2.5 rounded-full bg-surface-3"
        role="img"
        aria-label={
          actualPct === null
            ? `${info.label} target ${r.percent}% of pay`
            : `${info.label}: ${r.actualPercent}% of pay against a ${r.percent}% target`
        }
      >
        {actualPct !== null && (
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: info.color }}
            initial={{ width: 0 }}
            animate={{ width: `${actualPct}%` }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
        <span className="absolute -top-1 h-[18px] w-0.5 rounded-full bg-fg" style={{ left: `calc(${r.percent}% - 1px)` }} aria-hidden />
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-fg-2">{guidance(r, money)}</p>
    </li>
  );
}

function guidance(r: BucketResult, money: (m: bigint) => string): string {
  if (r.status === null || r.diffMinor === null) {
    return r.bucket === "savings"
      ? "Enter both needs and wants to see what's left for savings and debt."
      : `Aim to keep ${r.bucket} at about ${money(r.targetMinor)} a month.`;
  }
  const d = money(r.diffMinor < 0n ? -r.diffMinor : r.diffMinor);
  if (r.status === "on-target") return "Right on target — keep it up.";
  if (r.bucket === "needs") {
    return r.status === "over"
      ? `${d} over the target. Housing and transport are usually the biggest levers — or try a 60/20/20 split while you adjust.`
      : `${d} under the target. Nice — that room can go to savings or debt.`;
  }
  if (r.bucket === "wants") {
    return r.status === "over"
      ? `${d} over the target. Trimming that much a month gets you back to ${r.percent}%.`
      : `${d} under the target — more room for savings and debt.`;
  }
  return r.status === "over"
    ? `${d} more than the target goes to savings and debt. Great work.`
    : `${d} short of the target. Small cuts to wants are the easiest way to close the gap.`;
}
