"use client";

import React, { useState, useEffect } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { AmountInput } from "@/components/AmountInput";
import { CategorySelect, dedupeCategories } from "@/components/CategorySelect";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/kit";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowDownLeft, ArrowUpRight, Coffee, Utensils, ShoppingCart, Bus, Fuel, Film } from "lucide-react";
import { useCurrency } from "@/lib/currency-context";
import { currencyExponent, format, fromMinorUnits, getCurrencyInfo } from "@ledger/core";
import { checkAmount, checkDate, focusFirstError } from "@/lib/validation";
import { track } from "@/lib/analytics";

type Errors = Record<string, string | undefined>;
const FIELD_IDS: Record<string, string> = {
  amount: "quicklog-amount",
  categoryId: "quicklog-category",
  accountId: "quicklog-account",
  occurredOn: "quicklog-date",
  note: "quicklog-note",
};
const NOTE_MAX = 500;

interface QuickLogModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (() => void) | undefined;
}

/** `match` = category-name keywords tried in order (first hit wins), so presets land in a sensible category. */
const QUICK_PRESETS = [
  { name: "Coffee", amount: 3.5, match: ["restaurant", "dining", "coffee"], icon: Coffee },
  { name: "Lunch", amount: 12.5, match: ["restaurant", "dining"], icon: Utensils },
  { name: "Groceries", amount: 45.0, match: ["grocer", "supermarket"], icon: ShoppingCart },
  { name: "Transit", amount: 4.2, match: ["transit", "commute", "transport"], icon: Bus },
  { name: "Fuel", amount: 50.0, match: ["fuel", "transport"], icon: Fuel },
  { name: "Cinema", amount: 15.0, match: ["entertainment", "streaming"], icon: Film },
];

/** Today's date as YYYY-MM-DD in the user's local timezone. */
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type TxType = "expense" | "income";

