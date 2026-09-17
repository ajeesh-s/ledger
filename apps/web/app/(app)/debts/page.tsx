"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits, toMinorUnits } from "@ledger/core";
import { toast } from "@/lib/toast";
import { AmountInput } from "@/components/AmountInput";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Snowflake, Flame, Trash2, Pencil, CheckCircle2, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";

export default function DebtsPage() {
  const { currency: userCurrency, symbol } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [debts, setDebts] = useState<any[]>([]);
  const [payoffPlans, setPayoffPlans] = useState<any | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<any | null>(null);

  const [name, setName] = useState("");
  const [balance, setBalance] = useState<number | string>(0);
  const [apr, setApr] = useState<number | string>(0);
  const [minPayment, setMinPayment] = useState<number | string>(0);

  const loadDebts = async () => {
    setLoading(true);
    try {
      const [debtsRes, payoffRes] = await Promise.all([
        fetchApi<{ data: any[] }>("/v1/debts"),
        fetchApi<{ data: any }>("/v1/debts/payoff-plan"),
      ]);
      setDebts(debtsRes.data ?? []);
      setPayoffPlans(payoffRes.data);
    } catch (err) {
      console.error("Failed to load debts:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDebts();
  }, []);

  const openCreateModal = () => {
    setEditingDebt(null);
    setName("");
    setBalance(0);
    setApr(0);
    setMinPayment(0);
    setModalOpen(true);
  };

  const openEditModal = (debt: any) => {
    setEditingDebt(debt);
    setName(debt.name);
    setBalance(Number(debt.balanceMinor) / 100);
    setApr(Number(debt.aprBps) / 100);
    setMinPayment(Number(debt.minimumPaymentMinor) / 100);
    setModalOpen(true);
  };

  const handleSaveDebt = async () => {
    if (!name.trim()) return;

    try {
      const balanceMinor = Math.round(Number(balance) * 100).toString();
      const aprBps = Math.round(Number(apr) * 100);
      const minimumPaymentMinor = Math.round(Number(minPayment) * 100).toString();

      if (editingDebt) {
        await fetchApi(`/v1/debts/${editingDebt.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name,
            balanceMinor: balanceMinor.toString(),
            aprBps,
            minimumPaymentMinor: minimumPaymentMinor.toString(),
          }),
        });
        toast.show({ title: "Debt Updated", message: `Updated ${name}`, color: "teal" });
      } else {
        await fetchApi("/v1/debts", {
          method: "POST",
          body: JSON.stringify({
            name,
            balanceMinor: balanceMinor.toString(),
            aprBps,
            minimumPaymentMinor: minimumPaymentMinor.toString(),
            currency: userCurrency || "GBP",
          }),
        });
        toast.show({ title: "Debt Created", message: `Added ${name}`, color: "teal" });
      }
      setModalOpen(false);
      loadDebts();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleDelete = async (id: string, debtName: string) => {
    if (!confirm(`Are you sure you want to delete debt record "${debtName}"?`)) return;

    try {
      await fetchApi(`/v1/debts/${id}`, { method: "DELETE" });
      toast.show({ title: "Debt Removed", message: `Deleted ${debtName}`, color: "gray" });
      loadDebts();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const currency = userCurrency || "GBP";
  const snowball = payoffPlans?.snowball;
  const avalanche = payoffPlans?.avalanche;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Debt Servicing Workspace</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Compare Snowball (psychological wins) vs Avalanche (interest minimization) payoff strategies
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Debt Obligation</span>
        </Button>
      </div>

      {/* Payoff Comparison Grid */}
      {snowball && avalanche && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-cyan-50 text-cyan-600">
                  <Snowflake className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Snowball Strategy</h3>
                  <p className="text-xs text-slate-500 font-medium">Smallest balance first for psychological momentum</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50">
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Months to Debt Free</span>
                  <span className="text-xl font-extrabold text-slate-900">{snowball.payoffMonths} Months</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Total Interest Cost</span>
                  <span className="text-xl font-extrabold text-rose-600">
                    {format(fromMinorUnits(BigInt(snowball.totalInterestPaidMinor), currency))}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-amber-50 text-amber-600">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Avalanche Strategy</h3>
                  <p className="text-xs text-slate-500 font-medium">Highest APR rate first to minimize total interest</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50">
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Months to Debt Free</span>
                  <span className="text-xl font-extrabold text-slate-900">{avalanche.payoffMonths} Months</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Total Interest Cost</span>
                  <span className="text-xl font-extrabold text-amber-600">
                    {format(fromMinorUnits(BigInt(avalanche.totalInterestPaidMinor), currency))}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Debts Table */}
      <Card className="overflow-hidden border-slate-200">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Debt Name</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead className="text-right">APR %</TableHead>
              <TableHead className="text-right">Min Monthly</TableHead>
              <TableHead className="text-right w-20">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-slate-400">Loading debts...</TableCell>
              </TableRow>
            ) : debts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <TrendingDown className="w-8 h-8" />
                    <p className="font-bold text-slate-700">No debt obligations recorded.</p>
                    <p className="text-xs">Add a debt to calculate Snowball & Avalanche payoff schedules.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              debts.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-extrabold text-slate-900">{d.name}</TableCell>
                  <TableCell className="text-right font-bold text-slate-900">
                    {format(fromMinorUnits(BigInt(d.balanceMinor), d.currency ?? "GBP"))}
                  </TableCell>
                  <TableCell className="text-right font-bold text-slate-700">
                    {(Number(d.aprBps) / 100).toFixed(2)}%
                  </TableCell>
                  <TableCell className="text-right font-bold text-emerald-600">
                    {format(fromMinorUnits(BigInt(d.minimumPaymentMinor), d.currency ?? "GBP"))}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-500" onClick={() => openEditModal(d)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-500" onClick={() => handleDelete(d.id, d.name)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingDebt ? "Edit Debt Obligation" : "Add Debt Obligation"}</DialogTitle>
            <DialogDescription>Configure balance, interest rate, and minimum payments</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Debt Name *</label>
              <Input
                placeholder="e.g. Visa Credit Card, Barclays Loan"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <AmountInput
              label={`Current Balance (${symbol})`}
              value={balance}
              onChange={setBalance}
              quickPills
              required
            />

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Annual Percentage Rate (APR %) *</label>
              <Input
                type="number"
                step="0.1"
                placeholder="19.9"
                value={apr}
                onChange={(e) => setApr(e.target.value)}
              />
            </div>

            <AmountInput
              label={`Minimum Monthly Payment (${symbol})`}
              value={minPayment}
              onChange={setMinPayment}
              required
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveDebt}>Save Debt</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
