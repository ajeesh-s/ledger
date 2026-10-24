"use client";

import { useMemo, useRef, useState } from "react";
import { currencyExponent } from "@ledger/core";
import { CalendarCheck, Flame, PiggyBank, Plus, Snowflake, Trash2, TriangleAlert, Trophy } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { IconTile, SectionHeader } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import { BalanceChart } from "../_components/BalanceChart";
import { CurrencySelect, MoneyInput, useToday, useTrackToolOnce } from "../_components/inputs";
import {
  comparePayoff,
  MAX_DEBTS,
  validateDebtRows,
  type DebtRow,
  type PayoffStrategy,
  type StrategySummary,
} from "../_lib/debt-payoff";
import { currencySymbol, durationLabel, formatCompact, formatMinor, monthLabel, type ToolCurrency } from "../_lib/money";
import { debtHeadline, debtShareText, encodeDebtParams, type DebtShareState } from "../_lib/share-params";
import { toolShareUrl, ToolSharePanel, useSyncQuery } from "../_components/ToolShare";

const STRATEGY_INFO: Record<PayoffStrategy, { label: string; blurb: string; icon: typeof Snowflake; color: string }> = {
  avalanche: { label: "Avalanche", blurb: "Highest interest rate first", icon: Flame, color: "var(--chart-1)" },
  snowball: { label: "Snowball", blurb: "Smallest balance first", icon: Snowflake, color: "var(--chart-4)" },
};

const EXAMPLE: DebtRow[] = [
  { id: "d1", name: "Credit card", balance: "4800", apr: "27.9", minPayment: "140" },
  { id: "d2", name: "Store card", balance: "650", apr: "19.9", minPayment: "25" },
  { id: "d3", name: "Car loan", balance: "7900", apr: "7.4", minPayment: "245" },
];

const PATH = "/tools/debt-payoff-calculator";

