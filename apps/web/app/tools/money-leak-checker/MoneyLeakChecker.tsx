"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Droplets, ExternalLink, Minus, PencilLine, Plus, RotateCcw, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { AnimatedValue, SegmentedControl } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import { MoneyInput, useTrackToolOnce } from "../_components/inputs";
import { toolShareUrl, ToolSharePanel, useSyncQuery } from "../_components/ToolShare";
import { CURRENCY_LABELS, currencySymbol, formatMinor, TOOL_CURRENCIES, type ToolCurrency } from "../_lib/money";
import {
  checkLeak,
  computeLeaks,
  defaultAnswers,
  encodeLeakParams,
  LEAK_SHARE_SUFFIX,
  LEAKS,
  leakShareText,
  MAX_NAME,
  MAX_TIMES,
  placeholderFor,
  wholeMoney,
  yearlyLeak,
  type Freq,
  type LeakAnswer,
  type LeakDef,
  type LeakErrors,
  type LeakResult,
  type LeakState,
} from "../_lib/money-leaks";

const PATH = "/tools/money-leak-checker";
const TOTAL = LEAKS.length;

const COUNT_FREQS: Array<{ value: Freq; label: string }> = [
  { value: "d", label: "Day" },
  { value: "w", label: "Week" },
  { value: "m", label: "Month" },
];
const AMOUNT_FREQS: Array<{ value: Freq; label: string }> = [
  { value: "w", label: "Week" },
  { value: "m", label: "Month" },
  { value: "y", label: "Year" },
];

const SLIDE = {
  enter: (d: number) => ({ opacity: 0, x: d * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * -28 }),
};
const FADE = { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } };

// Bar colours by rank (the chart palette, light/dark aware).
const BAR = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-chart-6", "bg-chart-7", "bg-chart-8"];

/** `initial` comes from a shared link (already validated) and opens straight on the result. */
export function MoneyLeakChecker({ initial }: { initial?: LeakState | null }) {
  const [currency, setCurrency] = useState<ToolCurrency>(initial?.currency ?? "USD");
  const [answers, setAnswers] = useState(() => initial?.answers ?? defaultAnswers("USD"));
  const [phase, setPhase] = useState<"quiz" | "result">(initial ? "result" : "quiz");
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [showErrors, setShowErrors] = useState(false);
  const [edited, setEdited] = useState(!!initial);
  const [finishedOnce, setFinishedOnce] = useState(!!initial);
  const trackUsed = useTrackToolOnce("money-leak");
  const rootRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const state: LeakState = useMemo(() => ({ currency, answers }), [currency, answers]);
  const { result, errors } = useMemo(() => computeLeaks(state), [state]);
  const query = useMemo(() => encodeLeakParams(state), [state]);
  // The link only follows the answers once there's a result to share.
  useSyncQuery(phase === "result" ? query : null, finishedOnce);

  const def = LEAKS[step]!;
  const answer = answers[def.key];

  const update = (key: LeakDef["key"], patch: Partial<LeakAnswer>) => {
    trackUsed();
    setEdited(true);
    setAnswers((s) => ({ ...s, [key]: { ...s[key], ...patch } }));
  };

  const changeCurrency = (c: ToolCurrency) => {
    trackUsed();
    setCurrency(c);
    // Untouched examples follow the currency's price level; anything typed stays as typed.
    if (!edited) setAnswers(defaultAnswers(c));
  };

  const scrollToTop = () => {
    const el = rootRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 80;
    if (window.scrollY > top) window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  };

  const go = (next: number) => {
    setShowErrors(false);
    setDir(next > step ? 1 : -1);
    if (next >= TOTAL) {
      setPhase("result");
      setFinishedOnce(true);
      requestAnimationFrame(scrollToTop);
      return;
    }
    setStep(Math.max(0, next));
    requestAnimationFrame(scrollToTop);
  };

  const next = () => {
    trackUsed();
    // An empty amount simply counts as "not me".
    if (answer.amount.trim() === "") {
      if (answer.on) update(def.key, { on: false });
      go(step + 1);
      return;
    }
    const c = checkLeak(def, { ...answer, on: true }, currency);
    if (Object.keys(c.errors).length) {
      if (!answer.on) update(def.key, { on: true });
      setShowErrors(true);
      return;
    }
    if (!answer.on) update(def.key, { on: true });
    go(step + 1);
  };

  const skip = () => {
    trackUsed();
    update(def.key, { on: false });
    go(step + 1);
  };

  const editAt = (i: number) => {
    setDir(-1);
    setStep(i);
    setShowErrors(false);
    setPhase("quiz");
    requestAnimationFrame(scrollToTop);
  };

  const restart = () => {
    setAnswers(defaultAnswers(currency));
    setEdited(false);
    setDir(-1);
    setStep(0);
    setShowErrors(false);
    setPhase("quiz");
    requestAnimationFrame(scrollToTop);
  };

  // A leak's yearly cost when its answer is complete, for the running tally.
  const yearlyOf = (d: LeakDef): bigint | null => {
    const c = checkLeak(d, answers[d.key], currency);
    return c.parsed ? yearlyLeak(d, c.parsed) : null;
  };
  const tally = LEAKS.slice(0, phase === "quiz" ? step + 1 : TOTAL)
    .map((d) => ({ d, yearly: yearlyOf(d) }))
    .filter((x): x is { d: LeakDef; yearly: bigint } => x.yearly !== null && x.yearly > 0n);
  const tallyMinor = tally.reduce((s, x) => s + x.yearly, 0n);

  return (
    <div ref={rootRef} className="scroll-mt-24">
      {phase === "quiz" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <QuizCard
            def={def}
            answer={answer}
            errors={showErrors ? (errors[def.key] ?? checkLeak(def, { ...answer, on: true }, currency).errors) : {}}
            step={step}
            dir={dir}
            currency={currency}
            canReturn={finishedOnce}
            onCurrency={changeCurrency}
            onChange={(patch) => update(def.key, patch)}
            onNext={next}
            onSkip={skip}
            onBack={() => go(step - 1)}
            onJump={(i) => go(i)}
            onResults={() => go(TOTAL)}
            reduce={!!reduce}
          />
          <Tally items={tally} totalMinor={tallyMinor} currency={currency} step={step} />
        </div>
      ) : (
        <ResultView
          result={result}
          currency={currency}
          onEdit={editAt}
          onRestart={restart}
          shareUrl={toolShareUrl(PATH, query)}
          errorKeys={Object.keys(errors)}
        />
      )}
    </div>
  );
}

