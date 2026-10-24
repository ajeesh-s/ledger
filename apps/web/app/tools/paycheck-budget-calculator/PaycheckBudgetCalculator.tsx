"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, CircleCheck, Lightbulb, Plus, Trash2, TriangleAlert, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { SectionHeader, Skeleton, StatCard } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import { CurrencySelect, MoneyInput, useToday, useTrackToolOnce } from "../_components/inputs";
import {
  MAX_BILLS,
  PAY_FREQUENCIES,
  nextFriday,
  planPaychecks,
  shortfallAdvice,
  toYmd,
  validatePaycheckForm,
  type BillRow,
  type Paycheck,
  type PaycheckPlan,
  type PayFrequency,
} from "../_lib/paycheck-budget";
import { currencySymbol, formatMinor, type ToolCurrency } from "../_lib/money";

const EXAMPLE_BILLS: BillRow[] = [
  { id: "b1", name: "Rent", amount: "1200", dueDay: "1" },
  { id: "b2", name: "Phone", amount: "45", dueDay: "12" },
  { id: "b3", name: "Electricity", amount: "95", dueDay: "15" },
  { id: "b4", name: "Car insurance", amount: "110", dueDay: "20" },
  { id: "b5", name: "Credit card payment", amount: "150", dueDay: "28" },
];

