"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { PiggyBank, Plus, Repeat, Trash2, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SectionHeader } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import { CurrencySelect, MoneyInput, useTrackToolOnce } from "../_components/inputs";
import {
  BILLING_CYCLES,
  LONG_RUN_YEARS,
  MAX_SUBSCRIPTIONS,
  summariseSubscriptions,
  validateSubscriptionRows,
  type BillingCycle,
  type SubscriptionRow,
  type SubscriptionSummary,
} from "../_lib/subscriptions";
import { currencySymbol, formatMinor, type ToolCurrency } from "../_lib/money";

const EXAMPLE: SubscriptionRow[] = [
  { id: "s1", name: "Video streaming", price: "15.49", cycle: "monthly" },
  { id: "s2", name: "Music", price: "10.99", cycle: "monthly" },
  { id: "s3", name: "Cloud storage", price: "29.99", cycle: "yearly" },
  { id: "s4", name: "Gym", price: "45", cycle: "monthly" },
  { id: "s5", name: "News and magazines", price: "24", cycle: "quarterly" },
  { id: "s6", name: "Coffee subscription", price: "6.50", cycle: "weekly" },
];

const CYCLE_SUFFIX: Record<BillingCycle, string> = { weekly: "/wk", monthly: "/mo", quarterly: "/qtr", yearly: "/yr" };

