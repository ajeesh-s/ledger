"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { format, fromMinorUnits, toMinorUnits } from "@ledger/core";
import { toast } from "@/lib/toast";
import { AmountInput } from "@/components/AmountInput";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Plus, Repeat, Trash2, Pencil, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { useCurrency } from "@/lib/currency-context";
import { ProLockBanner } from "@/components/ProLockBanner";

export default function SubscriptionsPage() {
  const { currency: userCurrency, symbol, formatMoney } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [userPlan, setUserPlan] = useState<"free" | "pro">("pro");
  const [subscriptions, setSubscriptions] = useState<any[]>([]);

  const [modalOpened, setModalOpened] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);

  const [formName, setFormName] = useState("");
  const [formAmount, setFormAmount] = useState<number | string>(0);
  const [formFrequency, setFormFrequency] = useState("monthly");
  const [formBillingDay, setFormBillingDay] = useState(1);

  const loadSubscriptions = async () => {
    setLoading(true);
    try {
      const meRes = await fetchApi<{ data: any }>("/v1/users/me").catch(() => null);
      if (meRes?.data?.planTier) {
        setUserPlan(meRes.data.planTier === "pro" ? "pro" : "free");
      }

      const res = await fetchApi<{ data: any[] }>("/v1/subscriptions");
      setSubscriptions(res.data ?? []);
    } catch (err) {
      console.error("Failed to load subscriptions:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscriptions();
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormAmount(0);
    setFormFrequency("monthly");
    setFormBillingDay(1);
    setModalOpened(true);
  };

  const openEditModal = (sub: any) => {
    setEditingItem(sub);
    setFormName(sub.name);
    setFormAmount(Number(sub.amountMinor) / 100);
    setFormFrequency(sub.frequency);
    setFormBillingDay(sub.billingDay);
    setModalOpened(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    try {
      const amountMinor = Math.round(Number(formAmount) * 100).toString();

      if (editingItem) {
        await fetchApi(`/v1/subscriptions/${editingItem.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: formName,
            amountMinor: amountMinor.toString(),
            frequency: formFrequency,
            billingDay: Number(formBillingDay),
          }),
        });
        toast.show({ title: "Updated", message: `Updated ${formName}`, color: "teal" });
      } else {
        await fetchApi("/v1/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            name: formName,
            amountMinor: amountMinor.toString(),
            frequency: formFrequency,
            billingDay: Number(formBillingDay),
            autoLog: true,
          }),
        });
        toast.show({ title: "Created", message: `Added ${formName}`, color: "teal" });
      }

      setModalOpened(false);
      loadSubscriptions();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleToggleStatus = async (sub: any) => {
    const nextStatus = sub.status === "active" ? "paused" : "active";
    try {
      await fetchApi(`/v1/subscriptions/${sub.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.show({ title: "Status Updated", message: `${sub.name} is now ${nextStatus}`, color: "teal" });
      loadSubscriptions();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this subscription commitment?")) return;

    try {
      await fetchApi(`/v1/subscriptions/${id}`, { method: "DELETE" });
      toast.show({ title: "Deleted", message: "Subscription removed", color: "gray" });
      loadSubscriptions();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleMarkPaid = async (sub: any) => {
    try {
      const accRes = await fetchApi<{ data: any[] }>("/v1/accounts");
      const accs = accRes.data ?? [];
      const primaryAcc = accs[0];
      if (!primaryAcc) {
        toast.show({ title: "No Account Found", message: "Please create an account first.", color: "red" });
        return;
      }

      await fetchApi("/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: primaryAcc.id,
          amountMinor: (-Math.abs(Number(sub.amountMinor))).toString(),
          currency: primaryAcc.currency || userCurrency || "GBP",
          occurredOn: new Date().toISOString().split("T")[0]!,
          note: `Subscription: ${sub.name}`,
        }),
      });

      toast.show({
        title: "Logged Subscription Payment!",
        message: `Logged ${formatMoney(sub.amountMinor)} for ${sub.name}.`,
        color: "teal",
      });
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const totalMonthlyCommitments = subscriptions
    .filter((s) => s.status === "active")
    .reduce((sum, s) => sum + Number(s.amountMinor) / 100, 0);

  if (!loading && userPlan === "free") {
    return (
      <ProLockBanner
        title="Recurring Subscriptions Tracker"
        description="Track active memberships, auto-billing schedules, and log recurring subscription payments directly into your cashflow ledger."
        features={[
          "Unlimited Subscription & Membership Tracking",
          "Automated Due Date Reminders & Alerts",
          "1-Click 'Mark Paid' Ledger Outflow Logging",
          "Monthly & Annual Commitment Analytics",
        ]}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Recurring Commitments</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Track active memberships, subscriptions, and recurring bills ({formatMoney(totalMonthlyCommitments * 100)}/mo total)
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Subscription</span>
        </Button>
      </div>

      <Card className="overflow-hidden border-slate-200">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Subscription Name</TableHead>
              <TableHead>Billing Cycle</TableHead>
              <TableHead>Due Day</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right w-44">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-slate-400">Loading subscriptions...</TableCell>
              </TableRow>
            ) : subscriptions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <Repeat className="w-8 h-8" />
                    <p className="font-bold text-slate-700">No recurring commitments tracked.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              subscriptions.map((sub) => (
                <TableRow key={sub.id}>
                  <TableCell className="font-extrabold text-slate-900">{sub.name}</TableCell>
                  <TableCell className="capitalize font-semibold text-slate-600">{sub.frequency}</TableCell>
                  <TableCell className="font-bold text-slate-700">Day {sub.billingDay}</TableCell>
                  <TableCell className="text-right font-extrabold text-slate-900">
                    {formatMoney(sub.amountMinor)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={sub.status === "active"}
                        onCheckedChange={() => handleToggleStatus(sub)}
                      />
                      <span className="text-xs font-bold capitalize text-slate-600">{sub.status}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkPaid(sub)}
                        className="h-7 px-2 text-xs font-bold text-teal-700 border-teal-200 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                      >
                        Mark Paid
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-500" onClick={() => openEditModal(sub)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-500" onClick={() => handleDelete(sub.id)}>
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

      <Dialog open={modalOpened} onOpenChange={setModalOpened}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Subscription" : "Add Subscription"}</DialogTitle>
            <DialogDescription>Track auto-recurring payments & bills</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Subscription Name *</label>
              <Input
                placeholder="e.g. Netflix, Spotify, Gym Membership"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
              />
            </div>

            <AmountInput
              label={`Monthly / Item Amount (${symbol}) *`}
              value={formAmount}
              onChange={setFormAmount}
              quickPills
              required
            />

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Billing Frequency</label>
              <Select value={formFrequency} onValueChange={setFormFrequency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Annual / Yearly</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Day of Month Due (1 - 31)</label>
              <Input
                type="number"
                min={1}
                max={31}
                value={formBillingDay}
                onChange={(e) => setFormBillingDay(Number(e.target.value))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpened(false)}>Cancel</Button>
              <Button type="submit">Save Subscription</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