const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const shortDay = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function PaycheckBudgetCalculator() {
  const [pay, setPay] = useState("1650");
  const [savings, setSavings] = useState("100");
  const [frequency, setFrequency] = useState<PayFrequency>("biweekly");
  // null = "use the default" (next Friday), which depends on the visitor's clock.
  const [nextPayday, setNextPayday] = useState<string | null>(null);
  const [semiDays, setSemiDays] = useState<[string, string]>(["1", "15"]);
  const [bills, setBills] = useState<BillRow[]>(EXAMPLE_BILLS);
  const [currency, setCurrency] = useState<ToolCurrency>("USD");
  const nextId = useRef(EXAMPLE_BILLS.length + 1);
  const markUsed = useTrackToolOnce("paycheck-budget");
  const today = useToday();

  const symbol = currencySymbol(currency);
  const money = (m: bigint) => formatMinor(m, currency);
  const paydayValue = nextPayday ?? (today ? toYmd(nextFriday(today)) : "");

  const validation = useMemo(
    () =>
      today
        ? validatePaycheckForm({ pay, savings, frequency, nextPayday: paydayValue, semiDays, bills }, currency, today)
        : null,
    [pay, savings, frequency, paydayValue, semiDays, bills, currency, today],
  );
  const plan = useMemo(
    () => (validation?.input && today ? planPaychecks({ ...validation.input, today }) : null),
    [validation, today],
  );
  const errors = validation?.errors ?? { bills: {} };

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    markUsed();
    set(v);
  };
  const updateBill = (id: string, key: keyof BillRow, value: string) => {
    markUsed();
    setBills((bs) => bs.map((b) => (b.id === id ? { ...b, [key]: value } : b)));
  };
  const addBill = () => {
    markUsed();
    const id = `b${nextId.current++}`;
    setBills((bs) => (bs.length >= MAX_BILLS ? bs : [...bs, { id, name: `Bill ${bs.length + 1}`, amount: "", dueDay: "" }]));
    requestAnimationFrame(() => document.getElementById(`${id}-amount`)?.focus());
  };
  const removeBill = (id: string) => {
    markUsed();
    setBills((bs) => bs.filter((b) => b.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* ── Inputs ─────────────────────────────────────────────────── */}
      <Card className="space-y-6">
        <div className="space-y-4">
          <SectionHeader title="Your pay" description="We've filled in an example — replace it with your numbers." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Take-home pay per paycheck" htmlFor="pb-pay" hint="What lands in your account after tax." error={errors.pay}>
              <MoneyInput id="pb-pay" symbol={symbol} value={pay} invalid={!!errors.pay} onChange={touch(setPay)} />
            </Field>
            <Field label="Pay frequency" htmlFor="pb-frequency">
              <NativeSelect
                id="pb-frequency"
                value={frequency}
                onChange={(e) => touch(setFrequency)(e.target.value as PayFrequency)}
              >
                {PAY_FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {frequency === "semimonthly" ? (
              <fieldset className="grid grid-cols-2 gap-3">
                <legend className="sr-only">Paydays each month</legend>
                <Field label="First payday" htmlFor="pb-semi-1" hint="Day of month." error={errors.semiFirst}>
                  <DayInput id="pb-semi-1" value={semiDays[0]} invalid={!!errors.semiFirst} onChange={(v) => touch(setSemiDays)([v, semiDays[1]])} />
                </Field>
                <Field label="Second payday" htmlFor="pb-semi-2" hint="31 = last day." error={errors.semiSecond}>
                  <DayInput id="pb-semi-2" value={semiDays[1]} invalid={!!errors.semiSecond} onChange={(v) => touch(setSemiDays)([semiDays[0], v])} />
                </Field>
              </fieldset>
            ) : (
              <Field
                label="Next payday"
                htmlFor="pb-next"
                hint={frequency === "monthly" ? "Late-month paydays move to the last day in short months." : "Your next payday from today."}
                error={errors.nextPayday}
              >
                <Input
                  id="pb-next"
                  type="date"
                  value={paydayValue}
                  min={today ? toYmd(today) : undefined}
                  aria-invalid={!!errors.nextPayday}
                  onChange={(e) => touch(setNextPayday)(e.target.value)}
                  className="num"
                />
              </Field>
            )}
            <Field label="Savings per paycheck" htmlFor="pb-savings" hint="Put aside first. Optional." error={errors.savings}>
              <MoneyInput id="pb-savings" symbol={symbol} value={savings} invalid={!!errors.savings} onChange={touch(setSavings)} />
            </Field>
          </div>
        </div>

        <div className="space-y-4 border-t border-line pt-5">
          <SectionHeader title="Your bills" description={`Fixed monthly bills and the day of the month each is due. Up to ${MAX_BILLS}.`} />
          <ol className="space-y-3">
            {bills.map((bill, i) => {
              const e = errors.bills[bill.id] ?? {};
              return (
                <li key={bill.id} className="rounded-2xl border border-line bg-surface-2/40 p-3.5 sm:p-4">
                  <fieldset>
                    <legend className="sr-only">Bill {i + 1}</legend>
                    <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3 md:grid-cols-[1.6fr_1fr_0.7fr_auto] md:items-start">
                      <Field label="Bill" htmlFor={`${bill.id}-name`} error={e.name} className="col-span-2 md:col-span-1">
                        <Input
                          id={`${bill.id}-name`}
                          value={bill.name}
                          maxLength={60}
                          aria-invalid={!!e.name}
                          onChange={(ev) => updateBill(bill.id, "name", ev.target.value)}
                        />
                      </Field>
                      <Field label="Amount" htmlFor={`${bill.id}-amount`} error={e.amount}>
                        <MoneyInput
                          id={`${bill.id}-amount`}
                          symbol={symbol}
                          value={bill.amount}
                          invalid={!!e.amount}
                          onChange={(v) => updateBill(bill.id, "amount", v)}
                        />
                      </Field>
                      <Field label="Due day" htmlFor={`${bill.id}-day`} error={e.dueDay}>
                        <DayInput id={`${bill.id}-day`} value={bill.dueDay} invalid={!!e.dueDay} onChange={(v) => updateBill(bill.id, "dueDay", v)} />
                      </Field>
                      <div className="col-span-2 flex justify-end md:col-span-1 md:pt-[26px]">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeBill(bill.id)}
                          disabled={bills.length <= 1}
                          aria-label={`Remove ${bill.name.trim() || `bill ${i + 1}`}`}
                          title="Remove bill"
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
            <Button type="button" variant="outline" onClick={addBill} disabled={bills.length >= MAX_BILLS} className="self-start">
              <Plus /> {bills.length >= MAX_BILLS ? `Up to ${MAX_BILLS} bills` : "Add a bill"}
            </Button>
            <div className="sm:w-64">
              <CurrencySelect id="pb-currency" value={currency} onChange={touch(setCurrency)} />
            </div>
          </div>
        </div>
      </Card>

      {/* ── Results ────────────────────────────────────────────────── */}
      <section aria-labelledby="pb-results" aria-live="polite" className="space-y-4">
        <h2 id="pb-results" className="sr-only">
          Your paycheck plan
        </h2>
        {!validation ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-48 rounded-card" />
            <Skeleton className="h-48 rounded-card" />
          </div>
        ) : !plan ? (
          <Card className="flex items-start gap-3 text-sm text-fg-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            Fix the highlighted fields to see your paycheck plan.
          </Card>
        ) : (
          <PlanView plan={plan} money={money} />
        )}
      </section>
    </div>
  );
}

function DayInput({ id, value, invalid, onChange }: { id: string; value: string; invalid: boolean; onChange: (v: string) => void }) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      autoComplete="off"
      placeholder="1–31"
      value={value}
      aria-invalid={invalid}
      onChange={(e) => onChange(e.target.value)}
      className="num"
    />
  );
}

function PlanView({ plan, money }: { plan: PaycheckPlan; money: (m: bigint) => string }) {
  const count = plan.paychecks.length;
  const short = plan.shortIndexes.length;
  const avgLeft = count > 0 ? plan.totalLeftMinor / BigInt(count) : 0n;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={`Pay over ${count} paychecks`} value={money(plan.totalPayMinor)} icon={Wallet} tone="primary" hint="Next two months" />
        <StatCard label="Bills and savings" value={money(plan.totalBillsMinor + plan.totalSavingsMinor)} icon={CalendarDays} tone="gold" hint={`${money(plan.totalSavingsMinor)} of it to savings`} />
        <StatCard
          label="Left to spend per paycheck"
          value={money(avgLeft)}
          icon={CircleCheck}
          tone={avgLeft < 0n ? "negative" : "positive"}
          colorValue={avgLeft < 0n}
          hint="On average"
        />
      </div>

      {short > 0 ? (
        <div className="flex items-start gap-3 rounded-xl bg-warning-subtle p-3.5 text-sm text-fg">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p>
            {short === 1 ? "One paycheck can't" : `${short} paychecks can't`} cover the bills due before the next payday.{" "}
            {plan.totalLeftMinor >= 0n
              ? "Your pay covers your bills overall, so saving a little ahead from a lighter paycheck or moving a due date will smooth it out — see the suggestions below."
              : `Over two months your bills and savings are ${money(-plan.totalLeftMinor)} more than your pay, so lower the savings amount or trim a bill first.`}
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl bg-positive-subtle p-3.5 text-sm text-fg">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
          <p>Every paycheck covers the bills due before the next payday. What&apos;s left on each card is yours to spend.</p>
        </div>
      )}

      {plan.dueBeforeFirst.length > 0 && (
        <p className="text-sm text-fg-2">
          <strong className="font-medium text-fg">Before your next payday:</strong>{" "}
          {plan.dueBeforeFirst.map((b) => `${b.name} (${money(b.amountMinor)}, ${shortDay(b.due)})`).join(", ")} — pay
          {plan.dueBeforeFirst.length === 1 ? " it" : " these"} from the money you have now.
        </p>
      )}

      <ol className="grid gap-3 md:grid-cols-2">
        {plan.paychecks.map((p, i) => (
          <PaycheckCard key={p.date.getTime()} p={p} index={i} plan={plan} money={money} />
        ))}
      </ol>
    </>
  );
}