/** `initial` comes from a shared link (already validated); otherwise the example is shown. */
export function DebtPayoffCalculator({ initial }: { initial?: DebtShareState | null }) {
  const [rows, setRows] = useState<DebtRow[]>(initial?.rows ?? EXAMPLE);
  const [extra, setExtra] = useState(initial?.extra ?? "150");
  const [currency, setCurrency] = useState<ToolCurrency>(initial?.currency ?? "USD");
  const nextId = useRef((initial?.rows ?? EXAMPLE).length + 1);
  const trackUsed = useTrackToolOnce("debt-payoff-calculator");
  const [touched, setTouched] = useState(false);
  const markUsed = () => {
    trackUsed();
    setTouched(true);
  };
  // Dates depend on the visitor's clock — fill them in after hydration.
  const now = useToday();

  const symbol = currencySymbol(currency);
  const exponent = currencyExponent(currency);
  const money = (minor: bigint) => formatMinor(minor, currency);

  const validation = useMemo(() => validateDebtRows(rows, extra, currency), [rows, extra, currency]);
  const plan = useMemo(
    () => (validation.debts && validation.debts.length > 0 ? comparePayoff(validation.debts, validation.extraMinor, currency) : null),
    [validation, currency],
  );

  const update = (id: string, key: keyof DebtRow, value: string) => {
    markUsed();
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  };
  const addRow = () => {
    markUsed();
    const id = `d${nextId.current++}`;
    setRows((rs) => (rs.length >= MAX_DEBTS ? rs : [...rs, { id, name: `Debt ${rs.length + 1}`, balance: "", apr: "", minPayment: "" }]));
    requestAnimationFrame(() => document.getElementById(`${id}-balance`)?.focus());
  };
  const removeRow = (id: string) => {
    markUsed();
    setRows((rs) => rs.filter((r) => r.id !== id));
  };

  const dateFor = (months: number) => (now ? monthLabel(months, now) : "…");

  // Shareable link: the inputs live in the query string.
  const query = useMemo(() => encodeDebtParams({ rows, extra, currency }), [rows, extra, currency]);
  useSyncQuery(query, touched);
  const shareText = `${debtShareText(plan ? debtHeadline(plan, now) : null, currency)} Work out yours free 👉`;

  return (
    <div className="space-y-6">
      {/* ── Inputs ─────────────────────────────────────────────────── */}
      <Card className="space-y-5">
        <SectionHeader title="Your debts" description={`Add up to ${MAX_DEBTS} credit cards, loans or overdrafts. We've filled in an example to start.`} />

        <ol className="space-y-3">
          {rows.map((row, i) => {
            const e = validation.errors[row.id] ?? {};
            return (
              <li key={row.id} className="rounded-2xl border border-line bg-surface-2/40 p-3.5 sm:p-4">
                <fieldset>
                  <legend className="sr-only">Debt {i + 1}</legend>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-[1.5fr_1fr_0.8fr_1fr_auto] md:items-start">
                    <Field label="Name" htmlFor={`${row.id}-name`} error={e.name} className="col-span-2 md:col-span-1">
                      <Input
                        id={`${row.id}-name`}
                        value={row.name}
                        maxLength={60}
                        aria-invalid={!!e.name}
                        onChange={(ev) => update(row.id, "name", ev.target.value)}
                      />
                    </Field>
                    <Field label="Balance" htmlFor={`${row.id}-balance`} error={e.balance}>
                      <MoneyInput
                        id={`${row.id}-balance`}
                        symbol={symbol}
                        value={row.balance}
                        invalid={!!e.balance}
                        onChange={(v) => update(row.id, "balance", v)}
                      />
                    </Field>
                    <Field label="APR" htmlFor={`${row.id}-apr`} error={e.apr}>
                      <div className="relative">
                        <Input
                          id={`${row.id}-apr`}
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0"
                          value={row.apr}
                          aria-invalid={!!e.apr}
                          onChange={(ev) => update(row.id, "apr", ev.target.value)}
                          className="num pr-8"
                        />
                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3" aria-hidden>
                          %
                        </span>
                      </div>
                    </Field>
                    <Field label="Minimum payment" htmlFor={`${row.id}-min`} error={e.minPayment}>
                      <MoneyInput
                        id={`${row.id}-min`}
                        symbol={symbol}
                        value={row.minPayment}
                        invalid={!!e.minPayment}
                        onChange={(v) => update(row.id, "minPayment", v)}
                      />
                    </Field>
                    <div className="flex items-end md:pt-[26px]">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeRow(row.id)}
                        disabled={rows.length <= 1}
                        aria-label={`Remove ${row.name.trim() || `debt ${i + 1}`}`}
                        title="Remove debt"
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

        <div className="flex flex-col gap-4 border-t border-line pt-5 md:flex-row md:items-start md:justify-between">
          <Button type="button" variant="outline" onClick={addRow} disabled={rows.length >= MAX_DEBTS} className="self-start">
            <Plus /> {rows.length >= MAX_DEBTS ? `Up to ${MAX_DEBTS} debts` : "Add a debt"}
          </Button>
          <div className="grid gap-3 sm:grid-cols-2 md:w-[28rem]">
            <Field
              label="Extra each month"
              htmlFor="extra-payment"
              error={validation.extraError}
              hint="On top of the minimums. Optional."
            >
              <MoneyInput
                id="extra-payment"
                symbol={symbol}
                value={extra}
                invalid={!!validation.extraError}
                onChange={(v) => {
                  markUsed();
                  setExtra(v);
                }}
              />
            </Field>
            <CurrencySelect
              id="currency"
              value={currency}
              onChange={(c) => {
                markUsed();
                setCurrency(c);
              }}
            />
          </div>
        </div>
      </Card>

      {/* ── Results ────────────────────────────────────────────────── */}
      <section aria-labelledby="results-heading" aria-live="polite" className="space-y-4">
        <h2 id="results-heading" className="sr-only">
          Results
        </h2>
        {!plan ? (
          <Card className="flex items-start gap-3 text-sm text-fg-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            Fix the highlighted fields to see your payoff plan.
          </Card>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              {(["avalanche", "snowball"] as const).map((key) => (
                <StrategyCard
                  key={key}
                  res={plan[key]}
                  best={plan.better === key}
                  money={money}
                  dateFor={dateFor}
                />
              ))}
            </div>

            <Verdict plan={plan} money={money} budget={money(plan.monthlyBudgetMinor)} />

            <Card className="space-y-4">
              <SectionHeader
                title="Total balance over time"
                description="How your combined balance falls under each strategy. Hover or tap the chart for exact figures."
              />
              <BalanceChart
                series={(["avalanche", "snowball"] as const).map((k) => ({
                  key: k,
                  label: STRATEGY_INFO[k].label,
                  color: STRATEGY_INFO[k].color,
                  dashed: k === "snowball",
                  values: plan[k].totalBalance,
                }))}
                formatValue={money}
                formatAxis={(v) => formatCompact(v, currency, exponent)}
                monthLabel={(m) => (m === 0 ? "Today" : `Month ${m}${now ? ` · ${monthLabel(m, now)}` : ""}`)}
                summary={chartSummary(plan.avalanche, plan.snowball)}
              />
            </Card>

            <div className="grid gap-3 md:grid-cols-2">
              {(["avalanche", "snowball"] as const).map((key) => (
                <Card key={key} className="space-y-3">
                  <SectionHeader title={`${STRATEGY_INFO[key].label} payoff order`} />
                  <ol className="space-y-2">
                    {plan[key].clearOrder.map((d, idx) => (
                      <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-fg-2">
                            {idx + 1}
                          </span>
                          <span className="truncate text-fg">{d.name}</span>
                        </span>
                        <span className="num shrink-0 text-fg-2">
                          {d.month === null ? <span className="text-negative">Not cleared</span> : `${dateFor(d.month)} (month ${d.month})`}
                        </span>
                      </li>
                    ))}
                  </ol>
                </Card>
              ))}
            </div>

            <ToolSharePanel url={toolShareUrl(PATH, query)} text={shareText} where="debt_tool" title="Debt payoff calculator" />
          </>
        )}
      </section>
    </div>
  );
}

function StrategyCard({
  res,
  best,
  money,
  dateFor,
}: {
  res: StrategySummary;
  best: boolean;
  money: (m: bigint) => string;
  dateFor: (months: number) => string;
}) {
  const info = STRATEGY_INFO[res.strategy];
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 shadow-card sm:p-5",
        best ? "border-primary/40 bg-primary-subtle/40 ring-1 ring-primary/20" : "border-line bg-surface",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconTile icon={info.icon} tone={best ? "primary" : "neutral"} />
          <div>
            <h3 className="text-sm font-semibold text-fg">{info.label}</h3>
            <p className="text-xs text-fg-2">{info.blurb}</p>
          </div>
        </div>
        {best && (
          <Badge>
            <Trophy className="size-3" aria-hidden /> Saves more
          </Badge>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-fg-3">Debt-free in</dt>
          {res.paidOff ? (
            <>
              <dd className="num mt-0.5 text-xl font-semibold text-fg">
                {res.months} <span className="text-sm font-medium text-fg-2">months</span>
              </dd>
              <dd className="text-xs text-fg-3">
                <CalendarCheck className="mr-1 inline size-3 align-[-1px]" aria-hidden />
                {dateFor(res.months)}
              </dd>
            </>
          ) : (
            <>
              <dd className="mt-0.5 text-xl font-semibold text-negative">50+ years</dd>
              <dd className="text-xs text-fg-3">Payments don&apos;t outpace interest</dd>
            </>
          )}
        </div>
        <div>
          <dt className="text-xs text-fg-3">Total interest</dt>
          {res.paidOff ? (
            <>
              <dd className="num mt-0.5 text-xl font-semibold text-fg">{money(res.interestMinor)}</dd>
              <dd className="text-xs text-fg-3">{durationLabel(res.months)}</dd>
            </>
          ) : (
            <dd className="mt-0.5 text-xl font-semibold text-negative">Keeps growing</dd>
          )}
        </div>
      </dl>
    </div>
  );
}

function Verdict({ plan, money, budget }: { plan: ReturnType<typeof comparePayoff>; money: (m: bigint) => string; budget: string }) {
  const bothStuck = !plan.avalanche.paidOff && !plan.snowball.paidOff;
  let text: string;
  let good = true;
  if (bothStuck) {
    good = false;
    text =
      "At these payments the interest grows faster than you pay it off. Raise a minimum payment or add an extra monthly amount.";
  } else if (plan.better) {
    const label = STRATEGY_INFO[plan.better].label;
    const other = STRATEGY_INFO[plan.better === "avalanche" ? "snowball" : "avalanche"].label;
    const parts: string[] = [];
    if (plan.interestSavedMinor > 0n) parts.push(`saves ${money(plan.interestSavedMinor)} in interest`);
    if (plan.monthsSaved > 0) parts.push(`finishes ${plan.monthsSaved} month${plan.monthsSaved === 1 ? "" : "s"} sooner`);
    text = parts.length
      ? `${label} ${parts.join(" and ")} compared with ${other}.`
      : `${label} clears your debts while ${other} doesn't at these payments.`;
    if (plan.better === "avalanche") text += " Snowball still gives you quicker early wins if motivation matters more.";
  } else {
    text = "Both strategies cost the same for these debts — pick the one that keeps you motivated.";
  }
  return (
    <div className={cn("flex items-start gap-3 rounded-xl p-3.5 text-sm", good ? "bg-positive-subtle text-fg" : "bg-surface-2 text-fg")}>
      <PiggyBank className={cn("mt-0.5 size-4 shrink-0", good ? "text-positive" : "text-fg-3")} aria-hidden />
      <p>
        {text} <span className="text-fg-2">Both plans pay {budget} a month in total.</span>
      </p>
    </div>
  );
}

function chartSummary(av: StrategySummary, sb: StrategySummary): string {
  const part = (s: StrategySummary) =>
    s.paidOff ? `${STRATEGY_INFO[s.strategy].label} reaches zero after ${s.months} months` : `${STRATEGY_INFO[s.strategy].label} never reaches zero`;
  return `Line chart of total debt balance over time. ${part(av)}; ${part(sb)}.`;
}
