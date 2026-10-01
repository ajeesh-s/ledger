"use client";

import React, { useState, useEffect } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { AmountInput } from "@/components/AmountInput";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Coffee, Utensils, ShoppingCart, Bus, Fuel, Film, Zap } from "lucide-react";
import { useCurrency } from "@/lib/currency-context";

import { CategorySelect } from "@/components/CategorySelect";

interface QuickLogModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const QUICK_PRESETS = [
  { name: "Coffee", amount: 3.50, categoryName: "Dining out", icon: Coffee },
  { name: "Lunch", amount: 12.50, categoryName: "Dining out", icon: Utensils },
  { name: "Groceries", amount: 45.00, categoryName: "Groceries", icon: ShoppingCart },
  { name: "Transit", amount: 4.20, categoryName: "Transport", icon: Bus },
  { name: "Fuel", amount: 50.00, categoryName: "Transport", icon: Fuel },
  { name: "Cinema", amount: 15.00, categoryName: "Entertainment", icon: Film },
];

export function QuickLogModal({ open, onOpenChange, onSuccess }: QuickLogModalProps) {
  const { currency: userCurrency, symbol } = useCurrency();
  const [submitting, setSubmitting] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState<number>(0);
  const [accountId, setAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [occurredOn, setOccurredOn] = useState<string>(
    new Date().toISOString().split("T")[0]!
  );
  const [note, setNote] = useState<string>("");

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open]);

  const loadData = async () => {
    try {
      const [accRes, catRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/accounts"),
        fetchApi<{ data: any[] }>("/v1/categories"),
      ]);
      const fetchedAccs = accRes.data ?? [];
      const fetchedCats = catRes.data ?? [];
      setAccounts(fetchedAccs);
      setCategories(fetchedCats);

      if (fetchedAccs.length > 0 && !accountId) {
        setAccountId(fetchedAccs[0].id);
      }
      if (fetchedCats.length > 0 && !categoryId) {
        const defaultCat = fetchedCats.find((c: any) => c.kind === type) || fetchedCats[0];
        setCategoryId(defaultCat?.id || "");
      }
    } catch (err) {
      console.error("Failed to load modal dependencies:", err);
    }
  };

  const handleApplyPreset = (preset: typeof QUICK_PRESETS[0]) => {
    setType("expense");
    setAmount(preset.amount);
    setNote(preset.name);

    const matchingCat = categories.find(
      (c) => c.name.toLowerCase().includes(preset.categoryName.toLowerCase()) || c.kind === "expense"
    );
    if (matchingCat) {
      setCategoryId(matchingCat.id);
    }
    toast.info(`Preset applied: ${preset.name} (${symbol}${preset.amount.toFixed(2)})`);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!amount || amount <= 0) {
      toast.error("Please enter a valid positive amount.");
      return;
    }
    if (!accountId) {
      toast.error("Please select an account.");
      return;
    }

    setSubmitting(true);
    try {
      const selectedAcc = accounts.find((a) => a.id === accountId);
      const accCurrency = selectedAcc?.currency || userCurrency || "GBP";
      const rawVal = type === "expense" ? -Math.abs(amount) : Math.abs(amount);
      const minor = BigInt(Math.round(rawVal * 100));

      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId,
          categoryId: categoryId || undefined,
          amountMinor: minor.toString(),
          currency: accCurrency,
          occurredOn,
          note: note.trim() || undefined,
        }),
      });

      toast.success(`Logged ${type === "expense" ? "Expense" : "Income"}: ${symbol}${amount.toFixed(2)}`);
      onOpenChange(false);
      setAmount(0);
      setNote("");
      if (onSuccess) onSuccess();
      window.dispatchEvent(new CustomEvent("ledger:transaction-logged"));
    } catch (err: any) {
      toast.error(err.message || "Failed to log transaction");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-6 bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)] rounded-3xl shadow-2xl">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
              <Zap className="w-5 h-5" />
            </div>
            <DialogTitle className="text-xl font-extrabold text-[var(--color-text-primary)]">
              Quick Log Transaction
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs font-medium text-[var(--color-text-secondary)]">
            Log an expense or income in seconds. Press <kbd className="px-1.5 py-0.5 rounded bg-[var(--color-surface-2)] text-[10px] font-mono border border-[var(--color-border)]">N</kbd> anytime for this dialog.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* 1-Tap Presets */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-[var(--color-text-secondary)] uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--color-secondary-text)]" />
                1-Tap Expense Presets
              </span>
              <span className="text-[10px] text-[var(--color-text-muted)]">One click to fill</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_PRESETS.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    className="flex items-center gap-2 p-2.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text-primary)] hover:border-[var(--color-primary)] transition-all cursor-pointer"
                  >
                    <Icon className="w-4 h-4 shrink-0 text-[var(--color-secondary-text)]" />
                    <div className="overflow-hidden">
                      <p className="text-xs font-bold leading-tight truncate">{p.name}</p>
                      <p className="text-[10px] text-[var(--color-text-secondary)] font-medium">{symbol}{p.amount.toFixed(2)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {/* Type Switcher */}
            <div className="grid grid-cols-2 p-1 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setType("expense");
                  if (categoryId) {
                    const selected = categories.find((c) => c.id === categoryId);
                    if (selected && selected.kind !== "expense") setCategoryId("");
                  }
                }}
                className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  type === "expense"
                    ? "bg-[var(--color-surface)] text-[var(--color-error)] shadow-xs"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                Expense (−)
              </button>
              <button
                type="button"
                onClick={() => {
                  setType("income");
                  if (categoryId) {
                    const selected = categories.find((c) => c.id === categoryId);
                    if (selected && selected.kind !== "income") setCategoryId("");
                  }
                }}
                className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  type === "income"
                    ? "bg-[var(--color-surface)] text-[var(--color-success)] shadow-xs"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                Income (+)
              </button>
            </div>

            {/* Amount Field */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-[var(--color-text-primary)]">Amount ({symbol})</label>
              <AmountInput
                value={amount}
                onChange={(val) => setAmount(Number(val))}
                placeholder="0.00"
                currencySymbol={symbol}
              />
            </div>

            {/* Account & Category Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-primary)]">Account Envelope</label>
                <Select value={accountId} onValueChange={setAccountId}>
                  <SelectTrigger className="w-full rounded-2xl border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text-primary)]">
                    <SelectValue placeholder="Select Account" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl bg-[var(--color-surface)] border-[var(--color-border)]">
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-primary)]">Category & Subcategory</label>
                <CategorySelect
                  categories={categories}
                  value={categoryId}
                  onChange={setCategoryId}
                  kindFilter={type}
                  placeholder="Select Category or Subcategory..."
                />
              </div>
            </div>

            {/* Date & Note Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-primary)]">Date</label>
                <Input
                  type="date"
                  value={occurredOn}
                  onChange={(e) => setOccurredOn(e.target.value)}
                  className="rounded-2xl border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text-primary)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-primary)]">Note / Payee</label>
                <Input
                  type="text"
                  placeholder="e.g. Starbucks, Salary, Tesco"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="rounded-2xl border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
                />
              </div>
            </div>

            {/* Submit Actions */}
            <div className="flex items-center justify-end gap-2 pt-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                className="rounded-2xl text-xs font-bold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-2)] cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-2xl text-xs font-bold bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] shadow-md px-6 cursor-pointer"
              >
                {submitting ? "Logging..." : "Confirm & Save"}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
