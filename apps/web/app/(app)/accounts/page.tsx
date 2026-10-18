"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Archive, Landmark, Pencil, Plus, Receipt, Wallet } from "lucide-react";
import { currencyExponent, format, fromMinorUnits } from "@ledger/core";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/lib/currency-context";
import { useLedgerRefresh } from "@/lib/use-ledger-refresh";
import { cn } from "@/lib/utils";
import { checkAmount, checkName, focusFirstError } from "@/lib/validation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, IconTile, PageHeader, Skeleton, StatCard } from "@/components/ui/kit";

const NAME_SUGGESTIONS = ["Everyday", "Bills", "Savings", "Cash", "Credit card"];

type Balance = { balanceMinor: bigint; count: number };
type Errors = Record<string, string | undefined>;

/** Transactions allow 500-character notes; the transfer adds a "Transfer to <account>: " prefix. */
const TRANSFER_NOTE_MAX = 300;
const TRANSFER_IDS: Record<string, string> = {
  from: "transfer-from",
  to: "transfer-to",
  amount: "transfer-amount",
  note: "transfer-note",
};

export default function AccountsPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountBalances, setAccountBalances] = useState<Record<string, Balance>>({});

  // Create / edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("GBP");
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();

  // Archive
  const [archiveTarget, setArchiveTarget] = useState<any | null>(null);
  const [archiving, setArchiving] = useState(false);

  // Transfer
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [fromAccount, setFromAccount] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [transferErrors, setTransferErrors] = useState<Errors>({});
  const clearTransferError = (...keys: string[]) =>
    setTransferErrors((prev) => {
      const next = { ...prev };
      keys.forEach((k) => (next[k] = undefined));
      return next;
    });

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const [res, txRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/accounts"),
        fetchApi<{ data: any[] }>("/v1/transactions?limit=5000").catch(() => ({ data: [] as any[] })),
      ]);

      const accs = res.data ?? [];
      setAccounts(accs);

      // Balance & entry count per account, derived from the ledger
      const balMap: Record<string, Balance> = {};
      accs.forEach((a) => {
        balMap[a.id] = { balanceMinor: 0n, count: 0 };
      });
      (txRes.data ?? []).forEach((tx: any) => {
        const entry = tx.accountId ? balMap[tx.accountId] : undefined;
        if (entry) {
          entry.balanceMinor += BigInt(tx.amountMinor ?? 0);
          entry.count += 1;
        }
      });
      setAccountBalances(balMap);
    } catch (err: any) {
      console.error("Failed to load accounts:", err);
      toast.error("Couldn't load accounts", err?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useLedgerRefresh(loadAccounts);

  /* ── Create / edit ─────────────────────────────────────────────────── */

  const openCreateModal = (presetName = "") => {
    setEditingAccount(null);
    setName(presetName);
    setCurrency(userCurrency || "GBP");
    setNameError(undefined);
    setModalOpen(true);
  };

  const openEditModal = (acc: any) => {
    setEditingAccount(acc);
    setName(acc.name);
    setCurrency(acc.currency);
    setNameError(undefined);
    setModalOpen(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    const checked = checkName(name, { label: "an account name" });
    let error = checked.ok ? undefined : checked.error;
    if (checked.ok) {
      const lower = checked.value.toLowerCase();
      const duplicate = accounts.some(
        (a) => a.id !== editingAccount?.id && String(a.name ?? "").trim().replace(/\s+/g, " ").toLowerCase() === lower
      );
      if (duplicate) error = "You already have an account with this name.";
    }
    setNameError(error);
    if (error || !checked.ok) {
      focusFirstError({ name: error }, () => "account-name");
      return;
    }
    const trimmed = checked.value;
    setSaving(true);
    try {
      if (editingAccount) {
        await fetchApi(`/v1/accounts/${editingAccount.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: trimmed, currency }),
        });
        toast.success("Account updated", trimmed);
      } else {
        await fetchApi("/v1/accounts", {
          method: "POST",
          body: JSON.stringify({ name: trimmed, currency }),
        });
        toast.success("Account created", `${trimmed} is ready to use.`);
      }
      setModalOpen(false);
      void loadAccounts();
    } catch (err: any) {
      toast.error("Couldn't save account", err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Archive ───────────────────────────────────────────────────────── */

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await fetchApi(`/v1/accounts/${archiveTarget.id}`, { method: "DELETE" });
      toast.show({ title: "Account archived", message: archiveTarget.name, color: "gray" });
      setArchiveTarget(null);
      void loadAccounts();
    } catch (err: any) {
      toast.error("Couldn't archive account", err.message);
    } finally {
      setArchiving(false);
    }
  };

  /* ── Transfer ──────────────────────────────────────────────────────── */

  const openTransferModal = () => {
    if (accounts.length < 2) {
      toast.show({
        title: "You need two accounts",
        message: "Create another account to move money between them.",
        color: "amber",
      });
      return;
    }
    setFromAccount(accounts[0]?.id || "");
    setToAccount(accounts[1]?.id || "");
    setTransferAmount("");
    setTransferNote("Account transfer");
    setTransferErrors({});
    setTransferModalOpen(true);
  };

  const handleExecuteTransfer = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (transferring) return;
    const fromAcc = accounts.find((a) => a.id === fromAccount);
    const toAcc = accounts.find((a) => a.id === toAccount);
    const fromCurrency: string = fromAcc?.currency || userCurrency || "GBP";

    const next: Errors = {};
    if (!fromAcc) next.from = "Choose an account to move money from.";
    if (!toAcc) next.to = "Choose an account to move money to.";
    else if (fromAcc && fromAcc.id === toAcc.id) next.to = "Choose a different account.";
    else if (fromAcc && fromAcc.currency !== toAcc.currency) {
      next.to = `These accounts use different currencies (${fromAcc.currency} and ${toAcc.currency}). Transfers need the same currency.`;
    }
    const amt = checkAmount(transferAmount, fromCurrency);
    if (!amt.ok) next.amount = amt.error;
    if (transferNote.trim().length > TRANSFER_NOTE_MAX) next.note = `Keep it under ${TRANSFER_NOTE_MAX} characters.`;

    setTransferErrors(next);
    if (Object.values(next).some(Boolean) || !amt.ok || !fromAcc || !toAcc) {
      focusFirstError(next, (k) => TRANSFER_IDS[k] ?? k);
      return;
    }

    setTransferring(true);
    try {
      const fromMinor = (-amt.value.minor).toString();
      const toMinor = amt.value.minor.toString();
      const noteText = transferNote.trim();
      // Local date — toISOString() is UTC and dates the transfer yesterday/tomorrow near midnight.
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

      // Outflow from source account
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: fromAccount,
          amountMinor: fromMinor,
          currency: fromCurrency,
          occurredOn: today,
          note: noteText ? `Transfer to ${toAcc.name}: ${noteText}` : `Transfer to ${toAcc.name}`,
        }),
      });

      // Inflow to destination account
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: toAccount,
          amountMinor: toMinor,
          currency: toAcc.currency || fromCurrency,
          occurredOn: today,
          note: noteText ? `Transfer from ${fromAcc.name}: ${noteText}` : `Transfer from ${fromAcc.name}`,
        }),
      });

      toast.success(
        "Transfer complete",
        `Moved ${format(fromMinorUnits(amt.value.minor, fromCurrency))} from ${fromAcc.name} to ${toAcc.name}.`
      );
      setTransferModalOpen(false);
      void loadAccounts();
    } catch (err: any) {
      toast.error("Transfer failed", err.message);
    } finally {
      setTransferring(false);
    }
  };

  /* ── Totals ────────────────────────────────────────────────────────── */

  const totals = useMemo(() => {
    const byCurrency = new Map<string, bigint>();
    let entries = 0;
    for (const acc of accounts) {
      const info = accountBalances[acc.id];
      byCurrency.set(acc.currency, (byCurrency.get(acc.currency) ?? 0n) + (info?.balanceMinor ?? 0n));
      entries += info?.count ?? 0;
    }
    const primary = byCurrency.has(userCurrency) ? userCurrency : (byCurrency.keys().next().value ?? userCurrency ?? "GBP");
    const others = [...byCurrency.entries()].filter(([c]) => c !== primary);
    return { primary, primaryMinor: byCurrency.get(primary) ?? 0n, others, entries };
  }, [accounts, accountBalances, userCurrency]);

  const initialLoading = loading && accounts.length === 0;
  const transferCurrency: string | undefined = accounts.find((a) => a.id === fromAccount)?.currency;
  const transferExponent = (() => {
    try {
      return currencyExponent(transferCurrency || userCurrency || "GBP");
    } catch {
      return 2;
    }
  })();
  const fmt = (minor: bigint, cur: string) => format(fromMinorUnits(minor, cur));

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Accounts"
        description="Where your money lives — current accounts, cash, cards and savings."
        actions={
          accounts.length > 0 ? (
            <>
              <Button variant="outline" onClick={openTransferModal}>
                <ArrowLeftRight />
                Transfer
              </Button>
              <Button onClick={() => openCreateModal()}>
                <Plus />
                Add account
              </Button>
            </>
          ) : undefined
        }
      />

      {initialLoading ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className={cn("h-[108px] rounded-card", i === 0 && "col-span-2 lg:col-span-1")} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-40 rounded-card" />
            ))}
          </div>
        </>
      ) : accounts.length === 0 ? (
        <Card className="overflow-hidden p-0 sm:p-0">
          <div className="hero-surface px-6 py-8 text-center sm:px-10 sm:py-10">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <Wallet className="size-7" />
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight sm:text-2xl">Create your first account</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/75">
              Every transaction belongs to an account, so you&apos;ll need one before you can log spending. Start with
              the place your pay lands.
            </p>
            <Button size="lg" variant="gold" className="mt-6" onClick={() => openCreateModal()}>
              <Plus />
              Add account
            </Button>
          </div>
          <div className="space-y-3 p-5 text-center sm:p-6">
            <p className="text-[13px] text-fg-2">Or start with a common one</p>
            <div className="flex flex-wrap justify-center gap-2">
              {NAME_SUGGESTIONS.map((s) => (
                <Button key={s} variant="outline" size="sm" onClick={() => openCreateModal(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* ── Summary ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <StatCard
              className="col-span-2 lg:col-span-1"
              label="Total balance"
              icon={Landmark}
              tone={totals.primaryMinor < 0n ? "negative" : "primary"}
              colorValue={totals.primaryMinor < 0n}
              value={fmt(totals.primaryMinor, totals.primary)}
              hint={
                totals.others.length > 0
                  ? `Plus ${totals.others.map(([c, m]) => fmt(m, c)).join(", ")}`
                  : `Across ${accounts.length} ${accounts.length === 1 ? "account" : "accounts"}`
              }
            />
            <StatCard
              label="Accounts"
              icon={Wallet}
              value={accounts.length}
              hint={accounts.length < 2 ? "Add another to transfer" : "Active"}
            />
            <StatCard label="Transactions" icon={Receipt} value={totals.entries} hint="Logged to these accounts" />
          </div>

          {/* ── Account cards ───────────────────────────────────────── */}
          <div data-tour="accounts" className="stagger grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {accounts.map((acc) => {
              const info = accountBalances[acc.id] ?? { balanceMinor: 0n, count: 0 };
              const negative = info.balanceMinor < 0n;
              return (
                <Card key={acc.id} className="lift flex flex-col gap-5 p-5 sm:p-5">
                  <div className="flex items-start gap-3">
                    <IconTile icon={Wallet} tone="primary" className="size-10" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[15px] font-semibold tracking-tight text-fg">{acc.name}</h3>
                      <p className="mt-0.5 text-xs text-fg-3">
                        {info.count} {info.count === 1 ? "transaction" : "transactions"}
                      </p>
                    </div>
                    <div className="-mr-2 -mt-2 flex shrink-0 items-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(acc)}
                        aria-label={`Edit ${acc.name}`}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:bg-negative-subtle hover:text-negative"
                        onClick={() => setArchiveTarget(acc)}
                        aria-label={`Archive ${acc.name}`}
                      >
                        <Archive />
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-3 border-t border-line pt-4">
                    <div className="min-w-0">
                      <p className="text-xs text-fg-3">Balance</p>
                      <p
                        className={cn(
                          "num mt-0.5 truncate text-2xl font-semibold tracking-tight",
                          negative ? "text-negative" : "text-fg"
                        )}
                      >
                        {fmt(info.balanceMinor, acc.currency)}
                      </p>
                    </div>
                    <Badge variant="secondary">{acc.currency}</Badge>
                  </div>
                </Card>
              );
            })}

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line-strong p-5 text-sm font-medium text-fg-2 transition-colors hover:border-accent hover:bg-surface-2/60 hover:text-fg"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-surface-2">
                <Plus className="size-4" />
              </span>
              Add account
            </button>
          </div>
        </>
      )}

      {/* ── Create / edit dialog ─────────────────────────────────────── */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSave} noValidate className="grid gap-5">
            <DialogHeader>
              <DialogTitle>{editingAccount ? "Edit account" : "Add account"}</DialogTitle>
              <DialogDescription>
                {editingAccount
                  ? "Rename this account. Its transactions stay as they are."
                  : "Give it a name you'll recognise when logging spending."}
              </DialogDescription>
            </DialogHeader>

            <Field label="Name" htmlFor="account-name" error={nameError}>
              <Input
                id="account-name"
                autoFocus
                placeholder="e.g. Everyday, Cash, Savings"
                value={name}
                maxLength={100}
                aria-invalid={!!nameError}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(undefined);
                }}
              />
            </Field>

            {!editingAccount && (
              <div className="-mt-2 flex flex-wrap gap-1.5">
                {NAME_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setName(s);
                      setNameError(undefined);
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      name === s
                        ? "border-primary bg-primary-subtle text-primary-subtle-fg"
                        : "border-line text-fg-2 hover:bg-surface-2 hover:text-fg"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3.5 py-3">
              <div>
                <p className="text-[13px] font-medium text-fg">Currency</p>
                <p className="text-xs text-fg-3">Uses your main currency from Settings</p>
              </div>
              <Badge variant="outline" className="num">
                {currency}
              </Badge>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editingAccount ? "Save changes" : "Add account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Archive confirm ──────────────────────────────────────────── */}
      <Dialog open={!!archiveTarget} onOpenChange={(open) => !open && setArchiveTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Archive {archiveTarget?.name}?</DialogTitle>
            <DialogDescription>
              It will be hidden from your accounts and from Quick Log. Past transactions are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleArchive} disabled={archiving}>
              {archiving ? "Archiving…" : "Archive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Transfer dialog ──────────────────────────────────────────── */}
      <Dialog open={transferModalOpen} onOpenChange={setTransferModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleExecuteTransfer} noValidate className="grid gap-5">
            <DialogHeader>
              <DialogTitle>Transfer between accounts</DialogTitle>
              <DialogDescription>Logs a matching withdrawal and deposit, dated today.</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
              <Field label="From" htmlFor="transfer-from" error={transferErrors.from}>
                <NativeSelect
                  id="transfer-from"
                  value={fromAccount}
                  aria-invalid={!!transferErrors.from}
                  onChange={(e) => {
                    setFromAccount(e.target.value);
                    clearTransferError("from", "to", "amount");
                  }}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.currency})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="To" htmlFor="transfer-to" error={transferErrors.to}>
                <NativeSelect
                  id="transfer-to"
                  value={toAccount}
                  onChange={(e) => {
                    setToAccount(e.target.value);
                    clearTransferError("to");
                  }}
                  aria-invalid={!!transferErrors.to}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.currency})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <Field
              label={transferCurrency ? `Amount (${transferCurrency})` : "Amount"}
              htmlFor="transfer-amount"
              error={transferErrors.amount}
            >
              <Input
                id="transfer-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={transferExponent > 0 ? `0.${"0".repeat(transferExponent)}` : "0"}
                className="num"
                value={transferAmount}
                aria-invalid={!!transferErrors.amount}
                onChange={(e) => {
                  setTransferAmount(e.target.value);
                  clearTransferError("amount");
                }}
              />
            </Field>

            <Field label="Note" htmlFor="transfer-note" hint="Optional" error={transferErrors.note}>
              <Input
                id="transfer-note"
                placeholder="e.g. Monthly savings"
                value={transferNote}
                maxLength={TRANSFER_NOTE_MAX}
                aria-invalid={!!transferErrors.note}
                onChange={(e) => {
                  setTransferNote(e.target.value);
                  clearTransferError("note");
                }}
              />
            </Field>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTransferModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={transferring}>
                {transferring ? "Transferring…" : "Transfer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