export function SubscriptionCostCalculator() {
  const [rows, setRows] = useState<SubscriptionRow[]>(EXAMPLE);
  const [cancelled, setCancelled] = useState<ReadonlySet<string>>(new Set());
  const [currency, setCurrency] = useState<ToolCurrency>("USD");
  const nextId = useRef(EXAMPLE.length + 1);
  const markUsed = useTrackToolOnce("subscription-cost");

  const symbol = currencySymbol(currency);
  const money = (m: bigint) => formatMinor(m, currency);

  const validation = useMemo(() => validateSubscriptionRows(rows, currency), [rows, currency]);
  const summary = useMemo(() => (validation.subs ? summariseSubscriptions(validation.subs, cancelled) : null), [validation, cancelled]);

  const update = (id: string, key: "name" | "price" | "cycle", value: string) => {
    markUsed();
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  };
  const addRow = () => {
    markUsed();
    const id = `s${nextId.current++}`;
    setRows((rs) => (rs.length >= MAX_SUBSCRIPTIONS ? rs : [...rs, { id, name: `Subscription ${rs.length + 1}`, price: "", cycle: "monthly" }]));
    requestAnimationFrame(() => document.getElementById(`${id}-price`)?.focus());
  };
  const removeRow = (id: string) => {
    markUsed();
    setRows((rs) => rs.filter((r) => r.id !== id));
    setCancelled((c) => {
      const next = new Set(c);
      next.delete(id);
      return next;
    });
  };
  const toggleCancel = (id: string, on: boolean) => {
    markUsed();
    setCancelled((c) => {
      const next = new Set(c);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
        {/* ── Inputs ─────────────────────────────────────────────────── */}
        <Card className="space-y-5">
          <SectionHeader title="Your subscriptions" description={`Add up to ${MAX_SUBSCRIPTIONS}. We've filled in some common ones — replace them with yours.`} />
          <ol className="space-y-3">
            {rows.map((row, i) => {
              const e = validation.errors[row.id] ?? {};
              return (
                <li key={row.id} className="rounded-2xl border border-line bg-surface-2/40 p-3.5 sm:p-4">
                  <fieldset>
                    <legend className="sr-only">Subscription {i + 1}</legend>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 md:grid-cols-[1.5fr_1fr_1.1fr_auto] md:items-start">
                      <Field label="Name" htmlFor={`${row.id}-name`} error={e.name} className="col-span-3 md:col-span-1">
                        <Input
                          id={`${row.id}-name`}
                          value={row.name}
                          maxLength={60}
                          aria-invalid={!!e.name}
                          onChange={(ev) => update(row.id, "name", ev.target.value)}
                        />
                      </Field>
                      <Field label="Price" htmlFor={`${row.id}-price`} error={e.price}>
                        <MoneyInput id={`${row.id}-price`} symbol={symbol} value={row.price} invalid={!!e.price} onChange={(v) => update(row.id, "price", v)} />
                      </Field>
                      <Field label="Billed" htmlFor={`${row.id}-cycle`}>
                        <NativeSelect id={`${row.id}-cycle`} value={row.cycle} onChange={(ev) => update(row.id, "cycle", ev.target.value)}>
                          {BILLING_CYCLES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>
                      <div className="pt-[26px]">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeRow(row.id)}
                          disabled={rows.length <= 1}
                          aria-label={`Remove ${row.name.trim() || `subscription ${i + 1}`}`}
                          title="Remove subscription"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  </fieldset>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-start sm:justify-between">
            <Button type="button" variant="outline" onClick={addRow} disabled={rows.length >= MAX_SUBSCRIPTIONS} className="self-start">
              <Plus /> {rows.length >= MAX_SUBSCRIPTIONS ? `Up to ${MAX_SUBSCRIPTIONS} subscriptions` : "Add a subscription"}
            </Button>
            <div className="sm:w-64">
              <CurrencySelect
                id="sub-currency"
                value={currency}
                onChange={(c) => {
                  markUsed();
                  setCurrency(c);
                }}
              />
            </div>
          </div>
        </Card>

        {/* ── Totals ─────────────────────────────────────────────────── */}
        <section aria-labelledby="sub-result" aria-live="polite" className="lg:sticky lg:top-24">
          <div className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
            <h2 id="sub-result" className="flex items-center gap-2 text-sm font-medium text-white/75">
              <Repeat className="size-4" aria-hidden />
              Your subscriptions cost
            </h2>
            {!summary ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-white/85">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                Fix the highlighted fields to see what your subscriptions cost.
              </p>
            ) : (
              <Totals s={summary} money={money} />
            )}
          </div>
        </section>
      </div>

      {summary && <Ranking s={summary} money={money} onToggle={toggleCancel} />}
    </div>
  );
}

function Totals({ s, money }: { s: SubscriptionSummary; money: (m: bigint) => string }) {
  return (
    <>
      <p className="num mt-2 text-[40px] font-semibold leading-none tracking-tight sm:text-5xl">
        {money(s.monthlyMinor)}
        <span className="text-lg font-medium text-white/70"> /month</span>
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur-sm sm:p-5">
        <div>
          <dt className="text-xs text-white/65">Every year</dt>
          <dd className="num mt-0.5 text-xl font-semibold text-white">{money(s.yearlyMinor)}</dd>
        </div>
        <div>
          <dt className="text-xs text-white/65">Over {LONG_RUN_YEARS} years</dt>
          <dd className="num mt-0.5 text-xl font-semibold text-white">{money(s.longRunMinor)}</dd>
        </div>
      </dl>
      {s.cancelledCount > 0 ? (
        <p className="mt-4 rounded-xl bg-white/10 p-3 text-sm text-white ring-1 ring-white/15">
          Cancelling {s.cancelledCount === 1 ? "1 subscription" : `${s.cancelledCount} subscriptions`} saves{" "}
          <span className="num font-semibold">{money(s.savedYearlyMinor)}</span> a year —{" "}
          <span className="num font-semibold">{money(s.savedLongRunMinor)}</span> over {LONG_RUN_YEARS} years. You&apos;d pay{" "}
          <span className="num">{money(s.keptMonthlyMinor)}</span> a month instead.
        </p>
      ) : (
        <p className="mt-4 text-sm text-white/75">Turn on “What if I cancel?” below to see what dropping one would save.</p>
      )}
    </>
  );
}

function Ranking({ s, money, onToggle }: { s: SubscriptionSummary; money: (m: bigint) => string; onToggle: (id: string, on: boolean) => void }) {
  return (
    <Card className="space-y-4">
      <SectionHeader title="Most expensive first" description="Ranked by what each one costs over a year. Bars show its share of the total." />
      {s.cancelledCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl bg-positive-subtle p-3.5 text-sm text-fg">
          <PiggyBank className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
          <p>
            You&apos;d save <span className="num font-semibold">{money(s.savedMonthlyMinor)}</span> a month,{" "}
            <span className="num font-semibold">{money(s.savedYearlyMinor)}</span> a year.
          </p>
        </div>
      )}
      <ol className="divide-y divide-line">
        {s.ranked.map((r, i) => {
          const switchId = `cancel-${r.id}`;
          return (
            <li key={r.id} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-fg-2">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={cn("truncate text-sm font-medium", r.cancelled ? "text-fg-3 line-through" : "text-fg")}>{r.name}</p>
                    <p className="num shrink-0 text-sm font-semibold text-fg">
                      {money(r.yearlyMinor)}
                      <span className="font-normal text-fg-3">/yr</span>
                    </p>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                    <motion.div
                      className={cn("h-full rounded-full", r.cancelled ? "bg-fg-3/40" : "bg-primary")}
                      initial={{ width: 0 }}
                      animate={{ width: `${r.share}%` }}
                      transition={{ duration: 0.8, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                  <p className="num mt-1 text-xs text-fg-3">
                    {money(r.priceMinor)}
                    {CYCLE_SUFFIX[r.cycle]} · {money(r.monthlyMinor)} a month · {Math.round(r.share)}% of the total
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 pl-10 sm:w-56 sm:justify-end sm:pl-0">
                <span className={cn("num text-xs", r.cancelled ? "font-medium text-positive" : "text-fg-3")} aria-live="polite">
                  {r.cancelled ? `Save ${money(r.yearlyMinor)}/yr` : ""}
                </span>
                <label htmlFor={switchId} className="flex cursor-pointer items-center gap-2 text-[13px] text-fg-2">
                  What if I cancel?
                  <Switch id={switchId} checked={r.cancelled} onCheckedChange={(on) => onToggle(r.id, on)} aria-label={`What if I cancel ${r.name}?`} />
                </label>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
