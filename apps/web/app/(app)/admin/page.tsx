"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import {
  Users,
  Sliders,
  Crown,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Zap,
  TrendingDown,
  Repeat,
  BarChart3,
  Globe,
  FileSpreadsheet,
} from "lucide-react";

export default function AdminBackofficePage() {
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes] = await Promise.all([
        fetchApi<any>("/v1/admin/stats"),
        fetchApi<any>("/v1/admin/users"),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
    } catch (err: any) {
      toast.show({ title: "Admin Access", message: err.message || "Failed to load backoffice data", color: "red" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleToggleModule = async (userId: string, moduleKey: string, currentVal: boolean) => {
    try {
      await fetchApi("/v1/admin/users/modules", {
        method: "POST",
        body: JSON.stringify({ userId, moduleKey, isEnabled: !currentVal }),
      });
      toast.show({ title: "Feature Updated", message: `Toggled '${moduleKey}' module successfully`, color: "teal" });
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === userId) {
            return {
              ...u,
              featureFlags: {
                ...u.featureFlags,
                [moduleKey]: !currentVal,
              },
            };
          }
          return u;
        })
      );
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleToggleRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === "admin" ? "user" : "admin";
    try {
      await fetchApi("/v1/admin/users/role", {
        method: "PATCH",
        body: JSON.stringify({ userId, role: newRole }),
      });
      toast.show({ title: "Role Updated", message: `User role changed to '${newRole}'`, color: "teal" });
      loadAdminData();
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const handleToggleSubscription = async (userId: string, targetPlan: "free" | "pro" | "enterprise") => {
    try {
      await fetchApi("/v1/admin/users/subscription", {
        method: "PATCH",
        body: JSON.stringify({ userId, planTier: targetPlan, status: "active" }),
      });
      toast.show({ title: "Subscription Updated", message: `Updated user plan to ${targetPlan.toUpperCase()}`, color: "teal" });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, subscriptionTier: targetPlan } : u))
      );
    } catch (err: any) {
      toast.show({ title: "Error", message: err.message, color: "red" });
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 text-[var(--color-text-primary)]">
      {/* Backoffice Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--color-text-primary)]">Calm Coins Admin</h1>
            <Badge className="bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] border-[var(--color-border)] flex items-center gap-1 font-bold">
              <Crown className="w-3.5 h-3.5 text-[var(--color-secondary-text)]" />
              <span>Backoffice Command Center</span>
            </Badge>
          </div>
          <p className="text-sm font-medium text-[var(--color-text-secondary)] mt-1">
            Manage system users, enable/disable feature modules, user subscriptions, and system settings
          </p>
        </div>

        <Button onClick={loadAdminData} variant="outline" className="self-start sm:self-auto border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] cursor-pointer">
          <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Data</span>
        </Button>
      </div>

      {/* KPI System Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 bg-[var(--color-surface)] shadow-xs border-[var(--color-border)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Total System Users</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--color-text-primary)] mt-2">{stats?.totalUsers ?? "—"}</p>
          <p className="text-[11px] font-semibold text-[var(--color-text-muted)] mt-1">
            {stats?.adminUsersCount ?? 0} Admins • {stats?.standardUsersCount ?? 0} Standard Users
          </p>
        </Card>

        <Card className="p-5 bg-[var(--color-surface)] shadow-xs border-[var(--color-border)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Managed Subscriptions</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] flex items-center justify-center font-bold">
              <Crown className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--color-text-primary)] mt-2">{stats?.activeSubscriptionsCount ?? "—"}</p>
          <p className="text-[11px] font-semibold text-[var(--color-text-muted)] mt-1">Active user subscription plans</p>
        </Card>

        <Card className="p-5 bg-[var(--color-surface)] shadow-xs border-[var(--color-border)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Logged Transactions</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center font-bold">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--color-text-primary)] mt-2">{stats?.totalTransactionsLogged ?? "—"}</p>
          <p className="text-[11px] font-semibold text-[var(--color-text-muted)] mt-1">System-wide transaction volume</p>
        </Card>

        <Card className="p-5 bg-[var(--color-surface)] shadow-xs border-[var(--color-border)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Account Envelopes</span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-surface-2)] text-[var(--color-text-primary)] flex items-center justify-center font-bold">
              <Sliders className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--color-text-primary)] mt-2">{stats?.totalAccountsManaged ?? "—"}</p>
          <p className="text-[11px] font-semibold text-[var(--color-text-muted)] mt-1">Monitored account envelopes</p>
        </Card>
      </div>

      {/* User Management & Feature Module Toggles Table */}
      <Card className="p-6 bg-[var(--color-surface)] shadow-xs border-[var(--color-border)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div>
            <h2 className="text-lg font-black text-[var(--color-text-primary)]">System Users & Feature Flag Control</h2>
            <p className="text-xs font-medium text-[var(--color-text-secondary)]">
              Enable or disable specific modules per user in real time
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--color-text-muted)]" />
            <Input
              placeholder="Search user name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-bold uppercase tracking-wider bg-[var(--color-surface-2)]">
                <th className="p-3">User & Email</th>
                <th className="p-3">Role & Currency</th>
                <th className="p-3">Subscription Tier</th>
                <th className="p-3">Feature Flags & Module Access</th>
                <th className="p-3 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] font-semibold">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-[var(--color-surface-2)] transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold flex items-center justify-center text-xs">
                        {u.name[0]?.toUpperCase() ?? "U"}
                      </div>
                      <div>
                        <p className="font-bold text-[var(--color-text-primary)]">{u.name}</p>
                        <p className="text-[10px] text-[var(--color-text-secondary)]">{u.email}</p>
                      </div>
                    </div>
                  </td>

                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <Badge
                        className={
                          u.role === "super_admin" || u.role === "admin"
                            ? "bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] border-[var(--color-border)] font-bold"
                            : "bg-[var(--color-surface-2)] text-[var(--color-text-primary)] font-bold"
                        }
                      >
                        {u.role === "super_admin" ? "SUPER ADMIN 👑" : u.role.toUpperCase()}
                      </Badge>
                      <span className="text-[10px] font-bold text-[var(--color-text-secondary)] bg-[var(--color-surface-2)] px-2 py-0.5 rounded">
                        {u.baseCurrency}
                      </span>
                    </div>
                  </td>

                  <td className="p-3">
                    <select
                      value={u.subscriptionTier || "free"}
                      onChange={(e) => handleToggleSubscription(u.id, e.target.value as any)}
                      className={`px-2.5 py-1 rounded-full text-xs font-black border cursor-pointer transition-all ${
                        u.subscriptionTier === "pro"
                          ? "bg-[var(--color-primary-subtle)] text-[var(--color-primary)] border-[var(--color-border)]"
                          : "bg-[var(--color-surface-2)] text-[var(--color-text-primary)] border-[var(--color-border)]"
                      }`}
                    >
                      <option value="free">FREE</option>
                      <option value="pro">PRO ⚡</option>
                    </select>
                  </td>

                  <td className="p-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[
                        { key: "debt", label: "Debt", icon: TrendingDown },
                        { key: "subscriptions", label: "Subs", icon: Repeat },
                        { key: "insights", label: "Insights", icon: BarChart3 },
                        { key: "multi_currency", label: "Currency", icon: Globe },
                        { key: "reports", label: "Reports", icon: FileSpreadsheet },
                      ].map((mod) => {
                        const isEnabled = u.featureFlags?.[mod.key] ?? true;
                        const IconComp = mod.icon;

                        return (
                          <button
                            key={mod.key}
                            type="button"
                            onClick={() => handleToggleModule(u.id, mod.key, isEnabled)}
                            className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer border ${
                              isEnabled
                                ? "bg-[var(--color-primary-subtle)] text-[var(--color-primary)] border-[var(--color-border)]"
                                : "bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border)] opacity-60"
                            }`}
                          >
                            <IconComp className="w-3 h-3" />
                            <span>{mod.label}</span>
                            {isEnabled ? (
                              <CheckCircle2 className="w-2.5 h-2.5 text-[var(--color-success)]" />
                            ) : (
                              <XCircle className="w-2.5 h-2.5 text-[var(--color-error)]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </td>

                  <td className="p-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleRole(u.id, u.role)}
                      className="text-xs font-bold border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] cursor-pointer"
                    >
                      {u.role === "admin" ? "Demote to User" : "Promote to Admin"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
