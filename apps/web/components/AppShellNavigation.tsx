"use client";

import React from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  LayoutDashboard,
  ArrowLeftRight,
  PiggyBank,
  Wallet,
  TrendingDown,
  BarChart3,
  Repeat,
  Settings,
  LogOut,
  ShieldCheck,
  Plus,
  Heart,
  Compass,
  Bug,
  MessageSquareWarning,
  MoreHorizontal,
  ChevronsUpDown,
  Sun,
  Moon,
  Gift,
  type LucideIcon,
} from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { fetchApi } from "@/lib/api";
import { useTheme } from "@/lib/theme-context";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuickLogModal } from "@/components/QuickLogModal";
import { SupportNudge } from "@/components/Support";
import { ReportIssueDialog } from "@/components/ReportIssueDialog";
import { DemoBanner } from "@/components/DemoBanner";
import { ProductTour, TOUR_SEEN_KEY } from "@/components/ProductTour";
import { Logo } from "@/components/ui/kit";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ShareAppDialog, ShareNudge } from "@/components/ShareAppDialog";

interface NavItem {
  label: string;
  icon: LucideIcon;
  href: Route;
  /** Only highlight on this exact path (e.g. /admin shouldn't light up on /admin/issues). */
  exact?: boolean;
  /** Small count shown next to the label. */
  badge?: number | undefined;
}

const MAIN_NAV: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Transactions", icon: ArrowLeftRight, href: "/transactions" },
  { label: "Budget", icon: PiggyBank, href: "/budget" },
  { label: "Accounts", icon: Wallet, href: "/accounts" },
];

const PLAN_NAV: NavItem[] = [
  { label: "Debts", icon: TrendingDown, href: "/debts" },
  { label: "Subscriptions", icon: Repeat, href: "/subscriptions" },
  { label: "Insights", icon: BarChart3, href: "/insights" },
];

const SETTINGS_NAV: NavItem = { label: "Settings", icon: Settings, href: "/settings" };
const SUPPORT_NAV: NavItem = { label: "Support", icon: Heart, href: "/support" };
const ADMIN_NAV: NavItem[] = [
  { label: "Backoffice", icon: ShieldCheck, href: "/admin", exact: true },
  { label: "Reported issues", icon: Bug, href: "/admin/issues" },
];
const MY_REPORTS_NAV: NavItem = { label: "My reports", icon: MessageSquareWarning, href: "/reports" };

/** Dispatch to open the "Report a problem" dialog from anywhere. */
export const OPEN_REPORT_EVENT = "ledger:open-report";

/** Fired by the admin issues page after a status change, so the sidebar count updates. */
export const ISSUES_CHANGED_EVENT = "ledger:issues-changed";

/** Fired by Settings after the profile is saved, so the shell shows the new name straight away. */
export const PROFILE_UPDATED_EVENT = "ledger:profile-updated";

/** Per user per browser: the "share with a friend" prompt has been shown. */
const SHARE_NUDGE_KEY = "ledger_share_nudge";
/** Per user per browser: transactions logged with Quick Log (for the 10th-transaction prompt). */
const QUICKLOG_COUNT_KEY = "ledger_quicklog_count";

interface Me {
  id?: string;
  tourCompleted?: boolean;
  name?: string;
  email?: string;
  role?: string;
  /** Throwaway "Try the demo" account (sample data, deleted after 24 hours). */
  isDemo?: boolean;
}

