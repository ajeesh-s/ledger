"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, ShieldCheck, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { SectionHeader } from "@/components/ui/kit";
import { checkAmount, checkInt } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { CurrencySelect, MoneyInput, useToday, useTrackToolOnce } from "../_components/inputs";
import { computeSafeToSpendTool } from "../_lib/safe-to-spend";
import { currencySymbol, formatMinor, type ToolCurrency } from "../_lib/money";
import { encodeSafeParams, safeShareText, type SafeKey, type SafeShareState } from "../_lib/share-params";
import { toolShareUrl, ToolSharePanel, useSyncQuery } from "../_components/ToolShare";

type Key = SafeKey;

const FIELDS: Array<{ key: Key; label: string; hint: string; required?: boolean }> = [
  { key: "takeHome", label: "Monthly take-home pay", hint: "What lands in your account after tax.", required: true },
  { key: "bills", label: "Bills and fixed costs", hint: "Rent, utilities, phone, subscriptions, insurance." },
  { key: "debts", label: "Debt minimum payments", hint: "Credit cards, loans, buy now pay later." },
  { key: "savings", label: "Savings goal this month", hint: "What you want to put aside before spending." },
  { key: "spent", label: "Already spent this cycle", hint: "Day-to-day spending since your last payday." },
];

const EXAMPLE: Record<Key, string> = { takeHome: "3200", bills: "1450", debts: "310", savings: "300", spent: "420" };

// Segment colours on the dark hero surface (same family as the dashboard hero).
const SEGMENTS = {
  bills: { label: "Bills and fixed costs", dot: "bg-[#e3c67f]" },
  debts: { label: "Debt minimums", dot: "bg-[#ff9a9f]" },
  savings: { label: "Savings goal", dot: "bg-[#9fd8c0]" },
  spent: { label: "Already spent", dot: "bg-white/45" },
} as const;

const PATH = "/tools/safe-to-spend-calculator";

/** `initial` comes from a shared link (already validated); otherwise the example is shown. */
export function SafeToSpendCalculator({ initial }: { initial?: SafeShareState | null }) {
  const [values, setValues] = useState<Record<Key, string>>(initial?.values ?? EXAMPLE);
  const [payday, setPayday] = useState(initial?.payday ?? "25");
  const [currency, setCurrency] = useState<ToolCurrency>(initial?.currency ?? "USD");
  const trackUsed = useTrackToolOnce("safe-to-spend-calculator");
  const [touched, setTouched] = useState(false);
  const markUsed = () => {
    trackUsed();
    setTouched(true);
  };
  // "Today" comes from the visitor's clock, so compute after hydration.
  const today = useToday();

  const symbol = currencySymbol(currency);
  const money = (m: bigint) => formatMinor(m, currency);

  const checks = useMemo(() => {
    const amount = (k: Key, required = false) =>
      checkAmount(values[k], currency, required ? {} : { optional: true, allowZero: true });
    return {
      takeHome: amount("takeHome", true),
      bills: amount("bills"),
      debts: amount("debts"),
      savings: amount("savings"),
      spent: amount("spent"),
      payday: checkInt(payday, 1, 31, "Enter a day from 1 to 31."),
    };
  }, [values, payday, currency]);

  const result = useMemo(() => {
    const c = checks;
    if (!today || !c.takeHome.ok || !c.bills.ok || !c.debts.ok || !c.savings.ok || !c.spent.ok || !c.payday.ok) return null;
    return computeSafeToSpendTool({
      takeHomeMinor: c.takeHome.value.minor,
      billsMinor: c.bills.value.minor,
      debtMinimumsMinor: c.debts.value.minor,
      savingsMinor: c.savings.value.minor,
      spentMinor: c.spent.value.minor,
      payday: c.payday.value,
      today,
      currency,
    });
  }, [checks, today, currency]);

  const errorOf = (k: Key | "payday") => {
    const c = checks[k];
    return c.ok ? undefined : c.error;
  };
  const allValid = Object.values(checks).every((c) => c.ok);

  // Shareable link: the inputs live in the query string.
  const query = useMemo(() => encodeSafeParams({ values, payday, currency }), [values, payday, currency]);
  useSyncQuery(query, touched);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      {/* ── Inputs ─────────────────────────────────────────────────── */}
      <Card className="space-y-4">
        <SectionHeader title="Your month" description="We've filled in an example — replace it with your numbers." />
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label} htmlFor={`sts-${f.key}`} hint={f.hint} error={errorOf(f.key)}>
            <MoneyInput
              id={`sts-${f.key}`}
              symbol={symbol}
              value={values[f.key]}
              invalid={!!errorOf(f.key)}
              onChange={(v) => {
                markUsed();
                setValues((s) => ({ ...s, [f.key]: v }));
              }}
            />
          </Field>
        ))}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Payday (day of month)" htmlFor="sts-payday" hint="Late-month paydays move to the last day in short months." error={errorOf("payday")}>
            <Input
              id="sts-payday"
              inputMode="numeric"
              autoComplete="off"
              value={payday}
              aria-invalid={!!errorOf("payday")}
              onChange={(e) => {
                markUsed();
                setPayday(e.target.value);
              }}
              className="num"
            />
          </Field>
          <CurrencySelect
            id="sts-currency"
            value={currency}
            onChange={(c) => {
              markUsed();
              setCurrency(c);
            }}
          />
        </div>
      </Card>

      {/* ── Result ─────────────────────────────────────────────────── */}
      <section aria-labelledby="sts-result" aria-live="polite" className="lg:sticky lg:top-24">
        <div className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
          <h2 id="sts-result" className="flex items-center gap-2 text-sm font-medium text-white/75">
            <ShieldCheck className="size-4" aria-hidden />
            Safe to spend per day
          </h2>
          {!result ? (
            allValid ? (
              <div className="mt-3 h-14 w-48 animate-pulse rounded-xl bg-white/15" />
            ) : (
              <p className="mt-3 flex items-start gap-2 text-sm text-white/85">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                Fix the highlighted fields to see what&apos;s safe to spend.
              </p>
            )
          ) : (
            <ResultBody result={result} money={money} takeHomeMinor={checks.takeHome.ok ? checks.takeHome.value.minor : 0n} breakdown={{
              bills: checks.bills.ok ? checks.bills.value.minor : 0n,
              debts: checks.debts.ok ? checks.debts.value.minor : 0n,
              savings: checks.savings.ok ? checks.savings.value.minor : 0n,
              spent: checks.spent.ok ? checks.spent.value.minor : 0n,
            }} />
          )}
        </div>
      </section>

      {result && (
        <div className="min-w-0 lg:col-span-2">
          <ToolSharePanel
            url={toolShareUrl(PATH, query)}
            text={`${safeShareText(result, currency)} Check yours free 👉`}
            where="safe_tool"
            title="Safe-to-spend calculator"
          />
        </div>
      )}
    </div>
  );
}

