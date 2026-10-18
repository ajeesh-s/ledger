"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { LEDGER_CHANGED_EVENT } from "@/lib/use-ledger-refresh";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, IconTile, PageHeader, SectionHeader, Skeleton, StatCard } from "@/components/ui/kit";
import { CategoryAvatar } from "@/components/CategoryAvatar";
import { CategorySelect, dedupeCategories } from "@/components/CategorySelect";
import { CalendarClock, CalendarDays, CheckCircle2, Pencil, Plus, Repeat, Trash2, Wallet } from "lucide-react";
import { useCurrency } from "@/lib/currency-context";
import { currencyExponent } from "@ledger/core";
import { checkAmount, checkDate, checkInt, checkName, focusFirstError, toAmountInput } from "@/lib/validation";

type Frequency = "monthly" | "yearly" | "weekly";

const FREQ_LABEL: Record<string, string> = { monthly: "Monthly", yearly: "Yearly", weekly: "Weekly" };
const MS_DAY = 86_400_000;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function clampDay(year: number, month: number, day: number) {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, last));
}

function parseYmd(v: string) {
  const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

function toYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The charge after `d` for the given frequency (monthly charges keep their billing day). */
function advance(d: Date, frequency: string, billingDay?: number | null) {
  if (frequency === "weekly") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
  if (frequency === "yearly") return clampDay(d.getFullYear() + 1, d.getMonth(), d.getDate());
  return clampDay(d.getFullYear(), d.getMonth() + 1, Number(billingDay) || d.getDate());
}

/** Best estimate of the next charge date from the fields the API stores. */
function nextChargeDate(sub: any, today = startOfDay(new Date())): Date | null {
  if (sub.nextBillingDate) {
    let d = parseYmd(sub.nextBillingDate);
    if (!Number.isNaN(d.getTime())) {
      // Roll a past date forward to the next upcoming charge.
      for (let i = 0; d < today && i < 1000; i++) d = advance(d, sub.frequency, sub.billingDay);
      return d;
    }
  }
  const created = sub.createdAt ? startOfDay(new Date(sub.createdAt)) : today;
  if (sub.frequency === "weekly") {
    const diff = Math.max(0, Math.ceil((today.getTime() - created.getTime()) / MS_DAY));
    const offset = (7 - (diff % 7)) % 7;
    return new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  }
  const day = Number(sub.billingDay) || created.getDate();
  if (sub.frequency === "yearly") {
    let d = clampDay(today.getFullYear(), created.getMonth(), day);
    if (d < today) d = clampDay(today.getFullYear() + 1, created.getMonth(), day);
    return d;
  }
  let d = clampDay(today.getFullYear(), today.getMonth(), day);
  if (d < today) d = clampDay(today.getFullYear(), today.getMonth() + 1, day);
  return d;
}

function relativeDays(date: Date) {
  const days = Math.round((date.getTime() - startOfDay(new Date()).getTime()) / MS_DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/** Monthly-equivalent cost in minor units. */
function monthlyMinor(sub: any) {
  const amt = Number(sub.amountMinor) || 0;
  if (sub.frequency === "yearly") return amt / 12;
  if (sub.frequency === "weekly") return (amt * 52) / 12;
  return amt;
}

export default function SubscriptionsPage() {
  const { currency: userCurrency, symbol, formatMoney } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  const [modalOpened, setModalOpened] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [formName, setFormName] = useState("");
  const [formAmount, setFormAmount] = useState<number | string>("");
  const [formFrequency, setFormFrequency] = useState<string>("monthly");
  const [formBillingDay, setFormBillingDay] = useState<number | string>(1);
  const [formCategory, setFormCategory] = useState<string>("");
  const [formNextDate, setFormNextDate] = useState<string>("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const clearError = (key: string) => setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  // Edits keep the subscription's own currency; new ones use the base currency.
  const formCurrency = editingItem?.currency || userCurrency || "GBP";

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    try {

      const [res, cats] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/subscriptions"),
        fetchApi<{ data: any[] }>("/v1/categories").catch(() => ({ data: [] as any[] })),
      ]);
      setSubscriptions(res.data ?? []);
      setCategories(cats.data ?? []);
    } catch (err) {
      console.error("Failed to load subscriptions:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubscriptions();
  }, [loadSubscriptions]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormAmount("");
    setFormFrequency("monthly");
    setFormBillingDay(new Date().getDate());
    setFormCategory("");
    setFormNextDate(toYmd(new Date()));
    setErrors({});
    setModalOpened(true);
  };

  const openEditModal = (sub: any) => {
    setEditingItem(sub);
    setFormName(sub.name);
    setFormAmount(toAmountInput(sub.amountMinor, sub.currency || userCurrency || "GBP"));
    setFormFrequency(sub.frequency);
    setFormBillingDay(sub.billingDay ?? 1);
    setFormCategory(sub.categoryId ?? "");
    const next = nextChargeDate(sub);
    setFormNextDate(next ? toYmd(next) : toYmd(new Date()));
    setErrors({});
    setModalOpened(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = checkName(formName, { label: "a name" });
    const amount = checkAmount(formAmount, formCurrency);
    const day = formFrequency === "monthly" ? checkInt(formBillingDay, 1, 31, "Enter a day from 1 to 31.") : null;
    const date = formFrequency === "monthly" ? null : checkDate(formNextDate, { label: "the next charge date" });
    const nextErrors: Record<string, string | undefined> = {
      name: name.ok ? undefined : name.error,
      amount: amount.ok ? undefined : amount.error,
      day: day && !day.ok ? day.error : undefined,
      next: date && !date.ok ? date.error : undefined,
    };
    setErrors(nextErrors);
    if (!name.ok || !amount.ok || (day && !day.ok) || (date && !date.ok)) {
      focusFirstError(nextErrors, (k) => `sub-${k}`);
      return;
    }

    setSaving(true);
    try {
      const amountMinor = amount.value.minor.toString();
      const categoryId = formCategory || null;
      // Monthly bills use a day of the month; weekly and yearly ones use the next charge date.
      let billingDay: number;
      let nextBillingDate: string;
      if (day?.ok) {
        billingDay = day.value;
        const today = startOfDay(new Date());
        let d = clampDay(today.getFullYear(), today.getMonth(), billingDay);
        if (d < today) d = clampDay(today.getFullYear(), today.getMonth() + 1, billingDay);
        nextBillingDate = toYmd(d);
      } else {
        nextBillingDate = date!.ok ? date!.value : formNextDate;
        billingDay = parseYmd(nextBillingDate).getDate();
      }

      if (editingItem) {
        await fetchApi(`/v1/subscriptions/${editingItem.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: name.value,
            amountMinor,
            frequency: formFrequency,
            billingDay,
            categoryId,
            nextBillingDate,
          }),
        });
        toast.success("Subscription updated", `Updated ${name.value}`);
      } else {
        await fetchApi("/v1/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            name: name.value,
            amountMinor,
            currency: formCurrency,
            frequency: formFrequency,
            billingDay,
            categoryId,
            nextBillingDate,
            autoLog: true,
          }),
        });
        toast.success("Subscription added", `Added ${name.value}`);
      }

      setModalOpened(false);
      void loadSubscriptions();
    } catch (err: any) {
      toast.error("Couldn't save subscription", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (sub: any) => {
    const nextStatus = sub.status === "active" ? "paused" : "active";
    try {
      await fetchApi(`/v1/subscriptions/${sub.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(nextStatus === "active" ? "Resumed" : "Paused", `${sub.name} is now ${nextStatus}.`);
      void loadSubscriptions();
    } catch (err: any) {
      toast.error("Couldn't update status", err.message);
    }
  };

  const handleDelete = async (sub: any) => {
    if (!confirm(`Delete "${sub.name}"? This can't be undone.`)) return;

    try {
      await fetchApi(`/v1/subscriptions/${sub.id}`, { method: "DELETE" });
      toast.show({ title: "Subscription removed", message: `Deleted ${sub.name}`, color: "gray" });
      void loadSubscriptions();
    } catch (err: any) {
      toast.error("Couldn't delete subscription", err.message);
    }
  };

  const handleMarkPaid = async (sub: any) => {
    setBusyId(sub.id);
    try {
      const accRes = await fetchApi<{ data: any[] }>("/v1/accounts");
      const accs = accRes.data ?? [];
      const primaryAcc = accs.find((a) => a.id === sub.accountId) ?? accs[0];
      if (!primaryAcc) {
        toast.error("No account found", "Create an account first, then log this payment.");
        return;
      }

      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: primaryAcc.id,
          amountMinor: (-Math.abs(Number(sub.amountMinor))).toString(),
          currency: primaryAcc.currency || userCurrency || "GBP",
          occurredOn: toYmd(new Date()),
          note: `Subscription: ${sub.name}`,
          categoryId: sub.categoryId ?? null,
        }),
      });

      // This charge is paid, so the next one is a cycle later.
      const current = nextChargeDate(sub) ?? startOfDay(new Date());
      await fetchApi(`/v1/subscriptions/${sub.id}`, {
        method: "PATCH",
        body: JSON.stringify({ nextBillingDate: toYmd(advance(current, sub.frequency, sub.billingDay)) }),
      }).catch(() => undefined);
      window.dispatchEvent(new Event(LEDGER_CHANGED_EVENT));
      void loadSubscriptions();

      toast.success("Payment logged", `${formatMoney(sub.amountMinor)} for ${sub.name} from ${primaryAcc.name}.`);
    } catch (err: any) {
      toast.error("Couldn't log payment", err.message);
    } finally {
      setBusyId(null);
    }
  };

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  // Same grouped, searchable, de-duplicated picker as Transactions and Quick Log (expense categories only).
  const expenseCategories = useMemo(
    () => dedupeCategories(categories).filter((c) => c.kind === "expense" && !c.isArchived),
    [categories]
  );

  const rows = useMemo(() => {
    const withNext = subscriptions.map((s) => ({ ...s, next: s.status === "active" ? nextChargeDate(s) : null }));
    return withNext.sort((a, b) => {
      if (a.next && b.next) return a.next.getTime() - b.next.getTime();
      if (a.next) return -1;
      if (b.next) return 1;
      return String(a.name).localeCompare(String(b.name));
    });
  }, [subscriptions]);

  const active = subscriptions.filter((s) => s.status === "active");
  const monthlyTotal = active.reduce((sum, s) => sum + monthlyMinor(s), 0);
  const nextUp = rows.find((r) => r.next);
  const pausedCount = subscriptions.length - active.length;

  const showSkeleton = loading && subscriptions.length === 0;

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Subscriptions"
        description="Your recurring bills and memberships, in the order they'll charge you."
        actions={
          <Button onClick={openCreateModal}>
            <Plus />
            Add subscription
          </Button>
        }
      />

      <div data-tour="subs-summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard
          label="Per month"
          icon={Wallet}
          tone="primary"
          loading={showSkeleton}
          value={formatMoney(Math.round(monthlyTotal))}
          hint={`${active.length} active${pausedCount ? ` · ${pausedCount} paused` : ""}`}
        />
        <StatCard
          label="Per year"
          icon={CalendarDays}
          tone="info"
          loading={showSkeleton}
          value={formatMoney(Math.round(monthlyTotal * 12))}
          hint="If nothing changes"
        />
        <StatCard
          className="col-span-2 lg:col-span-1"
          label="Next charge"
          icon={CalendarClock}
          tone="warning"
          loading={showSkeleton}
          value={nextUp ? formatMoney(nextUp.amountMinor) : "—"}
          hint={nextUp?.next ? `${nextUp.name} · ${relativeDays(nextUp.next).toLowerCase()}` : "Nothing scheduled"}
        />
      </div>

      <section data-tour="subs-list" className="space-y-3">
        <SectionHeader title="Upcoming" description={rows.length > 0 ? "Sorted by next charge date." : undefined} />

        {showSkeleton ? (
          <Card className="space-y-3 p-4 sm:p-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-xl" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-5 w-16" />
              </div>
            ))}
          </Card>
        ) : rows.length === 0 ? (
          <Card className="p-0 sm:p-0">
            <EmptyState
              icon={Repeat}
              title="No subscriptions yet"
              description="Add streaming, gym, phone or any bill that repeats, and we'll show what's coming up."
              action={
                <Button onClick={openCreateModal}>
                  <Plus />
                  Add subscription
                </Button>
              }
            />
          </Card>
        ) : (
          <Card className="stagger divide-y divide-line p-0 sm:p-0">
            {rows.map((sub) => {
              const cat = sub.categoryId ? categoryById.get(sub.categoryId) : null;
              const isActive = sub.status === "active";
              const soon = sub.next ? Math.round((sub.next.getTime() - startOfDay(new Date()).getTime()) / MS_DAY) <= 3 : false;
              return (
                <div
                  key={sub.id}
                  className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5", !isActive && "bg-surface-2/50")}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {cat ? (
                      <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={36} />
                    ) : (
                      <IconTile icon={Repeat} tone={isActive ? "primary" : "neutral"} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className={cn("truncate text-sm font-medium", isActive ? "text-fg" : "text-fg-2")}>{sub.name}</p>
                        {!isActive && <Badge variant="secondary" className="capitalize">{sub.status}</Badge>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-fg-3">
                        {FREQ_LABEL[sub.frequency] ?? sub.frequency}
                        {cat ? ` · ${cat.name}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={cn("num text-sm font-semibold", isActive ? "text-fg" : "text-fg-3")}>
                        {formatMoney(sub.amountMinor, sub.currency)}
                      </p>
                      {sub.next ? (
                        <p className={cn("text-xs", soon ? "font-medium text-warning" : "text-fg-3")}>
                          {relativeDays(sub.next)}
                          <span className="hidden sm:inline">
                            {" · "}
                            {sub.next.toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                          </span>
                        </p>
                      ) : (
                        <p className="text-xs text-fg-3">Not charging</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-line pt-3 sm:justify-end sm:border-0 sm:pt-0">
                    <label className="flex items-center gap-2 text-xs text-fg-2">
                      <Switch
                        checked={isActive}
                        onCheckedChange={() => handleToggleStatus(sub)}
                        aria-label={isActive ? `Pause ${sub.name}` : `Resume ${sub.name}`}
                      />
                      <span className="w-12">{isActive ? "Active" : "Paused"}</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkPaid(sub)}
                        disabled={busyId === sub.id}
                      >
                        <CheckCircle2 />
                        {busyId === sub.id ? "Logging…" : "Mark paid"}
                      </Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${sub.name}`} onClick={() => openEditModal(sub)}>
                        <Pencil />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="text-fg-3 hover:text-negative"
                        aria-label={`Delete ${sub.name}`}
                        onClick={() => handleDelete(sub)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </section>

      <Dialog open={modalOpened} onOpenChange={setModalOpened}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit subscription" : "Add subscription"}</DialogTitle>
            <DialogDescription>A bill or membership that charges you on a regular schedule.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Field label="Name" htmlFor="sub-name" error={errors.name}>
              <Input
                id="sub-name"
                placeholder="e.g. Netflix, gym, phone"
                value={formName}
                maxLength={100}
                aria-invalid={!!errors.name}
                onChange={(e) => {
                  setFormName(e.target.value);
                  clearError("name");
                }}
                autoFocus
              />
            </Field>

            <Field label="Category" htmlFor="sub-category" hint="Optional — used when you mark it paid">
              {/* Full width so the picker fits the dialog; scroll its list into view when it opens. */}
              <div
                onClick={(e) => {
                  const wrap = e.currentTarget;
                  requestAnimationFrame(() =>
                    wrap.querySelector('[role="listbox"]')?.parentElement?.scrollIntoView({ block: "nearest", behavior: "smooth" })
                  );
                }}
              >
                <CategorySelect
                  id="sub-category"
                  categories={expenseCategories}
                  kindFilter="expense"
                  value={formCategory}
                  onChange={setFormCategory}
                  placeholder="No category"
                  clearLabel="No category"
                />
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount" htmlFor="sub-amount" error={errors.amount}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3">{formCurrency === userCurrency ? symbol : formCurrency}</span>
                  <Input
                    id="sub-amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={currencyExponent(formCurrency) === 0 ? "0" : "0.00"}
                    value={formAmount}
                    aria-invalid={!!errors.amount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      setFormAmount(e.target.value);
                      clearError("amount");
                    }}
                    className="num pl-8"
                  />
                </div>
              </Field>
              <Field label="How often" htmlFor="sub-frequency">
                <NativeSelect
                  id="sub-frequency"
                  value={formFrequency}
                  onChange={(e) => {
                    setFormFrequency(e.target.value as Frequency);
                    setErrors((prev) => ({ ...prev, day: undefined, next: undefined }));
                  }}
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="weekly">Weekly</option>
                </NativeSelect>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {formFrequency === "monthly" ? (
                <Field label="Charge day" htmlFor="sub-day" hint="Day of the month (1–31)" error={errors.day}>
                  <Input
                    id="sub-day"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={formBillingDay}
                    aria-invalid={!!errors.day}
                    onChange={(e) => {
                      setFormBillingDay(e.target.value);
                      clearError("day");
                    }}
                    className="num"
                  />
                </Field>
              ) : (
                <Field label="Next charge" htmlFor="sub-next" hint={formFrequency === "weekly" ? "Repeats every 7 days" : "Repeats every year"}
                  error={errors.next}
                >
                  <Input
                    id="sub-next"
                    type="date"
                    value={formNextDate}
                    aria-invalid={!!errors.next}
                    onChange={(e) => {
                      setFormNextDate(e.target.value);
                      clearError("next");
                    }}
                  />
                </Field>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpened(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editingItem ? "Save changes" : "Add subscription"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
