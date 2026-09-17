"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Wallet, Pencil, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";
import { STATIC_WORLD_CURRENCIES } from "@ledger/core";

export default function AccountsPage() {
  const { currency: userCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any | null>(null);

  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("GBP");

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const res = await fetchApi<{ data: any[] }>("/v1/accounts");
      setAccounts(res.data ?? []);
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Account Envelopes</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Manage custom accounts for organizing Cash, Credit Cards, and Savings envelopes
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Account Envelope</span>
        </Button>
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
          {accounts.map((acc) => (
            <motion.div key={acc.id} whileHover={{ y: -4 }}>
              <Card className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
                      <Wallet className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{acc.name}</h3>
                      <Badge variant="secondary" className="mt-0.5">{acc.currency}</Badge>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500" onClick={() => openEditModal(acc)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-500" onClick={() => handleDelete(acc.id, acc.name)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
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
    </div>
  );
}
