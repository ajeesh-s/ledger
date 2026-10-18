"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchApi } from "@/lib/api";
import { currencyExponent, format, fromMinorUnits, majorToMinor } from "@ledger/core";
import { checkAmount, checkName, focusFirstError, type Check, toAmountInput } from "@/lib/validation";
import { toast } from "@/lib/toast";
import { LEDGER_CHANGED_EVENT } from "@/lib/use-ledger-refresh";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  EmptyState,
  IconTile,
  PageHeader,
  ProgressBar,
  SectionHeader,
  SegmentedControl,
  Skeleton,
  StatCard,
} from "@/components/ui/kit";
import {
  CalendarCheck,
  CreditCard,
  Flame,
  Landmark,
  Pencil,
  Percent,
  PiggyBank,
  Plus,
  Snowflake,
  Trash2,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { useCurrency } from "@/lib/currency-context";

type Strategy = "snowball" | "avalanche";

const STRATEGY_INFO: Record<Strategy, { label: string; blurb: string; icon: typeof Snowflake }> = {
  snowball: {
    label: "Snowball",
    blurb: "Pay the smallest balance first for quick wins.",
    icon: Snowflake,
  },
  avalanche: {
    label: "Avalanche",
    blurb: "Pay the highest interest rate first to pay less overall.",
    icon: Flame,
  },
};

/** APR as a percentage, tolerating both the current (`apr`) and legacy (`aprBps`) shapes. */
const debtApr = (d: any): number => (d?.apr != null ? Number(d.apr) : Number(d?.aprBps ?? 0) / 100);
/** Minimum monthly payment in minor units, tolerating legacy field naming. */
const debtMinMinor = (d: any): number => Number(d?.minPaymentMinor ?? d?.minimumPaymentMinor ?? 0);

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addMonths(months: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

/** APR in percent: 0–100 with at most 2 decimals. Empty means 0%. */
function checkApr(raw: string | number): Check<number> {
  const text = String(raw ?? "").trim().replace(",", ".");
  if (text === "") return { ok: true, value: 0 };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) {
    return { ok: false, error: text.startsWith("-") ? "The rate can't be negative." : "Enter a number, like 19.9." };
  }
  const n = Number(text);
  if (n > 100) return { ok: false, error: "Enter a rate from 0% to 100%." };
  if ((text.split(".")[1] ?? "").length > 2) return { ok: false, error: "Use at most 2 decimal places." };
  return { ok: true, value: n };
}

function MoneyInput({
  id,
  symbol,
  value,
  onChange,
  placeholder = "0.00",
  invalid = false,
}: {
  id: string;
  symbol: string;
  value: number | string;
  onChange: (v: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3">{symbol}</span>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(e.target.value)}
        className="num pl-8"
      />
    </div>
  );
}

export default function DebtsPage() {
  const { currency: userCurrency, symbol } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [debts, setDebts] = useState<any[]>([]);
  const [baseline, setBaseline] = useState<any | null>(null);
  const [withExtra, setWithExtra] = useState<any | null>(null);
  const [simulating, setSimulating] = useState(false);

  const [strategy, setStrategy] = useState<Strategy>("avalanche");
  const [extraPayment, setExtraPayment] = useState<string>("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [balance, setBalance] = useState<number | string>("");
  const [apr, setApr] = useState<number | string>("");
  const [minPayment, setMinPayment] = useState<number | string>("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const clearError = (key: string) => setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

  const simulate = useCallback(async (extraMinor: number) => {
    const res = await fetchApi<{ data: any }>("/v1/debts/simulate", {
      method: "POST",
      body: JSON.stringify({ extraPaymentMinor: String(Math.max(0, Math.round(extraMinor))) }),
    });
    return res.data;
  }, []);

  const loadDebts = useCallback(async () => {
    setLoading(true);
    try {

      const [debtsRes, plan] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/debts"),
        simulate(0).catch(() => null),
      ]);
      setDebts(debtsRes.data ?? []);
      setBaseline(plan);
    } catch (err) {
      console.error("Failed to load debts:", err);
    } finally {
      setLoading(false);
    }
  }, [simulate]);

  useEffect(() => {
    void loadDebts();
  }, [loadDebts]);

  // Re-run the simulation (debounced) when the extra payment changes.
  const extraCheck = checkAmount(extraPayment, userCurrency || "GBP", { optional: true, allowZero: true });
  const extraMinor = extraCheck.ok ? Number(extraCheck.value.minor) : 0;
  useEffect(() => {
    if (extraMinor <= 0 || !baseline?.hasDebts) {
      setWithExtra(null);
      return;
    }
    setSimulating(true);
    const t = setTimeout(() => {
      simulate(extraMinor)
        .then(setWithExtra)
        .catch(() => setWithExtra(null))
        .finally(() => setSimulating(false));
    }, 350);
    return () => clearTimeout(t);
  }, [extraMinor, baseline, simulate]);

  const openCreateModal = () => {
    setEditingDebt(null);
    setName("");
    setBalance("");
    setApr("");
    setMinPayment("");
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (debt: any) => {
    setEditingDebt(debt);
    setName(debt.name);
    const cur = debt.currency || userCurrency || "GBP";
    setBalance(toAmountInput(debt.balanceMinor, cur));
    setApr(debtApr(debt));
    setMinPayment(toAmountInput(debtMinMinor(debt), cur));
    setErrors({});
    setModalOpen(true);
  };

  const handleSaveDebt = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const nameCheck = checkName(name, { label: "a name" });
    const bal = checkAmount(balance, debtCurrency);
    const aprCheck = checkApr(apr);
    const min = checkAmount(minPayment, debtCurrency);
    const nextErrors: Record<string, string | undefined> = {
      name: nameCheck.ok ? undefined : nameCheck.error,
      balance: bal.ok ? undefined : bal.error,
      apr: aprCheck.ok ? undefined : aprCheck.error,
      min: min.ok ? undefined : min.error,
    };
    setErrors(nextErrors);
    if (!nameCheck.ok || !bal.ok || !aprCheck.ok || !min.ok) {
      focusFirstError(nextErrors, (k) => `debt-${k}`);
      return;
    }

    const aprPct = aprCheck.value;
    const monthlyInterestMinor = Math.round((Number(bal.value.minor) * aprPct) / 100 / 12);
    if (Number(min.value.minor) <= monthlyInterestMinor) {
      toast.info(
        "Minimum doesn't cover interest",
        `At ${aprPct}% this debt adds about ${money(monthlyInterestMinor, debtCurrency)} interest a month, so ${money(min.value.minor, debtCurrency)} won't pay it down on its own.`
      );
    }

    setSaving(true);
    try {
      const balanceMinor = bal.value.minor.toString();
      const minPaymentMinor = min.value.minor.toString();

      if (editingDebt) {
        await fetchApi(`/v1/debts/${editingDebt.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: nameCheck.value, balanceMinor, apr: aprPct, minPaymentMinor }),
        });
        toast.success("Debt updated", `Updated ${nameCheck.value}`);
      } else {
        await fetchApi("/v1/debts", {
          method: "POST",
          body: JSON.stringify({
            name: nameCheck.value,
            balanceMinor,
            apr: aprPct,
            minPaymentMinor,
            currency: debtCurrency,
          }),
        });
        toast.success("Debt added", `Added ${nameCheck.value}`);
      }
      setModalOpen(false);
      void loadDebts();
    } catch (err: any) {
      toast.error("Couldn't save debt", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, debtName: string) => {
    if (!confirm(`Delete "${debtName}"? This can't be undone.`)) return;

    try {
      await fetchApi(`/v1/debts/${id}`, { method: "DELETE" });
      toast.show({ title: "Debt removed", message: `Deleted ${debtName}`, color: "gray" });
      void loadDebts();
    } catch (err: any) {
      toast.error("Couldn't delete debt", err.message);
    }
  };

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedDebtForPayment, setSelectedDebtForPayment] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | string>("");
  const [paymentError, setPaymentError] = useState<string | undefined>();
  const [paymentAccount, setPaymentAccount] = useState<string>("");
  const [userAccounts, setUserAccounts] = useState<any[]>([]);
  const [paying, setPaying] = useState(false);

  const openPaymentModal = async (debt: any) => {
    setSelectedDebtForPayment(debt);
    const cur = debt.currency || userCurrency || "GBP";
    // Suggest the minimum, but never more than what's left to pay.
    setPaymentAmount(toAmountInput(Math.min(debtMinMinor(debt), Number(debt.balanceMinor)), cur));
    setPaymentError(undefined);

    try {
      const accRes = await fetchApi<{ data: any[] }>("/v1/accounts");
      const accs = accRes.data ?? [];
      setUserAccounts(accs);
      if (accs.length > 0) setPaymentAccount(accs[0].id);
    } catch (_) {}

    setPaymentModalOpen(true);
  };

  const currency = userCurrency || "GBP";
  // A debt keeps its own currency; new debts use the base currency.
  const debtCurrency = editingDebt?.currency || currency;
  const paymentCurrency = selectedDebtForPayment?.currency || currency;
  const symbolFor = (cur: string) => (cur === currency ? symbol : cur);
  const amountPlaceholder = (cur: string) => (currencyExponent(cur) === 0 ? "0" : "0.00");

  const handleConfirmPayment = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedDebtForPayment) return;
    const balMinor = BigInt(selectedDebtForPayment.balanceMinor ?? 0);
    const amt = checkAmount(paymentAmount, paymentCurrency);
    const error = !amt.ok
      ? amt.error
      : amt.value.minor > balMinor
        ? `That's more than the ${money(balMinor, paymentCurrency)} left to pay.`
        : undefined;
    if (error || !amt.ok) {
      setPaymentError(error);
      focusFirstError({ amount: error }, () => "pay-amount");
      return;
    }
    setPaymentError(undefined);

    setPaying(true);
    try {
      const pAmt = amt.value.major;
      const newBalMinor = (balMinor - amt.value.minor).toString();

      // 1. Update debt balance
      await fetchApi(`/v1/debts/${selectedDebtForPayment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ balanceMinor: newBalMinor }),
      });

      // 2. Log transaction if paymentAccount selected
      if (paymentAccount) {
        const pAcc = userAccounts.find((a) => a.id === paymentAccount);
        const accCurr = pAcc?.currency || currency;
        const minor = (-majorToMinor(pAmt, accCurr)).toString();
        // File the payment under the debt category (if the user has one) so it isn't "Uncategorised".
        const cats = await fetchApi<{ data: any[] }>("/v1/categories").catch(() => ({ data: [] as any[] }));
        const debtCat =
          (cats.data ?? []).find((c: any) => c.kind === "expense" && !c.parentId && /debt/i.test(c.name)) ??
          (cats.data ?? []).find((c: any) => c.kind === "expense" && /debt|loan|credit/i.test(c.name));

        await fetchApi("/v1/transactions", {
          method: "POST",
          body: JSON.stringify({
            accountId: paymentAccount,
            amountMinor: minor.toString(),
            currency: accCurr,
            occurredOn: localToday(),
            note: `Debt payment: ${selectedDebtForPayment.name}`,
            categoryId: debtCat?.id ?? null,
          }),
        });
        window.dispatchEvent(new Event(LEDGER_CHANGED_EVENT));
      }

      if (newBalMinor === "0") {
        toast.success("Debt paid off", `${selectedDebtForPayment.name} is cleared. Nice work!`);
      } else {
        toast.success("Payment logged", `${money(amt.value.minor, paymentCurrency)} paid towards ${selectedDebtForPayment.name}.`);
      }

      setPaymentModalOpen(false);
      void loadDebts();
    } catch (err: any) {
      toast.error("Couldn't log payment", err.message);
    } finally {
      setPaying(false);
    }
  };

  const money = useCallback(
    (minor: string | number | bigint | null | undefined, cur?: string) =>
      format(fromMinorUnits(BigInt(Math.round(Number(minor ?? 0))), cur || currency)),
    [currency]
  );

  /* ── Derived figures ─────────────────────────────────────────────────── */
  const activeDebts = useMemo(() => debts.filter((d) => !d.isSettled), [debts]);
  const totalOwed = activeDebts.reduce((s, d) => s + Number(d.balanceMinor), 0);
  const totalMin = activeDebts.reduce((s, d) => s + debtMinMinor(d), 0);
  const weightedApr = totalOwed > 0 ? activeDebts.reduce((s, d) => s + Number(d.balanceMinor) * debtApr(d), 0) / totalOwed : 0;

  const plan = withExtra ?? baseline;
  const chosen = plan?.[strategy];
  const other = plan?.[strategy === "snowball" ? "avalanche" : "snowball"];

  // Which debt each strategy targets first.
  const focusId = useMemo(() => {
    if (activeDebts.length === 0) return null;
    const sorted = [...activeDebts].sort((a, b) =>
      strategy === "snowball"
        ? Number(a.balanceMinor) - Number(b.balanceMinor)
        : debtApr(b) - debtApr(a)
    );
    return sorted[0]?.id ?? null;
  }, [activeDebts, strategy]);

  const showSkeleton = loading && debts.length === 0;

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Debts"
        description="See when you'll be debt-free and the fastest way to get there."
        actions={
          <Button onClick={openCreateModal}>
            <Plus />
            Add debt
          </Button>
        }
      />

      {/* ── Summary ─────────────────────────────────────────────────── */}
      <div data-tour="debt-summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total owed"
          icon={Wallet}
          tone="negative"
          loading={showSkeleton}
          value={money(totalOwed)}
          hint={`${activeDebts.length} debt${activeDebts.length === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Monthly minimums"
          icon={CalendarCheck}
          tone="warning"
          loading={showSkeleton}
          value={money(totalMin)}
          hint="Due every month"
        />
        <StatCard
          label="Average APR"
          icon={Percent}
          tone="info"
          loading={showSkeleton}
          value={`${weightedApr.toFixed(1)}%`}
          hint="Weighted by balance"
        />
        <StatCard
          label="Debt-free by"
          icon={PiggyBank}
          tone="positive"
          loading={showSkeleton}
          value={chosen ? (chosen.paidOff === false ? "Not yet" : addMonths(chosen.payoffMonths)) : "—"}
          hint={
            chosen
              ? chosen.paidOff === false
                ? "Payments don't outpace interest"
                : `${chosen.payoffMonths} months with ${STRATEGY_INFO[strategy].label.toLowerCase()}`
              : "Add a debt to see"
          }
        />
      </div>

      {/* ── Strategy comparison ─────────────────────────────────────── */}
      {(showSkeleton || baseline?.hasDebts) && (
        <Card data-tour="debt-plan" className="space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeader
              title="Payoff plan"
              description="Compare two proven ways to clear your debts. Add an extra monthly amount to see how much faster you'd finish."
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <SegmentedControl
                value={strategy}
                onChange={setStrategy}
                layoutId="debt-strategy"
                options={[
                  { value: "avalanche", label: "Avalanche", icon: Flame },
                  { value: "snowball", label: "Snowball", icon: Snowflake },
                ]}
              />
              <div className="sm:w-44">
                <Field label="Extra each month" htmlFor="extra-payment" error={extraCheck.ok ? undefined : extraCheck.error}>
                  <MoneyInput
                    id="extra-payment"
                    symbol={symbol}
                    value={extraPayment}
                    onChange={setExtraPayment}
                    placeholder="0"
                    invalid={!extraCheck.ok}
                  />
                </Field>
              </div>
            </div>
          </div>

          {showSkeleton || !plan ? (
            <div className="grid gap-3 md:grid-cols-2">
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </div>
          ) : (
            <>
              <div className={cn("grid gap-3 md:grid-cols-2", simulating && "opacity-70 transition-opacity")}>
                {(["avalanche", "snowball"] as Strategy[]).map((key) => {
                  const res = plan[key];
                  const info = STRATEGY_INFO[key];
                  const active = key === strategy;
                  const baseRes = baseline?.[key];
                  const monthsFaster = withExtra && baseRes ? baseRes.payoffMonths - res.payoffMonths : 0;
                  const extraSaved = withExtra && baseRes ? Number(baseRes.totalInterestPaidMinor) - Number(res.totalInterestPaidMinor) : 0;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStrategy(key)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-2xl border p-4 text-left transition-colors sm:p-5",
                        active
                          ? "border-primary/40 bg-primary-subtle/40 ring-1 ring-primary/20"
                          : "border-line bg-surface hover:border-line-strong"
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <IconTile icon={info.icon} tone={active ? "primary" : "neutral"} />
                          <div>
                            <p className="text-sm font-semibold text-fg">{info.label}</p>
                            <p className="text-xs text-fg-2">{info.blurb}</p>
                          </div>
                        </div>
                        {active && <Badge>Selected</Badge>}
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-3">
                        <div>
                          <dt className="text-xs text-fg-3">Debt-free in</dt>
                          {res.paidOff === false ? (
                            <>
                              <dd className="mt-0.5 text-xl font-semibold text-negative">50+ years</dd>
                              <dd className="text-xs text-fg-3">Raise payments above the interest</dd>
                            </>
                          ) : (
                            <>
                              <dd className="num mt-0.5 text-xl font-semibold text-fg">
                                {res.payoffMonths} <span className="text-sm font-medium text-fg-2">months</span>
                              </dd>
                              <dd className="text-xs text-fg-3">{addMonths(res.payoffMonths)}</dd>
                            </>
                          )}
                        </div>
                        <div>
                          <dt className="text-xs text-fg-3">Total interest</dt>
                          {res.paidOff === false ? (
                            <dd className="mt-0.5 text-xl font-semibold text-negative">Keeps growing</dd>
                          ) : (
                            <dd className="num mt-0.5 text-xl font-semibold text-fg">{money(res.totalInterestPaidMinor)}</dd>
                          )}
                          {monthsFaster > 0 || extraSaved > 0 ? (
                            <dd className="text-xs text-positive">
                              {monthsFaster > 0 ? `${monthsFaster} mo sooner` : ""}
                              {monthsFaster > 0 && extraSaved > 0 ? " · " : ""}
                              {extraSaved > 0 ? `${money(extraSaved)} less` : ""}
                            </dd>
                          ) : (
                            <dd className="text-xs text-fg-3">Paying minimums{withExtra ? " + extra" : ""}</dd>
                          )}
                        </div>
                      </dl>
                    </button>
                  );
                })}
              </div>

              {chosen && other && (
                <StrategyVerdict
                  strategy={strategy}
                  chosen={chosen}
                  other={other}
                  money={money}
                />
              )}
            </>
          )}
        </Card>
      )}

      {/* ── Debt list ───────────────────────────────────────────────── */}
      <section className="space-y-3">
        <SectionHeader title="Your debts" description={activeDebts.length > 0 ? "Any extra money goes to the focus debt first." : undefined} />
        {showSkeleton ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : debts.length === 0 ? (
          <Card className="p-0 sm:p-0">
            <EmptyState
              icon={TrendingDown}
              title="No debts yet"
              description="Add a credit card, loan or overdraft to see your debt-free date and the best way to pay it off."
              action={
                <Button onClick={openCreateModal}>
                  <Plus />
                  Add debt
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="stagger grid gap-3 md:grid-cols-2">
            {[...debts].sort((a, b) => Number(!!a.isSettled) - Number(!!b.isSettled)).map((d) => {
              const bal = Number(d.balanceMinor);
              const share = totalOwed > 0 ? (bal / totalOwed) * 100 : 0;
              const isFocus = d.id === focusId && !d.isSettled;
              const dueDay = d.dueDayOfMonth ?? d.dueDay ?? null;
              return (
                <Card key={d.id} className="flex flex-col gap-4 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <IconTile icon={/loan|mortgage/i.test(d.name) ? Landmark : CreditCard} tone="neutral" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-fg">{d.name}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {d.isSettled ? (
                            <Badge variant="positive">Paid off</Badge>
                          ) : isFocus ? (
                            <Badge variant="gold">Focus first</Badge>
                          ) : null}
                          {debtApr(d) >= 20 && !d.isSettled && <Badge variant="warning">High interest</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center">
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${d.name}`} onClick={() => openEditModal(d)}>
                        <Pencil />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="text-fg-3 hover:text-negative"
                        aria-label={`Delete ${d.name}`}
                        onClick={() => handleDelete(d.id, d.name)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-fg-3">Balance</p>
                    <p className="num text-2xl font-semibold tracking-tight text-fg">{money(d.balanceMinor, d.currency)}</p>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3 text-sm">
                    <div>
                      <dt className="text-xs text-fg-3">APR</dt>
                      <dd className="num font-medium text-fg">{debtApr(d).toFixed(1)}%</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-3">Minimum</dt>
                      <dd className="num font-medium text-fg">{money(debtMinMinor(d), d.currency)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-3">Due</dt>
                      <dd className="font-medium text-fg">{dueDay ? `Day ${dueDay}` : "Monthly"}</dd>
                    </div>
                  </dl>

                  {!d.isSettled && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-fg-3">
                        <span>Share of total debt</span>
                        <span className="num">{Math.round(share)}%</span>
                      </div>
                      <ProgressBar value={share} tone="primary" />
                    </div>
                  )}

                  <Button variant="outline" className="mt-auto w-full" onClick={() => openPaymentModal(d)} disabled={d.isSettled}>
                    Log payment
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Add / edit dialog ───────────────────────────────────────── */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingDebt ? "Edit debt" : "Add debt"}</DialogTitle>
            <DialogDescription>Enter what you owe today, its interest rate and the minimum monthly payment.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveDebt} noValidate className="space-y-4">
            <Field label="Name" htmlFor="debt-name" error={errors.name}>
              <Input
                id="debt-name"
                placeholder="e.g. Visa card, car loan"
                value={name}
                maxLength={100}
                aria-invalid={!!errors.name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                autoFocus
              />
            </Field>

            <Field label="Current balance" htmlFor="debt-balance" error={errors.balance}>
              <MoneyInput
                id="debt-balance"
                symbol={symbolFor(debtCurrency)}
                placeholder={amountPlaceholder(debtCurrency)}
                value={balance}
                invalid={!!errors.balance}
                onChange={(v) => {
                  setBalance(v);
                  clearError("balance");
                }}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Interest rate (APR)" htmlFor="debt-apr" error={errors.apr}>
                <div className="relative">
                  <Input
                    id="debt-apr"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="19.9"
                    value={apr}
                    aria-invalid={!!errors.apr}
                    onChange={(e) => {
                      setApr(e.target.value);
                      clearError("apr");
                    }}
                    className="num pr-8"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3">%</span>
                </div>
              </Field>
              <Field label="Minimum payment" htmlFor="debt-min" error={errors.min}>
                <MoneyInput
                  id="debt-min"
                  symbol={symbolFor(debtCurrency)}
                  placeholder={amountPlaceholder(debtCurrency)}
                  value={minPayment}
                  invalid={!!errors.min}
                  onChange={(v) => {
                    setMinPayment(v);
                    clearError("min");
                  }}
                />
              </Field>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editingDebt ? "Save changes" : "Add debt"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Log payment dialog ──────────────────────────────────────── */}
      <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log a payment</DialogTitle>
            <DialogDescription>
              Lowers the balance of {selectedDebtForPayment?.name ?? "this debt"} and records the payment as a transaction.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmPayment} noValidate className="space-y-4">
            <Field
              label="Amount"
              htmlFor="pay-amount"
              error={paymentError}
              hint={
                selectedDebtForPayment
                  ? `Minimum is ${money(debtMinMinor(selectedDebtForPayment), paymentCurrency)} · ${money(selectedDebtForPayment.balanceMinor, paymentCurrency)} left to pay`
                  : undefined
              }
            >
              <MoneyInput
                id="pay-amount"
                symbol={symbolFor(paymentCurrency)}
                placeholder={amountPlaceholder(paymentCurrency)}
                value={paymentAmount}
                invalid={!!paymentError}
                onChange={(v) => {
                  setPaymentAmount(v);
                  setPaymentError(undefined);
                }}
              />
            </Field>

            <Field label="Paid from" htmlFor="pay-account" hint={userAccounts.length === 0 ? "No accounts yet — only the balance will be updated." : undefined}>
              <NativeSelect id="pay-account" value={paymentAccount} onChange={(e) => setPaymentAccount(e.target.value)}>
                {userAccounts.length === 0 && <option value="">No account</option>}
                {userAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.currency})
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPaymentModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={paying}>
                {paying ? "Logging…" : "Log payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StrategyVerdict({
  strategy,
  chosen,
  other,
  money,
}: {
  strategy: Strategy;
  chosen: any;
  other: any;
  money: (v: string | number) => string;
}) {
  const interestDiff = Number(other.totalInterestPaidMinor) - Number(chosen.totalInterestPaidMinor);
  const monthDiff = other.payoffMonths - chosen.payoffMonths;
  const otherLabel = strategy === "snowball" ? "Avalanche" : "Snowball";

  let text: string;
  let good = true;
  if (chosen.paidOff === false) {
    good = false;
    text =
      "At these payments the interest grows faster than you pay it off. Raise a minimum payment or add an extra monthly amount above.";
  } else if (interestDiff > 0 || monthDiff > 0) {
    const parts: string[] = [];
    if (interestDiff > 0) parts.push(`saves ${money(interestDiff)} in interest`);
    if (monthDiff > 0) parts.push(`finishes ${monthDiff} month${monthDiff === 1 ? "" : "s"} sooner`);
    text = `${STRATEGY_INFO[strategy].label} ${parts.join(" and ")} compared with ${otherLabel}.`;
  } else if (interestDiff < 0) {
    good = false;
    text = `${otherLabel} would save ${money(-interestDiff)} more in interest. ${STRATEGY_INFO[strategy].label} gives you quicker wins along the way.`;
  } else {
    text = "Both strategies cost about the same for your debts — pick the one that keeps you motivated.";
  }

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl p-3.5 text-sm",
        good ? "bg-positive-subtle text-fg" : "bg-surface-2 text-fg"
      )}
    >
      <PiggyBank className={cn("mt-0.5 size-4 shrink-0", good ? "text-positive" : "text-fg-3")} aria-hidden />
      <p>{text}</p>
    </div>
  );
}
