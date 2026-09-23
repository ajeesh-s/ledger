"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AmountInput } from "@/components/AmountInput";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Wallet, Pencil, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";
import { STATIC_WORLD_CURRENCIES, format, fromMinorUnits } from "@ledger/core";

export default function AccountsPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any | null>(null);

  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("GBP");

  const [accountBalances, setAccountBalances] = useState<Record<string, { balanceMinor: bigint; count: number }>>({});

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const [res, txRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/accounts"),
        fetchApi<{ data: any[] }>("/v1/transactions?limit=1000").catch(() => ({ data: [] })),
      ]);

      const accs = res.data ?? [];
      setAccounts(accs);

      // Compute balance & count per account
      const balMap: Record<string, { balanceMinor: bigint; count: number }> = {};
      accs.forEach((a) => {
        balMap[a.id] = { balanceMinor: 0n, count: 0 };
      });

      (txRes.data ?? []).forEach((tx: any) => {
        if (tx.accountId && balMap[tx.accountId]) {
          balMap[tx.accountId]!.balanceMinor += BigInt(tx.amountMinor ?? 0);
          balMap[tx.accountId]!.count += 1;
        }
      });

      setAccountBalances(balMap);
    } catch (err) {
      console.error("Failed to load accounts:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const openCreateModal = () => {
    setEditingAccount(null);
    setName("");
    setCurrency(userCurrency || "GBP");
    setModalOpen(true);
  };

  const openEditModal = (acc: any) => {
    setEditingAccount(acc);
    setName(acc.name);
    setCurrency(acc.currency);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) return;

    try {
      if (editingAccount) {
        await fetchApi(`/v1/accounts/${editingAccount.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name, currency }),
        });
        toast.show({ title: "Account Updated", message: `Updated ${name}`, color: "teal" });
      } else {
        await fetchApi("/v1/accounts", {
          method: "POST",
          body: JSON.stringify({ name, currency }),
        });
        toast.show({ title: "Account Created", message: `Created ${name}`, color: "teal" });
      }
      setModalOpen(false);
      loadAccounts();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleDelete = async (id: string, accName: string) => {
    if (!confirm(`Are you sure you want to archive account "${accName}"?`)) return;

    try {
      await fetchApi(`/v1/accounts/${id}`, { method: "DELETE" });
      toast.show({ title: "Account Archived", message: `Archived ${accName}`, color: "gray" });
      loadAccounts();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [fromAccount, setFromAccount] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [transferAmount, setTransferAmount] = useState<number | string>(0);
  const [transferNote, setTransferNote] = useState("");

  const openTransferModal = () => {
    if (accounts.length < 2) {
      toast.show({ title: "At least 2 accounts required", message: "Create another account to transfer money.", color: "amber" });
      return;
    }
    setFromAccount(accounts[0]?.id || "");
    setToAccount(accounts[1]?.id || "");
    setTransferAmount(0);
    setTransferNote("Account Transfer");
    setTransferModalOpen(true);
  };

  const handleExecuteTransfer = async () => {
    if (!fromAccount || !toAccount || fromAccount === toAccount) {
      toast.show({ title: "Invalid Selection", message: "Select two different accounts for transfer.", color: "red" });
      return;
    }
    const tAmt = Number(transferAmount);
    if (!tAmt || tAmt <= 0) {
      toast.show({ title: "Invalid Amount", message: "Please enter a valid positive transfer amount.", color: "red" });
      return;
    }

    try {
      const fromAcc = accounts.find((a) => a.id === fromAccount);
      const toAcc = accounts.find((a) => a.id === toAccount);

      const fromMinor = Math.round(-tAmt * 100).toString();
      const toMinor = Math.round(tAmt * 100).toString();
      const today = new Date().toISOString().split("T")[0]!;

      // Outflow from source account
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: fromAccount,
          amountMinor: fromMinor,
          currency: fromAcc?.currency || "GBP",
          occurredOn: today,
          note: `Transfer to ${toAcc?.name}: ${transferNote}`,
        }),
      });

      // Inflow to destination account
      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: toAccount,
          amountMinor: toMinor,
          currency: toAcc?.currency || "GBP",
          occurredOn: today,
          note: `Transfer from ${fromAcc?.name}: ${transferNote}`,
        }),
      });

      toast.show({
        title: "Transfer Complete!",
        message: `Transferred ${fromAcc?.currency || "GBP"} ${tAmt.toFixed(2)} from ${fromAcc?.name} to ${toAcc?.name}.`,
        color: "teal",
      });

      setTransferModalOpen(false);
      loadAccounts();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Account Envelopes</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Manage custom accounts for organizing Cash, Credit Cards, and Savings envelopes
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={openTransferModal} className="border-slate-200">
            <span>⇄ Transfer Money</span>
          </Button>

          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Add Account Envelope</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm">Loading accounts...</div>
      ) : accounts.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="flex flex-col items-center gap-3">
            <Wallet className="w-12 h-12 text-slate-300" />
            <h3 className="text-lg font-bold text-slate-900">No account envelopes set up yet.</h3>
            <p className="text-sm text-slate-500 max-w-sm">
              Create account labels like "Main Account", "Everyday Cash", or "Emergency Savings".
            </p>
            <Button variant="outline" onClick={openCreateModal} className="mt-2">
              Create Your First Account
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {accounts.map((acc) => {
            const info = accountBalances[acc.id] || { balanceMinor: 0n, count: 0 };
            const balMoney = fromMinorUnits(info.balanceMinor, acc.currency);
            const balFormatted = format(balMoney);

            return (
              <motion.div key={acc.id} whileHover={{ y: -4 }}>
                <Card className="p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Wallet className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">{acc.name}</h3>
                        <Badge variant="secondary" className="mt-0.5">{acc.currency}</Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white" onClick={() => openEditModal(acc)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30" onClick={() => handleDelete(acc.id, acc.name)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Current Balance</span>
                      <p className={`text-xl font-black tracking-tight ${info.balanceMinor >= 0n ? "text-slate-900 dark:text-white" : "text-rose-600 dark:text-rose-400"}`}>
                        {balFormatted}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {info.count} {info.count === 1 ? "entry" : "entries"}
                    </span>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingAccount ? "Edit Account Envelope" : "Add Account Envelope"}</DialogTitle>
            <DialogDescription>Define envelope details for organizing cashflow</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Account Name *</label>
              <Input
                placeholder="e.g. Checking, Wallet Cash, Savings"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Currency</label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {STATIC_WORLD_CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="font-bold mr-2">{c.code}</span>
                      <span className="text-slate-500">({c.symbol} - {c.name})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save Account</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 1-Click Internal Account Transfer Modal */}
      <Dialog open={transferModalOpen} onOpenChange={setTransferModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>⇄ Transfer Money Between Envelopes</DialogTitle>
            <DialogDescription>
              Move money instantly between account envelopes with automated balanced ledger logging
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">From Account</label>
                <Select value={fromAccount} onValueChange={setFromAccount}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">To Account</label>
                <Select value={toAccount} onValueChange={setToAccount}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <AmountInput
              label="Transfer Amount"
              value={transferAmount}
              onChange={setTransferAmount}
              quickPills
              required
            />

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Note / Reason</label>
              <Input
                placeholder="e.g. Monthly Savings, Buffer Top-Up"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setTransferModalOpen(false)}>Cancel</Button>
              <Button
                onClick={handleExecuteTransfer}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                Execute Transfer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
