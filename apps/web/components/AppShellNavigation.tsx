"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { motion, AnimatePresence } from "framer-motion";
import { ToastContainer } from "@/components/ToastContainer";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  LayoutDashboard,
  Receipt,
  PiggyBank,
  Wallet,
  TrendingDown,
  BarChart3,
  Repeat,
  Settings,
  LogOut,
  ShieldAlert,
} from "lucide-react";

import { QuickLogModal } from "@/components/QuickLogModal";
import { SubscriptionModal } from "@/components/SubscriptionModal";
import { ProBadge } from "@/components/ProBadge";
import { Plus, Zap, Crown } from "lucide-react";
import { fetchApi } from "@/lib/api";

export function AppShellNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [dropdownOpen, setDropdownOpen] = React.useState(false);
  const [quickLogOpen, setQuickLogOpen] = React.useState(false);
  const [subscriptionModalOpen, setSubscriptionModalOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [activeEmail, setActiveEmail] = React.useState<string>("demo@ledger.com");

  React.useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("ledger_user_email");
    if (stored) {
      setActiveEmail(stored);
    }
  }, []);

  const [userPlan, setUserPlan] = React.useState<"free" | "pro">("free");

  React.useEffect(() => {
    fetchApi<{ data: any }>("/v1/users/me")
      .then((res) => {
        if (res.data?.planTier) {
          setUserPlan(res.data.planTier === "pro" ? "pro" : "free");
        }
      })
      .catch(() => {});
  }, [activeEmail]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isInput =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        activeElement instanceof HTMLSelectElement ||
        (activeElement as HTMLElement)?.isContentEditable;

      if (!isInput && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        setQuickLogOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isAdmin = activeEmail === "admin@ledger.com" || (session?.user as any)?.role === "admin" || (session?.user as any)?.role === "super_admin";

  React.useEffect(() => {
    if (mounted && isAdmin && pathname !== "/admin") {
      router.push("/admin" as any);
    }
  }, [mounted, isAdmin, pathname, router]);

  const navItems = isAdmin
    ? [
        { label: "Backoffice Control", icon: ShieldAlert, href: "/admin" },
      ]
    : [
        { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
        { label: "Transactions", icon: Receipt, href: "/transactions" },
        { label: "Budget", icon: PiggyBank, href: "/budget" },
        { label: "Accounts", icon: Wallet, href: "/accounts" },
        { label: "Debts", icon: TrendingDown, href: "/debts" },
        { label: "Insights", icon: BarChart3, href: "/insights" },
        { label: "Subs", icon: Repeat, href: "/subscriptions" },
        { label: "Settings", icon: Settings, href: "/settings" },
      ];

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col relative text-[var(--color-text-primary)]">
      <ToastContainer />

      {/* Floating Glassmorphic Top Navbar */}
      <header className="sticky top-0 z-50 glass-nav border-b border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Calm Coins Brand Logo */}
          <Link href="/dashboard" className="flex items-center gap-2.5 group cursor-pointer">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-8 w-auto dark:hidden" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-8 w-auto hidden dark:block" />
          </Link>

          {/* Navigation Items (Pills) */}
          <nav className="hidden md:flex items-center gap-1 p-1 bg-[var(--color-surface-2)] rounded-full border border-[var(--color-border)] shadow-xs">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const IconComp = item.icon;

              return (
                <Link key={item.href} href={item.href as any}>
                  <motion.div
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    className={`relative px-3.5 py-1.5 rounded-full flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
                      isActive ? "text-[var(--color-on-primary)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activePill"
                        className="absolute inset-0 bg-[var(--color-primary)] rounded-full shadow-md shadow-burgundy-800/20 z-0"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      />
                    )}
                    <IconComp className="w-4 h-4 relative z-10" />
                    <span className="relative z-10">{item.label}</span>
                  </motion.div>
                </Link>
              );
            })}
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            {!isAdmin && userPlan === "pro" && (
              <ProBadge
                size="md"
                variant="glowing"
                onClick={() => setSubscriptionModalOpen(true)}
              />
            )}

            {!isAdmin && userPlan === "free" && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setSubscriptionModalOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--color-secondary)] text-[var(--color-on-primary)] text-xs font-black shadow-md hover:shadow-lg transition-all cursor-pointer border border-[var(--color-secondary-text)]/20"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Upgrade to Pro</span>
              </motion.button>
            )}

            {!isAdmin && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setQuickLogOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] text-xs font-extrabold shadow-md transition-all cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>+ Quick Log</span>
                <kbd className="hidden lg:inline-block px-1 py-0.2 text-[9px] bg-white/20 rounded font-mono">N</kbd>
              </motion.button>
            )}

            <ThemeToggle compact />

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xs transition-all cursor-pointer"
              >
                <span className="text-xs font-bold text-[var(--color-text-primary)] hidden sm:inline">
                  {session?.user?.name ?? "Demo User"}
                </span>
                {userPlan === "pro" && <ProBadge size="sm" variant="gold" showSparkles={false} />}
                <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] flex items-center justify-center text-xs font-bold shadow-xs">
                  {session?.user?.name?.[0]?.toUpperCase() ?? "U"}
                </div>
              </button>

            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xl p-2 z-50 text-xs font-semibold animate-in fade-in zoom-in-95">
                  <div className="px-3 py-2 border-b border-[var(--color-border)] flex items-center justify-between">
                    <div>
                      <p className="text-[var(--color-text-muted)] text-[10px] uppercase font-bold">Active User Persona</p>
                      <p className="text-[var(--color-text-primary)] truncate font-bold">
                        {typeof window !== "undefined" && localStorage.getItem("ledger_user_email")
                          ? localStorage.getItem("ledger_user_email")
                          : "demo@ledger.com"}
                      </p>
                    </div>
                    <ProBadge size="sm" variant={userPlan === "pro" ? "glowing" : "outline"} onClick={() => { setDropdownOpen(false); setSubscriptionModalOpen(true); }} />
                  </div>

                  <div className="py-1.5 border-b border-[var(--color-border)] space-y-1">
                    <p className="px-3 text-[10px] uppercase font-bold text-[var(--color-text-muted)]">Switch Persona (Testing)</p>
                    
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.setItem("ledger_user_email", "admin@ledger.com");
                        setDropdownOpen(false);
                        window.location.href = "/admin";
                      }}
                      className="w-full px-3 py-1.5 rounded-xl text-left hover:bg-[var(--color-surface-2)] text-[var(--color-text-primary)] flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>👑</span>
                        <div>
                          <p className="font-bold text-[var(--color-text-primary)]">Admin User (Backoffice)</p>
                          <p className="text-[10px] text-[var(--color-text-secondary)]">admin@ledger.com • Admin Portal</p>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        localStorage.setItem("ledger_user_email", "alex@ledger.com");
                        setDropdownOpen(false);
                        window.location.href = "/dashboard";
                      }}
                      className="w-full px-3 py-1.5 rounded-xl text-left hover:bg-[var(--color-surface-2)] text-[var(--color-text-primary)] flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>👤</span>
                        <div>
                          <p className="font-bold text-[var(--color-text-primary)]">Normal User 1 (Alex)</p>
                          <p className="text-[10px] text-[var(--color-text-secondary)]">alex@ledger.com • EUR</p>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        localStorage.setItem("ledger_user_email", "demo@ledger.com");
                        setDropdownOpen(false);
                        window.location.href = "/dashboard";
                      }}
                      className="w-full px-3 py-1.5 rounded-xl text-left hover:bg-[var(--color-surface-2)] text-[var(--color-text-primary)] flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>👤</span>
                        <div>
                          <p className="font-bold text-[var(--color-text-primary)]">Normal User 2 (Demo/Sarah)</p>
                          <p className="text-[10px] text-[var(--color-text-secondary)]">demo@ledger.com • GBP</p>
                        </div>
                      </div>
                    </button>
                  </div>

                  <Link
                    href="/settings"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] transition-colors"
                  >
                    <Settings className="w-4 h-4 text-[var(--color-text-secondary)]" />
                    <span>Settings & Preferences</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[var(--color-error)] hover:bg-[var(--color-surface-2)] transition-colors text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Floating Action Button (FAB) */}
      {!isAdmin && (
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => setQuickLogOpen(true)}
          className="fixed bottom-6 right-6 z-40 p-4 rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] shadow-xl border border-[var(--color-border)] flex items-center gap-2 font-bold text-xs cursor-pointer group"
        >
          <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
          <span className="hidden sm:inline font-extrabold pr-1">Log Transaction</span>
        </motion.button>
      )}

      {/* Quick Log Modal Instance */}
      <QuickLogModal
        open={quickLogOpen}
        onOpenChange={setQuickLogOpen}
        onSuccess={() => {}}
      />

      {/* Subscription Modal Instance */}
      <SubscriptionModal
        open={subscriptionModalOpen}
        onOpenChange={setSubscriptionModalOpen}
        currentPlan={userPlan}
        onPlanUpdated={(newPlan) => setUserPlan(newPlan)}
      />
    </div>
  );
}