function PaycheckCard({ p, index, plan, money }: { p: Paycheck; index: number; plan: PaycheckPlan; money: (m: bigint) => string }) {
  const isShort = p.leftMinor < 0n;
  const advice = isShort ? shortfallAdvice(plan, index) : null;
  const pay = Number(p.payMinor);
  const pct = (v: bigint) => (pay > 0 ? Math.max(0, Math.min(100, (Number(v) / pay) * 100)) : 0);
  const billsW = pct(p.billsMinor);
  const savingsW = Math.min(pct(p.savingsMinor), 100 - billsW);
  return (
    <li
      className={cn(
        "flex flex-col rounded-2xl border bg-surface p-4 shadow-card sm:p-5",
        isShort ? "border-negative/40 ring-1 ring-negative/15" : "border-line",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-fg">
            Paycheck {index + 1} · {dayLabel(p.date)}
          </h3>
          <p className="text-xs text-fg-3">Covers bills due until {shortDay(p.coversUntil)}</p>
        </div>
        {isShort ? <Badge variant="destructive">Short</Badge> : <Badge variant="positive">Covered</Badge>}
      </div>

      <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        {billsW > 0 && (
          <motion.span className="bg-gold" initial={{ width: 0 }} animate={{ width: `${billsW}%` }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        )}
        {savingsW > 0 && (
          <motion.span style={{ backgroundColor: "var(--chart-3)" }} initial={{ width: 0 }} animate={{ width: `${savingsW}%` }} transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }} />
        )}
      </div>

      <dl className="mt-3 space-y-1.5 text-sm">
        <Row label="Pay" value={money(p.payMinor)} />
        {p.bills.length === 0 ? (
          <Row label={<span className="text-fg-3">No bills due</span>} value="" />
        ) : (
          p.bills.map((b) => (
            <Row
              key={`${b.id}-${b.due.getTime()}`}
              dot="bg-gold"
              label={
                <span className="min-w-0 truncate">
                  {b.name} <span className="text-fg-3">· {shortDay(b.due)}</span>
                </span>
              }
              value={`− ${money(b.amountMinor)}`}
            />
          ))
        )}
        {p.savingsMinor > 0n && <Row dotStyle="var(--chart-3)" label="Savings" value={`− ${money(p.savingsMinor)}`} />}
      </dl>
      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3">
        <span className="text-sm font-medium text-fg">{isShort ? "Short by" : "Left to spend"}</span>
        <span className={cn("num text-lg font-semibold", isShort ? "text-negative" : "text-fg")}>
          {money(isShort ? -p.leftMinor : p.leftMinor)}
        </span>
      </div>

      {advice && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-[13px] text-fg-2">
          <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-gold-fg" aria-hidden />
          <span>
            {advice.saveAheadFrom
              ? `Set aside ${money(advice.shortMinor)} from your ${shortDay(advice.saveAheadFrom.date)} paycheck to cover this one.`
              : advice.biggestBill
                ? `Ask to move ${advice.biggestBill.name} to a due date after your next payday, or keep ${money(advice.shortMinor)} back from your current money.`
                : `Lower your savings for this paycheck by ${money(advice.shortMinor)}.`}
          </span>
        </p>
      )}
    </li>
  );
}

function Row({ label, value, dot, dotStyle }: { label: React.ReactNode; value: string; dot?: string; dotStyle?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex min-w-0 items-center gap-2 text-fg-2">
        <span
          className={cn("size-2 shrink-0 rounded-full", dot ?? (dotStyle ? "" : "bg-transparent"))}
          style={dotStyle ? { backgroundColor: dotStyle } : undefined}
          aria-hidden
        />
        {label}
      </dt>
      <dd className="num shrink-0 text-right text-fg">{value}</dd>
    </div>
  );
}