/* ── Quiz ────────────────────────────────────────────────────────────── */

function QuizCard({
  def,
  answer,
  errors,
  step,
  dir,
  currency,
  canReturn,
  onCurrency,
  onChange,
  onNext,
  onSkip,
  onBack,
  onJump,
  onResults,
  reduce,
}: {
  def: LeakDef;
  answer: LeakAnswer;
  errors: LeakErrors;
  step: number;
  dir: number;
  currency: ToolCurrency;
  canReturn: boolean;
  onCurrency: (c: ToolCurrency) => void;
  onChange: (patch: Partial<LeakAnswer>) => void;
  onNext: () => void;
  onSkip: () => void;
  onBack: () => void;
  onJump: (i: number) => void;
  onResults: () => void;
  reduce: boolean;
}) {
  const symbol = currencySymbol(currency);
  const id = (f: string) => `leak-${def.key}-${f}`;
  const last = step === TOTAL - 1;
  const empty = answer.amount.trim() === "";

  // Live "= $936 a year" under the fields.
  const live = useMemo(() => {
    if (empty) return null;
    const c = checkLeak(def, { ...answer, on: true }, currency);
    return c.parsed ? yearlyLeak(def, c.parsed) : null;
  }, [def, answer, currency, empty]);

  useEffect(() => {
    // Keep focus moving with the cards for keyboard users (only when focus is already in the quiz).
    if (!document.activeElement?.closest("[data-leak-quiz]")) return;
    document.getElementById(def.key === "other" ? id("name") : id("amount"))?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.key]);

  return (
    <Card className="overflow-hidden p-0 sm:p-0" data-leak-quiz>
      {/* Progress */}
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5 sm:px-6">
        <span className="num shrink-0 text-xs font-medium text-fg-2">
          {step + 1} / {TOTAL}
        </span>
        <div className="flex min-w-0 flex-1 gap-1" aria-hidden>
          {LEAKS.map((l, i) => (
            <button
              key={l.key}
              type="button"
              tabIndex={-1}
              onClick={() => i < step && onJump(i)}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-300",
                i < step ? "cursor-pointer bg-primary hover:bg-primary-hover" : i === step ? "bg-gold" : "cursor-default bg-surface-3",
              )}
            />
          ))}
        </div>
        <label htmlFor="leak-currency" className="sr-only">
          Currency
        </label>
        <NativeSelect
          id="leak-currency"
          value={currency}
          onChange={(e) => onCurrency(e.target.value as ToolCurrency)}
          className="h-8 w-[5.25rem] shrink-0 rounded-lg pl-2.5 pr-7 text-xs"
          title="Currency (only changes formatting)"
        >
          {TOOL_CURRENCIES.map((c) => (
            <option key={c} value={c} title={CURRENCY_LABELS[c]}>
              {c}
            </option>
          ))}
        </NativeSelect>
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onNext();
        }}
      >
        <div className="relative min-h-[23rem] px-5 pb-2 pt-5 sm:min-h-[22rem] sm:px-6 sm:pt-6">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.fieldset
              key={def.key}
              custom={dir}
              variants={reduce ? FADE : SLIDE}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="min-w-0 space-y-5"
            >
              <div className="flex items-start gap-3.5">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gold-subtle text-2xl" aria-hidden>
                  {def.emoji}
                </span>
                <div className="min-w-0">
                  <legend className="text-lg font-semibold leading-snug tracking-tight text-fg sm:text-xl">{def.question}</legend>
                  <p className="mt-1 text-sm text-fg-2">{def.hint}</p>
                </div>
              </div>

              {def.key === "other" && (
                <Field label="What is it?" htmlFor={id("name")} error={errors.name}>
                  <Input
                    id={id("name")}
                    value={answer.name}
                    maxLength={MAX_NAME + 10}
                    autoComplete="off"
                    placeholder="e.g. Vending machine"
                    aria-invalid={!!errors.name}
                    onChange={(e) => onChange({ name: e.target.value })}
                  />
                </Field>
              )}

              <div className={cn("grid gap-4", def.kind !== "amount" && "sm:grid-cols-2")}>
                <Field label={def.amountLabel} htmlFor={id("amount")} error={errors.amount}>
                  <MoneyInput
                    id={id("amount")}
                    symbol={symbol}
                    value={answer.amount}
                    placeholder={def.defaults ? "0" : placeholderFor(def, currency)}
                    invalid={!!errors.amount}
                    onChange={(v) => onChange({ amount: v, on: v.trim() !== "" })}
                  />
                </Field>

                {def.kind === "count" && (
                  <Field label="How many times" htmlFor={id("times")} error={errors.times}>
                    <Stepper id={id("times")} value={answer.times} invalid={!!errors.times} onChange={(v) => onChange({ times: v })} />
                  </Field>
                )}

                {def.kind === "interest" && (
                  <Field label="APR" htmlFor={id("apr")} error={errors.apr} hint="On your statement, e.g. 22.9%.">
                    <div className="relative">
                      <Input
                        id={id("apr")}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="22.9"
                        value={answer.apr}
                        aria-invalid={!!errors.apr}
                        onChange={(e) => onChange({ apr: e.target.value, on: answer.amount.trim() !== "" })}
                        className="num pr-9"
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3" aria-hidden>
                        %
                      </span>
                    </div>
                  </Field>
                )}
              </div>

              {def.kind !== "interest" && (
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-fg" id={id("freq-label")}>
                    {def.kind === "count" ? "Per" : "Every"}
                  </p>
                  <SegmentedControl
                    value={answer.freq}
                    onChange={(f) => onChange({ freq: f })}
                    options={def.kind === "count" ? COUNT_FREQS : AMOUNT_FREQS}
                    layoutId={`leak-freq-${def.key}`}
                  />
                </div>
              )}

              {def.key === "subs" && (
                <Link
                  href="/tools/subscription-cost-calculator"
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                >
                  Not sure? Add them up one by one <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              )}

              <p className="flex min-h-6 items-center gap-1.5 text-sm text-fg-2" aria-live="polite">
                {live !== null && live > 0n ? (
                  <>
                    <Droplets className="size-4 text-accent" aria-hidden />
                    <span>
                      That&apos;s <strong className="num font-semibold text-fg">{wholeMoney(live, currency)}</strong> a year
                      {def.kind === "interest" ? " in interest" : ""}
                    </span>
                  </>
                ) : empty ? (
                  <span className="text-fg-3">Leave it empty or skip if this isn&apos;t you.</span>
                ) : null}
              </p>
            </motion.fieldset>
          </AnimatePresence>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/50 px-5 py-4 sm:px-6">
          <Button type="button" variant="ghost" onClick={onBack} disabled={step === 0} className="px-3" aria-label="Previous question">
            <ArrowLeft /> <span className="hidden sm:inline">Back</span>
          </Button>
          <div className="ml-auto flex items-center gap-2">
            {canReturn && !last && (
              <Button type="button" variant="ghost" onClick={onResults} className="hidden sm:inline-flex">
                Results
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onSkip}>
              {def.defaults ? "Not me" : "Skip"}
            </Button>
            <Button type="submit" variant={last ? "gold" : "default"} className="min-w-28">
              {last ? (
                <>
                  See my leaks <Sparkles />
                </>
              ) : (
                <>
                  Next <ArrowRight />
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

function Stepper({ id, value, invalid, onChange }: { id: string; value: string; invalid: boolean; onChange: (v: string) => void }) {
  const n = Number(value);
  const valid = Number.isInteger(n) && value.trim() !== "";
  const set = (v: number) => onChange(String(Math.min(MAX_TIMES, Math.max(1, v))));
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="icon" onClick={() => set(valid ? n - 1 : 1)} disabled={valid && n <= 1} aria-label="Fewer times">
        <Minus />
      </Button>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-invalid={invalid}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
        className="num w-16 text-center text-base font-semibold"
      />
      <Button type="button" variant="outline" size="icon" onClick={() => set(valid ? n + 1 : 1)} disabled={valid && n >= MAX_TIMES} aria-label="More times">
        <Plus />
      </Button>
    </div>
  );
}

/* ── Running tally ───────────────────────────────────────────────────── */

function Tally({ items, totalMinor, currency, step }: { items: Array<{ d: LeakDef; yearly: bigint }>; totalMinor: bigint; currency: string; step: number }) {
  return (
    <aside aria-label="Running total" className="order-first lg:sticky lg:top-24 lg:order-none">
      <div className="hero-surface relative overflow-hidden rounded-3xl px-5 py-4 shadow-raised sm:p-6">
        <div className="flex items-baseline justify-between gap-3 lg:block">
          <p className="flex items-center gap-1.5 text-sm font-medium text-white/75">
            <Droplets className="size-4" aria-hidden /> Leaking so far
          </p>
          <p className="num text-2xl font-semibold tracking-tight lg:mt-2 lg:text-5xl">
            <AnimatedValue value={wholeMoney(totalMinor, currency)} duration={600} />
            <span className="ml-1 text-sm font-medium text-white/70 lg:text-base">/ year</span>
          </p>
        </div>
        <ul className="mt-4 hidden space-y-2 lg:block">
          <AnimatePresence initial={false}>
            {items.map(({ d, yearly }) => (
              <motion.li
                key={d.key}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.08] px-3 py-2 text-sm ring-1 ring-white/10"
              >
                <span className="flex min-w-0 items-center gap-2 text-white/85">
                  <span aria-hidden>{d.emoji}</span>
                  <span className="truncate">{d.label}</span>
                </span>
                <span className="num shrink-0 font-medium">{wholeMoney(yearly, currency)}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {items.length === 0 && (
          <p className="mt-3 hidden text-sm text-white/70 lg:block">Your leaks will add up here as you go.</p>
        )}
        <p className="mt-4 hidden text-xs text-white/60 lg:block">
          {step < TOTAL - 1 ? `${TOTAL - step - 1} quick question${TOTAL - step - 1 === 1 ? "" : "s"} to go` : "Last one!"} · nothing leaves your browser
        </p>
      </div>
    </aside>
  );
}

/* ── Result ──────────────────────────────────────────────────────────── */

function ResultView({
  result,
  currency,
  onEdit,
  onRestart,
  shareUrl,
  errorKeys,
}: {
  result: LeakResult | null;
  currency: ToolCurrency;
  onEdit: (step: number) => void;
  onRestart: () => void;
  shareUrl: string;
  errorKeys: string[];
}) {
  const money = (m: bigint) => wholeMoney(m, currency);
  const firstError = LEAKS.findIndex((l) => errorKeys.includes(l.key));

  if (!result) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="flex items-start gap-2 text-sm text-fg">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          One of your answers needs a fix before we can add things up.
        </p>
        <Button onClick={() => onEdit(Math.max(0, firstError))}>Fix it</Button>
      </Card>
    );
  }

  const none = result.yearlyMinor <= 0n;
  const top = result.lines[0]?.yearlyMinor ?? 1n;

  return (
    <div className="space-y-6">
      <section aria-labelledby="leak-result" aria-live="polite" className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
        <Droplets className="pointer-events-none absolute -right-6 -top-6 size-40 text-white/[0.06]" aria-hidden />
        <h2 id="leak-result" className="text-sm font-medium text-white/75">
          {none ? "Your money leak check" : "You're leaking about"}
        </h2>
        {none ? (
          <>
            <p className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">No leaks spotted 🎉</p>
            <p className="mt-3 max-w-xl text-sm text-white/80">
              You skipped every question — either you&apos;re impressively tight on the small stuff, or it&apos;s worth another
              look. Either way, nicely done checking.
            </p>
          </>
        ) : (
          <>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 font-semibold tracking-tight">
              <span className="text-[52px] leading-none sm:text-7xl">
                <AnimatedValue value={money(result.yearlyMinor)} duration={1100} />
              </span>
              <span className="text-xl text-white/80 sm:text-2xl">a year</span>
            </p>
            <dl className="mt-5 flex flex-wrap gap-2 text-sm">
              <Pill label="a month" value={money(result.monthlyMinor)} />
              <Pill label="a day" value={formatMinor(result.dailyMinor, currency)} />
              <Pill label="over 5 years" value={money(result.fiveYearMinor)} />
            </dl>
            <p className="mt-5 max-w-xl text-sm text-white/80">
              Totally normal — these are the small, easy-to-miss costs everyone has. You don&apos;t have to give any of them
              up. A few small swaps below keep a good chunk of it in your pocket.
            </p>
          </>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onEdit(0)} className="border-white/20 bg-white/10 text-white shadow-none hover:border-white/30 hover:bg-white/15">
            <PencilLine /> Change answers
          </Button>
          <Button variant="ghost" onClick={onRestart} className="text-white/80 hover:bg-white/10 hover:text-white">
            <RotateCcw /> Start over
          </Button>
        </div>
      </section>

      {!none && (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Card>
            <h2 className="text-[15px] font-semibold tracking-tight text-fg">Where it goes</h2>
            <p className="mt-0.5 text-[13px] text-fg-2">Biggest first. Tap one to change it.</p>
            <ol className="mt-4 space-y-3.5">
              {result.lines.map((l, i) => (
                <li key={l.key}>
                  <button
                    type="button"
                    onClick={() => onEdit(LEAKS.findIndex((d) => d.key === l.key))}
                    className="group -mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-fg">
                        <span aria-hidden>{l.emoji}</span>
                        <span className="truncate font-medium">{l.label}</span>
                      </span>
                      <span className="num shrink-0 font-semibold text-fg">
                        {money(l.yearlyMinor)}
                        <span className="font-normal text-fg-3">/yr</span>
                      </span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-3">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                        <motion.span
                          className={cn("block h-full rounded-full", BAR[i % BAR.length])}
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(2, (Number(l.yearlyMinor) / Number(top)) * 100)}%` }}
                          transition={{ duration: 0.8, delay: 0.15 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </span>
                      <span className="num w-20 shrink-0 text-right text-xs text-fg-3">
                        {Math.round(l.share)}% · {money(l.monthlyMinor)}/mo
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="space-y-5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-fg">Easy wins</h2>
              <p className="mt-0.5 text-[13px] text-fg-2">Small, realistic changes to your biggest leaks.</p>
            </div>
            <ol className="space-y-2.5">
              {result.wins.map((w, i) => (
                <motion.li
                  key={w.key}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.25 + i * 0.08 }}
                  className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2/50 p-3.5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-lg shadow-card" aria-hidden>
                    {w.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-fg">{w.action}</span>
                    <span className="block text-xs text-fg-3">{w.label}</span>
                    <SavePill className="mt-2 sm:hidden">save {money(w.savedYearlyMinor)}/yr</SavePill>
                  </span>
                  <SavePill className="hidden sm:inline-block">save {money(w.savedYearlyMinor)}/yr</SavePill>
                </motion.li>
              ))}
            </ol>
            {result.wins.length > 1 && (
              <p className="text-sm text-fg-2">
                Do {result.wins.length === 2 ? "both" : `all ${result.wins.length}`} and you keep{" "}
                <strong className="num font-semibold text-fg">{money(result.winsYearlyMinor)}</strong> a year.
              </p>
            )}

            {result.become.length > 0 && (
              <div className="rounded-2xl bg-gold-subtle p-4">
                <h3 className="text-sm font-semibold text-gold-fg">That could become…</h3>
                <ul className="mt-2.5 space-y-2">
                  {result.become.map((b) => (
                    <li key={b.text} className="flex items-start gap-2.5 text-sm text-fg">
                      <span aria-hidden>{b.emoji}</span>
                      <span>{b.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      )}

      <ToolSharePanel
        url={shareUrl}
        text={`${leakShareText(result, currency)} ${LEAK_SHARE_SUFFIX}`}
        where="leak_tool"
        title="Money Leak Checker"
      />
    </div>
  );
}

function SavePill({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("num shrink-0 whitespace-nowrap rounded-full bg-positive-subtle px-2.5 py-1 text-xs font-semibold text-positive", className)}>
      {children}
    </span>
  );
}

function Pill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 ring-1 ring-white/15">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="num font-semibold text-white">{value}</span> <span className="text-white/70">{label}</span>
      </dd>
    </div>
  );
}