export function AppShellNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const [me, setMe] = React.useState<Me | null>(null);
  const [quickLogOpen, setQuickLogOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [tourOpen, setTourOpen] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [openIssues, setOpenIssues] = React.useState<number | undefined>(undefined);
  const [shareWhere, setShareWhere] = React.useState<string | null>(null);
  const [shareNudge, setShareNudge] = React.useState(false);
  // Set while a demo visitor heads to /signup, so signing the demo out doesn't bounce them to /login.
  const leavingDemoRef = React.useRef(false);
  const openReport = () => {
    setMoreOpen(false);
    setReportOpen(true);
  };

  React.useEffect(() => {
    fetchApi<{ data: Me }>("/v1/users/me")
      .then((res) => {
        setMe(res.data ?? {});
      })
      .catch((err: { status?: number }) => {
        // Signed out (or session expired) → back to sign in.
        if (err?.status === 401) {
          if (leavingDemoRef.current) return;
          router.replace(`/login?next=${encodeURIComponent(pathname)}` as Route);
          return;
        }
        setMe({});
      });
  }, [session?.user?.id]);

  React.useEffect(() => {
    const onProfile = (e: Event) => {
      const name = (e as CustomEvent<{ name?: string }>).detail?.name;
      if (name) setMe((prev) => ({ ...(prev ?? {}), name }));
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfile);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, onProfile);
  }, []);

  const tourOpenRef = React.useRef(false);
  React.useEffect(() => {
    tourOpenRef.current = tourOpen;
  }, [tourOpen]);

  // "N" opens Quick Log anywhere outside of a text field (and not during the tour).
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const typing =
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        el?.isContentEditable;
      if (!typing && !tourOpenRef.current && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        setQuickLogOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Role comes from the server profile (or the auth session), never from client storage.
  const sessionRole = (session?.user as { role?: string } | undefined)?.role;
  const role = me?.role ?? sessionRole;
  const isAdmin = role === "admin" || role === "super_admin";

  React.useEffect(() => {
    if (isAdmin && !pathname.startsWith("/admin")) {
      router.replace("/admin");
    } else if (me && !isAdmin && pathname.startsWith("/admin")) {
      // The backoffice is for admins only; everyone else goes home.
      router.replace("/dashboard");
    }
  }, [isAdmin, me, pathname, router]);

  // Any page can open the report dialog (e.g. the My reports page).
  React.useEffect(() => {
    const open = () => setReportOpen(true);
    window.addEventListener(OPEN_REPORT_EVENT, open);
    return () => window.removeEventListener(OPEN_REPORT_EVENT, open);
  }, []);

  // Admins see how many reported issues still need attention.
  React.useEffect(() => {
    if (!isAdmin) return;
    const load = () =>
      fetchApi<{ data: { openIssuesCount?: number } }>("/v1/admin/stats")
        .then((r) => setOpenIssues(r.data?.openIssuesCount ?? 0))
        .catch(() => {});
    load();
    window.addEventListener(ISSUES_CHANGED_EVENT, load);
    return () => window.removeEventListener(ISSUES_CHANGED_EVENT, load);
  }, [isAdmin, pathname]);

  // Offer the tour automatically the first time each user signs in (on any device).
  // The server remembers it per user; the browser cache only avoids a repeat if saving failed.
  const tourOfferedRef = React.useRef(false);
  React.useEffect(() => {
    if (!me?.id || isAdmin || me.tourCompleted !== false || tourOfferedRef.current) return;
    try {
      if (localStorage.getItem(`${TOUR_SEEN_KEY}:${me.id}`) === "1") return;
    } catch {}
    // Mark as offered only when it actually opens: the profile can load twice right after sign-up,
    // and the re-run must be able to reschedule the timer it cancelled.
    const t = setTimeout(() => {
      tourOfferedRef.current = true;
      setTourOpen(true);
    }, 900);
    return () => clearTimeout(t);
  }, [me, isAdmin]);

  // Gentle one-off "share with a friend" prompt after a milestone. Never for demo visitors or admins.
  const nudgeShare = React.useCallback(() => {
    if (!me?.id || me.isDemo || isAdmin) return;
    try {
      const key = `${SHARE_NUDGE_KEY}:${me.id}`;
      if (localStorage.getItem(key) === "1") return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    setShareNudge(true);
  }, [me, isAdmin]);

  React.useEffect(() => {
    if (!me?.id || me.isDemo || isAdmin) return;
    const onLogged = () => {
      let count = 0;
      try {
        const key = `${QUICKLOG_COUNT_KEY}:${me.id}`;
        count = (Number(localStorage.getItem(key)) || 0) + 1;
        localStorage.setItem(key, String(count));
      } catch {}
      if (count >= 10) nudgeShare();
    };
    window.addEventListener("ledger:transaction-logged", onLogged);
    return () => window.removeEventListener("ledger:transaction-logged", onLogged);
  }, [me, isAdmin, nudgeShare]);

  const closeTour = React.useCallback((completed?: boolean) => {
    setTourOpen(false);
    if (completed) nudgeShare();
    if (!me?.id || me.tourCompleted) return;
    try {
      localStorage.setItem(`${TOUR_SEEN_KEY}:${me.id}`, "1");
    } catch {}
    setMe((prev) => (prev ? { ...prev, tourCompleted: true } : prev));
    fetchApi("/v1/users/me/tour", { method: "POST" }).catch(() => {});
  }, [me, nudgeShare]);

  const openShare = (where: string) => {
    setMoreOpen(false);
    setShareNudge(false);
    setShareWhere(where);
  };

  const startTour = () => {
    setMoreOpen(false);
    setTourOpen(true);
  };

  const displayName = me?.name || session?.user?.name || "Your account";
  // Demo accounts have a generated address that means nothing to the visitor.
  const displayEmail = me?.isDemo ? "Demo account" : me?.email || session?.user?.email || "";
  const initials =
    displayName
      .split(" ")
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch {}
    try {
      localStorage.removeItem("ledger_user_email");
    } catch {}
    router.push("/login");
  };

  const isActive = (href: string, exact = false) => pathname === href || (!exact && pathname.startsWith(`${href}/`));

  const userMenu = (
    <UserMenu
      name={displayName}
      email={displayEmail}
      initials={initials}
      isAdmin={isAdmin}
      onReport={openReport}
      onShare={() => openShare("app_menu")}
      onSignOut={handleSignOut}
    />
  );

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh bg-bg text-fg">

      {/* ── Desktop sidebar ─────────────────────────────────────────── */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href={isAdmin ? "/admin" : "/dashboard"} aria-label="Calm Coins home">
            <Logo />
          </Link>
          <ThemeToggle compact />
        </div>

        {!isAdmin && (
          <div className="px-3 pb-2">
            <button
              type="button"
              data-tour="new-transaction"
              onClick={() => setQuickLogOpen(true)}
              className="group flex h-10 w-full items-center gap-2 rounded-xl bg-primary px-3 text-sm font-medium text-on-primary shadow-card transition-colors hover:bg-primary-hover"
            >
              <Plus className="size-4 transition-transform group-hover:rotate-90" />
              New transaction
              <kbd className="ml-auto rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[11px] text-current/80">
                N
              </kbd>
            </button>
            <button
              type="button"
              data-tour="tour-button"
              onClick={startTour}
              className="group mt-2 flex h-9 w-full items-center gap-2 rounded-xl border border-dashed border-line-strong px-3 text-[13px] font-medium text-fg-2 transition-colors hover:border-accent/50 hover:bg-primary-subtle hover:text-primary-subtle-fg"
            >
              <Compass className="size-4 transition-transform duration-500 group-hover:rotate-[360deg]" />
              Take a tour
              <span className="ml-auto text-[11px] text-fg-3">1 min</span>
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Main">
          {isAdmin ? (
            <NavGroup
              items={ADMIN_NAV.map((i) => (i.href === "/admin/issues" ? { ...i, badge: openIssues } : i))}
              isActive={isActive}
            />
          ) : (
            <>
              <NavGroup items={MAIN_NAV} isActive={isActive} />
              <NavGroup label="Money tools" items={PLAN_NAV} isActive={isActive} />
              <NavGroup items={[SETTINGS_NAV, SUPPORT_NAV]} isActive={isActive} className="mt-4" />
              <button
                type="button"
                onClick={openReport}
                className="group/nav flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <Bug className="size-[18px] transition-transform duration-200 group-hover/nav:-rotate-12" />
                Report a problem
              </button>
            </>
          )}
        </nav>

        {!isAdmin && !isActive("/support") && <SupportNudge className="mx-3 mb-3" />}

        <div className="border-t border-line p-3">{userMenu}</div>
      </aside>

      {/* ── Mobile top bar ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur-xl lg:hidden">
        <Link href={isAdmin ? "/admin" : "/dashboard"} aria-label="Calm Coins home">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          {!isAdmin && (
            <button
              type="button"
              data-tour="tour-button"
              onClick={startTour}
              className="mr-0.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-fg-2 shadow-card transition-colors active:bg-surface-2"
            >
              <Compass className="size-3.5 text-accent" />
              Tour
            </button>
          )}
          <ThemeToggle compact />
          <UserMenu
            compact
            name={displayName}
            email={displayEmail}
            initials={initials}
            isAdmin={isAdmin}
            onReport={openReport}
            onShare={() => openShare("app_menu")}
            onSignOut={handleSignOut}
          />
        </div>
      </header>

      {/* ── Content ─────────────────────────────────────────────────── */}
      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
          {/* Keyed by route so each page's sections replay their staggered entrance. */}
          {me?.isDemo && <DemoBanner className="mb-6" onLeaving={() => (leavingDemoRef.current = true)} />}
          {shareNudge && !me?.isDemo && (
            <ShareNudge className="mb-6" onShare={() => openShare("app_nudge")} onDismiss={() => setShareNudge(false)} />
          )}
          <div key={pathname} className="page-stagger">
            {children}
          </div>
        </main>
      </div>

      {/* ── Mobile tab bar ──────────────────────────────────────────── */}
      {!isAdmin && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
            <TabLink item={MAIN_NAV[0]!} short="Home" active={isActive("/dashboard")} />
            <TabLink item={MAIN_NAV[1]!} short="Activity" active={isActive("/transactions")} />
            <div className="flex justify-center">
              <motion.button
                type="button"
                onClick={() => setQuickLogOpen(true)}
                aria-label="New transaction"
                data-tour="new-transaction"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileTap={{ scale: 0.88, rotate: 90 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="grid size-12 -translate-y-3 place-items-center rounded-2xl bg-primary text-on-primary shadow-raised"
              >
                <Plus className="size-6" />
              </motion.button>
            </div>
            <TabLink item={MAIN_NAV[2]!} short="Budget" active={isActive("/budget")} />
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={cn(
                "flex flex-col items-center gap-1 py-1 text-[11px] font-medium",
                [...PLAN_NAV, MAIN_NAV[3]!, SETTINGS_NAV, SUPPORT_NAV, MY_REPORTS_NAV].some((i) => isActive(i.href)) ? "text-accent" : "text-fg-3"
              )}
            >
              <MoreHorizontal className="size-5" />
              More
            </button>
          </div>
        </nav>
      )}

      {/* ── Mobile "More" sheet ─────────────────────────────────────── */}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>More</DialogTitle>
          <div className="grid grid-cols-3 gap-2">
            {[MAIN_NAV[3]!, ...PLAN_NAV, SETTINGS_NAV, SUPPORT_NAV, MY_REPORTS_NAV].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "relative flex flex-col items-center gap-2 rounded-2xl border p-4 text-[13px] font-medium transition-colors",
                    isActive(item.href)
                      ? "border-accent/40 bg-primary-subtle text-primary-subtle-fg"
                      : "border-line bg-surface-2/50 text-fg hover:bg-surface-2"
                  )}
                >
                  <Icon className={cn("size-5", item.href === "/support" && "heartbeat fill-heart/25 text-heart")} />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={openReport}
              className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface-2/50 p-4 text-[13px] font-medium text-fg transition-colors hover:bg-surface-2"
            >
              <Bug className="size-5" />
              Report a problem
            </button>
            <button
              type="button"
              onClick={() => openShare("app_more")}
              className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface-2/50 p-4 text-[13px] font-medium text-fg transition-colors hover:bg-surface-2"
            >
              <Gift className="size-5 text-heart" />
              Invite a friend
            </button>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-surface-2/60 p-3">
            <span className="text-sm text-fg-2">Appearance</span>
            <ThemeToggle />
          </div>
          <SupportNudge />
        </DialogContent>
      </Dialog>

      {!isAdmin && <ProductTour open={tourOpen} onClose={closeTour} />}
      {!isAdmin && <ReportIssueDialog open={reportOpen} onOpenChange={setReportOpen} />}
      {!isAdmin && (
        <ShareAppDialog open={shareWhere !== null} onOpenChange={(o) => !o && setShareWhere(null)} where={shareWhere ?? "app_menu"} />
      )}

      <QuickLogModal open={quickLogOpen} onOpenChange={setQuickLogOpen} onSuccess={() => {}} />

    </div>
    </MotionConfig>
  );
}

/* ── Pieces ──────────────────────────────────────────────────────────── */

function NavGroup({
  label,
  items,
  isActive,
  className,
}: {
  label?: string;
  items: NavItem[];
  isActive: (href: string, exact?: boolean) => boolean;
  className?: string;
}) {
  return (
    <div className={cn("mb-2", className)}>
      {label && <p className="eyebrow px-3 pb-1.5 pt-4">{label}</p>}
      <ul className="space-y-0.5">
        {items.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group/nav relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  active ? "text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-lg bg-surface-2"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent" />}
                <Icon
                  className={cn(
                    "relative size-[18px] transition-transform duration-200 group-hover/nav:translate-x-0.5",
                    active && "text-accent",
                    item.href === "/support" && "heartbeat fill-heart/25 text-heart"
                  )}
                />
                <span className="relative">{item.label}</span>
                {!!item.badge && (
                  <span className="relative ml-auto rounded-full bg-negative px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TabLink({ item, short, active }: { item: NavItem; short: string; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition-colors",
        active ? "text-accent" : "text-fg-3"
      )}
    >
      {active && (
        <motion.span
          layoutId="tab-active"
          className="absolute -top-2 h-[3px] w-6 rounded-full bg-accent"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      <motion.span animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }} transition={{ type: "spring", stiffness: 500, damping: 30 }}>
        <Icon className="size-5" />
      </motion.span>
      {short}
    </Link>
  );
}

function UserMenu({
  name,
  email,
  initials,
  isAdmin,
  compact = false,
  onReport,
  onShare,
  onSignOut,
}: {
  name: string;
  email: string;
  initials: string;
  isAdmin: boolean;
  compact?: boolean;
  onReport: () => void;
  onShare: () => void;
  onSignOut: () => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const avatar = (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-subtle text-xs font-semibold text-primary-subtle-fg">
      {initials}
    </span>
  );
  const itemCls =
    "flex h-9 cursor-default select-none items-center gap-2.5 rounded-lg px-2.5 text-sm text-fg outline-none data-[highlighted]:bg-surface-2 [&_svg]:size-4 [&_svg]:text-fg-3";

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {compact ? (
          <button type="button" aria-label="Account menu" className="rounded-full p-0.5">
            {avatar}
          </button>
        ) : (
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2"
          >
            {avatar}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium text-fg">
                <span className="truncate">{name}</span>
              </span>
              <span className="block truncate text-xs text-fg-3">{email}</span>
            </span>
            <ChevronsUpDown className="size-4 text-fg-3" />
          </button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={compact ? "end" : "start"}
          side={compact ? "bottom" : "top"}
          sideOffset={8}
          className="z-[60] w-60 rounded-xl border border-line bg-surface p-1 text-fg shadow-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-fg-3">{email}</p>
            {isAdmin && <p className="mt-1.5 text-xs text-fg-2">Administrator</p>}
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          {!isAdmin && (
            <DropdownMenu.Item asChild className={itemCls}>
              <Link href="/settings">
                <Settings /> Settings
              </Link>
            </DropdownMenu.Item>
          )}
          {!isAdmin && (
            <DropdownMenu.Item asChild className={itemCls}>
              <Link href="/support">
                <Heart className="heartbeat fill-heart/25 text-heart!" /> Support Calm Coins
              </Link>
            </DropdownMenu.Item>
          )}
          {!isAdmin && (
            <DropdownMenu.Item className={itemCls} onSelect={onShare}>
              <Gift /> Invite a friend
            </DropdownMenu.Item>
          )}
          {!isAdmin && (
            <DropdownMenu.Item className={itemCls} onSelect={onReport}>
              <Bug /> Report a problem
            </DropdownMenu.Item>
          )}
          {!isAdmin && (
            <DropdownMenu.Item asChild className={itemCls}>
              <Link href="/reports">
                <MessageSquareWarning /> My reports
              </Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item
            className={itemCls}
            onSelect={(e) => {
              e.preventDefault();
              setTheme(resolvedTheme === "dark" ? "light" : "dark");
            }}
          >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
            {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item className={cn(itemCls, "text-negative [&_svg]:text-negative")} onSelect={onSignOut}>
            <LogOut /> Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
