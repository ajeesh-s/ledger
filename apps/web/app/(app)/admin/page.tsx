"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, BarChart3, FileSpreadsheet, Globe, MailWarning, Receipt, RefreshCw, Repeat, Search, ShieldCheck, TrendingDown, Users, Wallet } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { LucideIcon } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader, SegmentedControl, Skeleton, StatCard } from "@/components/ui/kit";

const MODULES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "debt", label: "Debts", icon: TrendingDown },
  { key: "subscriptions", label: "Bills", icon: Repeat },
  { key: "insights", label: "Insights", icon: BarChart3 },
  { key: "multi_currency", label: "Currency", icon: Globe },
  { key: "reports", label: "Reports", icon: FileSpreadsheet },
];

type UserFilter = "all" | "user" | "admin" | "unverified";

const isAdminRole = (role: string) => role === "admin" || role === "super_admin";

function roleLabel(role: string) {
  if (role === "super_admin") return "Super admin";
  if (role === "admin") return "Admin";
  return "User";
}

export default function AdminBackofficePage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [statsRes, usersRes] = await Promise.all([
        fetchApi<any>("/v1/admin/stats"),
        fetchApi<any>("/v1/admin/users"),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data ?? []);
    } catch (err: any) {
      setLoadError(true);
      toast.error("Couldn't load backoffice data", err.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Only admins may load backoffice data; anyone else is sent back to their dashboard.
  useEffect(() => {
    let cancelled = false;
    fetchApi<{ data: { role?: string } }>("/v1/users/me")
      .then((res) => {
        if (cancelled) return;
        const ok = isAdminRole(String(res.data?.role ?? ""));
        setAllowed(ok);
        if (ok) void loadAdminData();
        else router.replace("/dashboard");
      })
      .catch(() => {
        if (!cancelled) setAllowed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAdminData, router]);

  const handleToggleModule = async (userId: string, moduleKey: string, currentVal: boolean) => {
    const key = `${userId}:${moduleKey}`;
    setBusy(key);
    try {
      await fetchApi("/v1/admin/users/modules", {
        method: "POST",
        body: JSON.stringify({ userId, moduleKey, isEnabled: !currentVal }),
      });
      const label = MODULES.find((m) => m.key === moduleKey)?.label ?? moduleKey;
      toast.success(`${label} ${!currentVal ? "turned on" : "turned off"}`);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, featureFlags: { ...u.featureFlags, [moduleKey]: !currentVal } } : u))
      );
    } catch (err: any) {
      toast.error("Couldn't update module", err.message);
    } finally {
      setBusy(null);
    }
  };

  // Verify a user's email without the link (e.g. it never arrived). Confirmed first.
  const [verifyTarget, setVerifyTarget] = useState<any | null>(null);
  const handleVerify = async () => {
    if (!verifyTarget) return;
    const userId = verifyTarget.id;
    setBusy(`${userId}:verify`);
    try {
      await fetchApi("/v1/admin/users/verify", { method: "PATCH", body: JSON.stringify({ userId }) });
      toast.success("Email verified", `${verifyTarget.email} can sign in now.`);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, emailVerified: true } : u)));
      setVerifyTarget(null);
    } catch (err: any) {
      toast.error("Couldn't verify this user", err.message);
    } finally {
      setBusy(null);
    }
  };

  const handleToggleRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === "admin" ? "user" : "admin";
    setBusy(`${userId}:role`);
    try {
      await fetchApi("/v1/admin/users/role", {
        method: "PATCH",
        body: JSON.stringify({ userId, role: newRole }),
      });
      toast.success("Role updated", `Now ${roleLabel(newRole).toLowerCase()}`);
      await loadAdminData();
    } catch (err: any) {
      toast.error("Couldn't update role", err.message);
    } finally {
      setBusy(null);
    }
  };

  const adminCount = users.filter((u) => isAdminRole(u.role)).length;
  const unverifiedCount = users.filter((u) => !u.emailVerified).length;

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "user" && isAdminRole(u.role)) return false;
      if (filter === "admin" && !isAdminRole(u.role)) return false;
      if (filter === "unverified" && u.emailVerified) return false;
      if (!q) return true;
      return String(u.name ?? "").toLowerCase().includes(q) || String(u.email ?? "").toLowerCase().includes(q);
    });
  }, [users, search, filter]);

  const firstLoad = loading && users.length === 0;

  if (allowed === false) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Admins only"
        description="The backoffice is only available to administrators."
      />
    );
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Backoffice"
        description="Manage users, roles, email verification and feature access."
        actions={
          <Button variant="outline" onClick={() => void loadAdminData()} disabled={loading}>
            <RefreshCw className={cn(loading && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Users"
          icon={Users}
          loading={firstLoad}
          value={loadError && !stats ? "—" : (stats?.totalUsers ?? users.length)}
          hint={`${adminCount} admin${adminCount === 1 ? "" : "s"}${unverifiedCount ? ` · ${unverifiedCount} unverified` : ""}`}
        />
        <StatCard
          label="Recurring bills"
          icon={Repeat}
          loading={firstLoad}
          value={stats ? Number(stats.activeSubscriptionsCount ?? 0).toLocaleString() : "—"}
          hint="Active, all users"
        />
        <StatCard
          label="Transactions"
          icon={Receipt}
          loading={firstLoad}
          value={stats ? Number(stats.totalTransactionsLogged ?? 0).toLocaleString() : "—"}
          hint="All users"
        />
        <StatCard
          label="Accounts"
          icon={Wallet}
          loading={firstLoad}
          value={stats ? Number(stats.totalAccountsManaged ?? 0).toLocaleString() : "—"}
          hint="All users"
        />
      </div>

      <Card className="p-0 sm:p-0">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-fg">Users</h2>
            <p className="mt-0.5 text-[13px] text-fg-2">Change roles, module access and email verification. Changes apply immediately.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SegmentedControl
              value={filter}
              onChange={setFilter}
              layoutId="admin-filter"
              size="sm"
              options={[
                { value: "all", label: `All · ${users.length}` },
                { value: "user", label: "Users" },
                { value: "admin", label: "Admins" },
                { value: "unverified", label: `Unverified · ${unverifiedCount}` },
              ]}
            />
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" />
              <Input
                placeholder="Search name or email"
                aria-label="Search users"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        {firstLoad ? (
          <div className="space-y-3 p-4 sm:p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        ) : loadError && users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Couldn't load users"
            description="Something went wrong fetching backoffice data."
            action={<Button variant="outline" onClick={() => void loadAdminData()}>Try again</Button>}
          />
        ) : filteredUsers.length === 0 ? (
          <EmptyState icon={Users} title="No users found" description="Try a different search or filter." />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Modules</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <UserIdentity user={u} />
                      </TableCell>
                      <TableCell>
                        <VerifiedStatus user={u} busy={busy} onVerify={() => setVerifyTarget(u)} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <RoleBadge role={u.role} />
                          <span className="num text-xs text-fg-3">{u.baseCurrency}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <ModuleChips user={u} busy={busy} onToggle={handleToggleModule} />
                      </TableCell>
                      <TableCell className="text-right">
                        <RoleButton user={u} busy={busy} onToggle={handleToggleRole} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile list */}
            <ul className="divide-y divide-line md:hidden">
              {filteredUsers.map((u) => (
                <li key={u.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <UserIdentity user={u} />
                    <RoleBadge role={u.role} />
                  </div>
                  <VerifiedStatus user={u} busy={busy} onVerify={() => setVerifyTarget(u)} />
                  <ModuleChips user={u} busy={busy} onToggle={handleToggleModule} />
                  <div className="flex justify-end">
                    <RoleButton user={u} busy={busy} onToggle={handleToggleRole} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Dialog open={!!verifyTarget} onOpenChange={(o) => !o && !busy && setVerifyTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Verify this email?</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-fg">{verifyTarget?.email}</span> will be marked as verified without clicking the
              confirmation link, and can sign in straight away. Only do this if you&apos;re sure the address belongs to them.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVerifyTarget(null)} disabled={!!busy}>
              Cancel
            </Button>
            <Button onClick={() => void handleVerify()} disabled={!!busy}>
              <BadgeCheck /> {busy ? "Verifying…" : "Verify email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VerifiedStatus({ user, busy, onVerify }: { user: any; busy: string | null; onVerify: () => void }) {
  if (user.emailVerified) {
    return (
      <Badge variant="positive">
        <BadgeCheck /> Verified
      </Badge>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="warning">
        <MailWarning /> Unverified
      </Badge>
      <Button size="sm" variant="outline" onClick={onVerify} disabled={busy === `${user.id}:verify`}>
        Verify
      </Button>
    </div>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────── */

function UserIdentity({ user }: { user: any }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-subtle text-sm font-medium text-primary-subtle-fg">
        {String(user.name ?? "?")[0]?.toUpperCase() ?? "U"}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-fg">{user.name}</p>
        <p className="truncate text-xs text-fg-3">{user.email}</p>
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  if (role === "super_admin")
    return (
      <Badge variant="default">
        <ShieldCheck /> Super admin
      </Badge>
    );
  if (role === "admin") return <Badge variant="info">Admin</Badge>;
  return <Badge variant="secondary">User</Badge>;
}

function ModuleChips({
  user,
  busy,
  onToggle,
}: {
  user: any;
  busy: string | null;
  onToggle: (userId: string, key: string, current: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {MODULES.map((mod) => {
        const enabled = user.featureFlags?.[mod.key] ?? true;
        const Icon = mod.icon;
        return (
          <button
            key={mod.key}
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={`${mod.label} module for ${user.name}`}
            disabled={busy === `${user.id}:${mod.key}`}
            onClick={() => onToggle(user.id, mod.key, enabled)}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors disabled:opacity-50",
              enabled
                ? "border-positive/25 bg-positive-subtle text-positive"
                : "border-line bg-surface text-fg-3 line-through decoration-fg-3/50 hover:text-fg-2"
            )}
          >
            <Icon className="size-3.5" />
            {mod.label}
          </button>
        );
      })}
    </div>
  );
}

function RoleButton({
  user,
  busy,
  onToggle,
}: {
  user: any;
  busy: string | null;
  onToggle: (userId: string, role: string) => void;
}) {
  // Super admins can't be changed from here (the toggle would silently demote them to admin).
  if (user.role === "super_admin") {
    return <span className="text-xs text-fg-3">Protected</span>;
  }
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy === `${user.id}:role`}
      onClick={() => onToggle(user.id, user.role)}
    >
      {user.role === "admin" ? "Make user" : "Make admin"}
    </Button>
  );
}