export function QuickLogModal({ open, onOpenChange, onSuccess }: QuickLogModalProps) {
  const { currency: userCurrency, symbol } = useCurrency();
  const [submitting, setSubmitting] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState<number | string>("");
  const [accountId, setAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [occurredOn, setOccurredOn] = useState<string>(localToday());
  const [note, setNote] = useState<string>("");
  const [errors, setErrors] = useState<Errors>({});
  const clearError = (key: string) => setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

  useEffect(() => {
    if (open) {
      setOccurredOn(localToday());
      setErrors({});
      void loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadData = async () => {
    try {
      const [accRes, catRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/accounts"),
        fetchApi<{ data: any[] }>("/v1/categories"),
      ]);
      const fetchedAccs = accRes.data ?? [];
      const fetchedCats = dedupeCategories(catRes.data ?? []);
      setAccounts(fetchedAccs);
      setCategories(fetchedCats);

      // Default to the first account, and re-default if the remembered one was archived since.
      if (fetchedAccs.length > 0 && !fetchedAccs.some((a: any) => a.id === accountId)) {
        setAccountId(fetchedAccs[0].id);
      } else if (fetchedAccs.length === 0) {
        setAccountId("");
      }
      if (fetchedCats.length > 0 && !categoryId) {
        const defaultCat = fetchedCats.find((c: any) => c.kind === type) || fetchedCats[0];
        setCategoryId(defaultCat?.id || "");
      }
    } catch (err) {
      console.error("Failed to load modal dependencies:", err);
    }
  };

  const changeType = (next: TxType) => {
    setType(next);
    clearError("categoryId");
    const selected = categories.find((c) => c.id === categoryId);
    if (selected && selected.kind !== next) {
      const fallback = categories.find((c) => c.kind === next && !c.parentId);
      setCategoryId(fallback?.id ?? "");
    }
  };

  const handleApplyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    setType("expense");
    // Preset amounts are in "cents" currencies; for whole-number currencies (JPY, KRW…) let the user type it.
    if (presetAmountsFit) setAmount(preset.amount);
    else {
      setAmount("");
      requestAnimationFrame(() => document.getElementById("quicklog-amount")?.focus());
    }
    setNote(preset.name);
    setErrors({});

    const expenseCats = categories.filter((c) => c.kind === "expense");
    let matchingCat: any;
    for (const kw of preset.match) {
      matchingCat = expenseCats.find((c) => c.name.toLowerCase().includes(kw));
      if (matchingCat) break;
    }
    matchingCat ??= expenseCats.find((c) => c.id === categoryId) ?? expenseCats[0];
    if (matchingCat) setCategoryId(matchingCat.id);
  };

  const numericAmount = Number(amount) || 0;
  // Radix Select can report "" while options are still mounting; fall back to the first account.
  const selectedAccountId = accountId || accounts[0]?.id || "";
  const selectedAcc = accounts.find((a) => a.id === selectedAccountId);
  const accCurrency: string = selectedAcc?.currency || userCurrency || "GBP";
  const accSymbol = getCurrencyInfo(accCurrency).symbol || symbol;
  const presetAmountsFit = currencyExponent(accCurrency) > 0;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;

    const next: Errors = {};
    const amt = checkAmount(amount, accCurrency);
    if (!amt.ok) next.amount = amt.error;
    if (categoryId) {
      const cat = categories.find((c) => c.id === categoryId);
      if (cat && cat.kind !== type) {
        next.categoryId = type === "expense" ? "Pick an expense category." : "Pick an income category.";
      }
    }
    if (!selectedAccountId || !selectedAcc) next.accountId = "Choose an account.";
    const date = checkDate(occurredOn);
    if (!date.ok) next.occurredOn = date.error;
    if (note.trim().length > NOTE_MAX) next.note = `Keep it under ${NOTE_MAX} characters.`;

    setErrors(next);
    if (Object.values(next).some(Boolean) || !amt.ok) {
      focusFirstError(next, (k) => FIELD_IDS[k] ?? k);
      return;
    }

    setSubmitting(true);
    try {
      const minor = type === "expense" ? -amt.value.minor : amt.value.minor;

      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: selectedAccountId,
          categoryId: categoryId || undefined,
          amountMinor: minor.toString(),
          currency: accCurrency,
          occurredOn,
          note: note.trim() || undefined,
        }),
      });

      toast.success(
        `${type === "expense" ? "Expense" : "Income"} saved`,
        format(fromMinorUnits(amt.value.minor, accCurrency))
      );
      onOpenChange(false);
      setAmount("");
      setNote("");
      setErrors({});
      if (onSuccess) onSuccess();
      window.dispatchEvent(new CustomEvent("ledger:transaction-logged"));
      track("transaction_logged", "quick_log");
    } catch (err: any) {
      toast.error(err.message || "Couldn't save the transaction");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New transaction</DialogTitle>
          <DialogDescription>
            <span className="sm:hidden">Log an expense or income in seconds.</span>
            <span className="hidden sm:inline">
              Press{" "}
              <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-fg-2">N</kbd>{" "}
              anywhere to open this.
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-4">
          <div className="flex justify-center">
            <SegmentedControl
              value={type}
              onChange={changeType}
              layoutId="quicklog-type"
              options={[
                { value: "expense", label: "Expense", icon: ArrowUpRight },
                { value: "income", label: "Income", icon: ArrowDownLeft },
              ]}
            />
          </div>

          <AmountInput
            id="quicklog-amount"
            size="xl"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              clearError("amount");
            }}
            currency={accCurrency}
            currencySymbol={accSymbol}
            error={errors.amount}
            autoFocus
            aria-label={`${type === "expense" ? "Expense" : "Income"} amount`}
            toneClassName={type === "income" ? "text-positive" : undefined}
          />

          {type === "expense" && (
            <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1">
              {QUICK_PRESETS.map((p) => {
                const Icon = p.icon;
                const active = note === p.name && numericAmount === p.amount;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                      active
                        ? "border-accent/40 bg-primary-subtle text-primary-subtle-fg"
                        : "border-line bg-surface text-fg-2 hover:border-line-strong hover:text-fg"
                    )}
                  >
                    <Icon className="size-3.5" />
                    {p.name}
                    {presetAmountsFit && (
                      <span className="num text-fg-3">
                        {accSymbol}
                        {p.amount.toFixed(2)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <Field label="Category" htmlFor="quicklog-category" error={errors.categoryId}>
            <CategorySelect
              invalid={!!errors.categoryId}
              id="quicklog-category"
              categories={categories}
              value={categoryId}
              onChange={(v) => {
                setCategoryId(v);
                clearError("categoryId");
              }}
              kindFilter={type}
              placeholder={`Choose ${type === "expense" ? "an expense" : "an income"} category`}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Account" htmlFor="quicklog-account" error={errors.accountId}>
              <Select
                value={selectedAccountId}
                onValueChange={(v) => {
                  if (!v) return;
                  setAccountId(v);
                  clearError("accountId");
                  clearError("amount");
                }}
              >
                <SelectTrigger id="quicklog-account" aria-invalid={!!errors.accountId}>
                  <SelectValue placeholder="Choose account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      {acc.name}
                      {acc.currency && acc.currency !== userCurrency ? ` (${acc.currency})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label="Date" htmlFor="quicklog-date" error={errors.occurredOn}>
              <Input
                id="quicklog-date"
                type="date"
                value={occurredOn}
                aria-invalid={!!errors.occurredOn}
                onChange={(e) => {
                  setOccurredOn(e.target.value);
                  clearError("occurredOn");
                }}
              />
            </Field>
          </div>

          <Field label="Note" htmlFor="quicklog-note" error={errors.note}>
            <Input
              id="quicklog-note"
              type="text"
              placeholder={type === "expense" ? "e.g. Tesco, Netflix" : "e.g. Salary"}
              value={note}
              maxLength={NOTE_MAX}
              aria-invalid={!!errors.note}
              onChange={(e) => {
                setNote(e.target.value);
                clearError("note");
              }}
            />
          </Field>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="sm:min-w-28">
              {submitting ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