function ResultBody({
  result,
  money,
  takeHomeMinor,
  breakdown,
}: {
  result: ReturnType<typeof computeSafeToSpendTool>;
  money: (m: bigint) => string;
  takeHomeMinor: bigint;
  breakdown: Record<keyof typeof SEGMENTS, bigint>;
}) {
  const total = Number(takeHomeMinor);
  const pct = (v: bigint) => (total > 0 ? Math.max(0, Math.min(100, (Number(v) / total) * 100)) : 0);
  const leftMinor = result.remainingMinor > 0n ? result.remainingMinor : 0n;
  const paydayLabel = result.nextPayday.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const problem = result.overCommitted || result.overspent;

  // Segments fill the bar in order and stop at 100%.
  let used = 0;
  const segs = [
    ...(Object.keys(SEGMENTS) as Array<keyof typeof SEGMENTS>).map((k) => ({ key: k, cls: SEGMENTS[k].dot, w: pct(breakdown[k]) })),
    { key: "left", cls: "bg-white", w: pct(leftMinor) },
  ].map((s) => {
    const w = Math.min(s.w, 100 - used);
    used += w;
    return { ...s, w };
  });

  return (
    <>
      <p className={cn("num mt-2 text-[44px] font-semibold leading-none tracking-tight sm:text-6xl", problem && "text-[#ffb3b7]")}>
        {money(result.perDayMinor)}
      </p>
      <p className="mt-3 flex items-start gap-1.5 text-sm text-white/75">
        <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <span className="num font-semibold text-white">{money(leftMinor)}</span> left for the next {result.daysLeft} day
          {result.daysLeft === 1 ? "" : "s"} (including today). Next payday: {paydayLabel}.
        </span>
      </p>
      {problem && (
        <p className="mt-3 rounded-xl bg-white/10 p-3 text-sm text-white ring-1 ring-white/15">
          {result.overCommitted
            ? `Your bills, debt payments and savings goal add up to more than your pay — ${money(-result.spendableMinor)} short before any spending. Trim the savings goal or a fixed cost to make room.`
            : `You've spent ${money(-result.remainingMinor)} more than this cycle allows. Keep spending minimal until payday, or take it from your savings goal.`}
        </p>
      )}

      <div className="mt-6 space-y-4 rounded-2xl bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur-sm sm:p-5">
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
          {segs.map((s, i) =>
            s.w > 0 ? (
              <motion.span
                key={s.key}
                className={s.cls}
                initial={{ width: 0 }}
                animate={{ width: `${s.w}%` }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
              />
            ) : null,
          )}
        </div>
        <dl className="space-y-2.5 text-sm">
          <Row label="Take-home pay" value={money(takeHomeMinor)} />
          {(Object.keys(SEGMENTS) as Array<keyof typeof SEGMENTS>).map((k) => (
            <Row key={k} dot={SEGMENTS[k].dot} label={SEGMENTS[k].label} value={`− ${money(breakdown[k])}`} />
          ))}
          <div className="border-t border-white/15 pt-2.5">
            <Row dot="bg-white" label="Left until payday" value={money(result.remainingMinor)} strong />
          </div>
        </dl>
      </div>
    </>
  );
}

function Row({ label, value, dot, strong }: { label: string; value: string; dot?: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex items-center gap-2 text-white/70">
        <span className={cn("size-2 shrink-0 rounded-full", dot ?? "bg-transparent")} aria-hidden />
        {label}
      </dt>
      <dd className={cn("num text-right", strong ? "font-semibold text-white" : "text-white/90")}>{value}</dd>
    </div>
  );
}
