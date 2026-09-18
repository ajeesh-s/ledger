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
  User,
  Sparkles,
  ShieldAlert,
} from "lucide-react";

export function AppShellNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [dropdownOpen, setDropdownOpen] = React.useState(false);

  const activeEmail =
    typeof window !== "undefined" && localStorage.getItem("ledger_user_email")
      ? localStorage.getItem("ledger_user_email")
      : "demo@ledger.com";

  const isAdmin = activeEmail === "admin@ledger.com" || (session?.user as any)?.role === "admin";

  React.useEffect(() => {
    if (isAdmin && (pathname === "/dashboard" || pathname === "/transactions" || pathname === "/budget")) {
      router.push("/admin" as any);
    }
  }, [isAdmin, pathname, router]);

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
    <div className="min-h-screen bg-slate-50/50 flex flex-col relative">
      <ToastContainer />

      {/* Floating Glassmorphic Top Navbar */}
      <header className="sticky top-0 z-50 glass-nav">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-extrabold text-lg shadow-md shadow-emerald-600/30 group-hover:scale-105 transition-transform">
              L
            </div>
            <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-emerald-950 to-emerald-700 bg-clip-text text-transparent">
              Ledger
            </span>
          </Link>

          {/* Navigation Items (Pills) */}
          <nav className="hidden md:flex items-center gap-1 p-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-full border border-slate-200/60 dark:border-slate-700/60 shadow-xs">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const IconComp = item.icon;

              return (
                <Link key={item.href} href={item.href as any}>
                  <motion.div
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    className={`relative px-3.5 py-1.5 rounded-full flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
                      isActive ? "text-white" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activePill"
                        className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-full shadow-md shadow-emerald-600/25 z-0"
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

          {/* Right Header Actions: Theme Toggle & Profile Dropdown */}
          <div className="flex items-center gap-2">
            <ThemeToggle compact />

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition-all cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 hidden sm:inline">
                  {session?.user?.name ?? "Demo User"}
                </span>
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-white text-xs font-bold shadow-xs">
                  {session?.user?.name?.[0]?.toUpperCase() ?? "U"}
                </div>
              </button>

            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 z-50 text-xs font-semibold animate-in fade-in zoom-in-95">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-slate-400 text-[10px] uppercase font-bold">Active User Persona</p>
                    <p className="text-slate-800 truncate font-bold">
                      {typeof window !== "undefined" && localStorage.getItem("ledger_user_email")
                        ? localStorage.getItem("ledger_user_email")
                        : "demo@ledger.com"}
                    </p>
                  </div>

                  <div className="py-1.5 border-b border-slate-100 space-y-1">
                    <p className="px-3 text-[10px] uppercase font-bold text-slate-400">Switch Persona (Testing)</p>
                    
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.setItem("ledger_user_email", "admin@ledger.com");
                        setDropdownOpen(false);
                        window.location.href = "/admin";
                      }}
                      className="w-full px-3 py-1.5 rounded-xl text-left hover:bg-emerald-50 text-slate-700 flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>👑</span>
                        <div>
                          <p className="font-bold text-slate-900">Admin User (Backoffice)</p>
                          <p className="text-[10px] text-slate-400">admin@ledger.com • Admin Portal</p>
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
                      className="w-full px-3 py-1.5 rounded-xl text-left hover:bg-emerald-50 text-slate-700 flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>👤</span>
                        <div>
                          <p className="font-bold text-slate-900">Normal User 1 (Alex)</p>
                          <p className="text-[10px] text-slate-400">alex@ledger.com • EUR</p>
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
                      className="w-full px-3 py-1.5 rounded-xl text-left hover:bg-emerald-50 text-slate-700 flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>👤</span>
                        <div>
                          <p className="font-bold text-slate-900">Normal User 2 (Demo/Sarah)</p>
                          <p className="text-[10px] text-slate-400">demo@ledger.com • GBP</p>
                        </div>
                      </div>
                    </button>
                  </div>

                  <Link
                    href="/settings"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Settings className="w-4 h-4 text-slate-500" />
                    <span>Settings & Preferences</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors text-left"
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
    </div>
  );
}
