"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  Flame,
  ArrowRight,
  CheckCircle2,
  Lock,
  Repeat,
  Sparkles,
  Zap,
  ShieldCheck,
  TrendingUp,
  CreditCard,
  PieChart,
  Layers,
  ChevronRight,
  UserCheck,
  Check,
} from "lucide-react";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"overview" | "budget" | "debt" | "subs">("overview");

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text-primary)] selection:bg-[var(--color-primary-subtle)] selection:text-[var(--color-primary)] relative font-sans">
      {/* Dynamic Background Mesh Gradients */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 opacity-40">
        <div className="absolute -top-40 -left-40 w-[32rem] h-[32rem] bg-[var(--color-primary-subtle)] rounded-full blur-[120px]" />
        <div className="absolute top-1/3 -right-40 w-[36rem] h-[36rem] bg-[var(--color-secondary-subtle)] rounded-full blur-[140px]" />
        <div className="absolute -bottom-40 left-1/4 w-[30rem] h-[30rem] bg-[var(--color-primary-subtle)] rounded-full blur-[120px]" />
      </div>

      {/* Header Navigation */}
      <header className="relative z-50 border-b border-[var(--color-border)] glass-nav sticky top-0 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-9 w-auto dark:hidden transition-transform group-hover:scale-105" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-9 w-auto hidden dark:block transition-transform group-hover:scale-105" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-bold text-[var(--color-text-secondary)]">
            <a href="#features" className="hover:text-[var(--color-primary)] transition-colors">Features</a>
            <a href="#demo" className="hover:text-[var(--color-primary)] transition-colors">Live Preview</a>
            <a href="#why-calm" className="hover:text-[var(--color-primary)] transition-colors">Why Calm Coins</a>
            <a href="#pricing" className="hover:text-[var(--color-primary)] transition-colors">Pricing</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" className="text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] font-extrabold cursor-pointer">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black shadow-lg px-5 cursor-pointer">
                Get Started Free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 pt-20 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="space-y-6 max-w-4xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)] text-xs font-black shadow-xs">
            <Sparkles className="w-4 h-4 text-[var(--color-primary)] animate-pulse" />
            <span>Zero Third-Party Bank Scrapers • Payday-Anchored Control</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-[var(--color-text-primary)] leading-[1.08]">
            Intentional Cashflow. <br />
            <span className="bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-secondary)] to-[var(--color-primary-hover)] bg-clip-text text-transparent">
              Anchored to Your Payday.
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-[var(--color-text-secondary)] font-medium max-w-2xl mx-auto leading-relaxed">
            The calm personal finance workspace built for zero-based envelope budgeting, real-time safe-to-spend tracking, and multi-currency integer precision.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black text-base h-14 px-9 shadow-xl cursor-pointer transition-all hover:scale-105">
                <span>Start Budgeting Free</span>
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] font-extrabold text-base h-14 px-8 hover:bg-[var(--color-surface-2)] cursor-pointer">
                <span>Sign In to Workspace</span>
              </Button>
            </Link>
          </div>

          {/* Social Proof Pills */}
          <div className="pt-8 flex flex-wrap justify-center items-center gap-6 text-xs text-[var(--color-text-secondary)] font-bold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>No Credit Card Required</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>150+ Multi-Currency Precision</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>100% Privacy & Data Security</span>
            </div>
          </div>
        </motion.div>

        {/* Interactive Workspace Showcase */}
        <section id="demo" className="mt-16 relative max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="p-3 bg-[var(--color-surface-2)] rounded-3xl border border-[var(--color-border)] shadow-2xl"
          >
            <div className="p-6 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] text-left space-y-6">
              
              {/* Interactive Showcase Tabs */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[var(--color-primary)]" />
                  <span className="text-lg font-black text-[var(--color-text-primary)]">Live Calm Coins Workspace</span>
                </div>

                <div className="flex items-center gap-1.5 p-1 bg-[var(--color-surface-2)] rounded-xl border border-[var(--color-border)] text-xs font-bold overflow-x-auto max-w-full">
                  <button
                    onClick={() => setActiveTab("overview")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === "overview"
                        ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm font-black"
                        : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    📊 Executive Overview
                  </button>
                  <button
                    onClick={() => setActiveTab("budget")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === "budget"
                        ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm font-black"
                        : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    🗓️ Payday Budget
                  </button>
                  <button
                    onClick={() => setActiveTab("debt")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === "debt"
                        ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm font-black"
                        : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    🏔️ Debt Snowball
                  </button>
                  <button
                    onClick={() => setActiveTab("subs")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === "subs"
                        ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm font-black"
                        : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    ⚡ Subscriptions
                  </button>
                </div>
              </div>

              {/* Tab 1: Executive Overview */}
              {activeTab === "overview" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="p-5 bg-[var(--color-surface-2)] border-[var(--color-border)]">
                      <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">Safe-To-Spend Power</span>
                      <span className="text-3xl font-black text-[var(--color-text-primary)] mt-1 block">€1,450.00</span>
                      <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block font-medium">After debt reserves & envelope allocations</span>
                    </Card>
                    <Card className="p-5 bg-[var(--color-surface-2)] border-[var(--color-border)]">
                      <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">Payday Baseline Income</span>
                      <span className="text-3xl font-black text-[var(--color-success)] mt-1 block">+€3,500.00</span>
                      <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block font-medium">Guaranteed monthly payday anchor</span>
                    </Card>
                    <Card className="p-5 bg-[var(--color-surface-2)] border-[var(--color-border)]">
                      <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">Debt Payoff Reserve</span>
                      <span className="text-3xl font-black text-[var(--color-error)] mt-1 block">−€850.00</span>
                      <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block font-medium">Snowball acceleration target</span>
                    </Card>
                  </div>
                  <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <TrendingUp className="w-5 h-5 text-[var(--color-primary)]" />
                      <span className="text-xs font-bold text-[var(--color-text-primary)]">AI Financial Insight: Cashflow velocity is 18% higher than last payday cycle.</span>
                    </div>
                    <Link href="/dashboard" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1">
                      Open Dashboard <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              )}

              {/* Tab 2: Payday Budget */}
              {activeTab === "budget" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  <div className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Payday Envelope Allocations</div>
                  <div className="space-y-3">
                    {[
                      { name: "Rent & Housing", spent: "€1,200.00", total: "€1,200.00", pct: 100, color: "bg-[var(--color-primary)]" },
                      { name: "Groceries & Food", spent: "€320.00", total: "€500.00", pct: 64, color: "bg-[var(--color-success)]" },
                      { name: "Discretionary & Leisure", spent: "€180.00", total: "€350.00", pct: 51, color: "bg-[var(--color-secondary)]" },
                    ].map((env) => (
                      <div key={env.name} className="p-3 bg-[var(--color-surface-2)] rounded-xl border border-[var(--color-border)] space-y-1.5">
                        <div className="flex justify-between text-xs font-extrabold">
                          <span className="text-[var(--color-text-primary)]">{env.name}</span>
                          <span className="text-[var(--color-text-secondary)]">{env.spent} / {env.total}</span>
                        </div>
                        <div className="w-full h-2 bg-[var(--color-surface)] rounded-full overflow-hidden">
                          <div className={`h-full ${env.color} rounded-full`} style={{ width: `${env.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="text-right">
                    <Link href="/budget" className="text-xs font-black text-[var(--color-primary)] hover:underline inline-flex items-center gap-1">
                      Manage All Envelopes <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              )}

              {/* Tab 3: Debt Snowball */}
              {activeTab === "debt" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] flex flex-col sm:flex-row justify-between gap-3">
                    <div>
                      <span className="text-xs font-black text-[var(--color-primary)] uppercase tracking-wider block">Payoff Strategy Selected</span>
                      <span className="text-lg font-black text-[var(--color-text-primary)]">Snowball Method (Psychological Wins)</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-[var(--color-text-secondary)] block">Estimated Debt Free Date</span>
                      <span className="text-lg font-black text-[var(--color-success)]">March 2027</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="p-3 bg-[var(--color-surface-2)] rounded-xl border border-[var(--color-border)] flex justify-between items-center text-xs font-bold">
                      <div className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-[var(--color-error)]" />
                        <span>Credit Card Snowball Target</span>
                      </div>
                      <span className="text-[var(--color-error)]">€1,200 Balance • €150/mo Target</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <Link href="/debts" className="text-xs font-black text-[var(--color-primary)] hover:underline inline-flex items-center gap-1">
                      Open Snowball Calculator <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              )}

              {/* Tab 4: Subscriptions */}
              {activeTab === "subs" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                  <div className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Active Monthly Subscriptions</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-[var(--color-surface-2)] rounded-xl border border-[var(--color-border)] flex justify-between items-center text-xs font-bold">
                      <span>Netflix Premium</span>
                      <span className="text-[var(--color-primary)]">€17.99/mo</span>
                    </div>
                    <div className="p-3 bg-[var(--color-surface-2)] rounded-xl border border-[var(--color-border)] flex justify-between items-center text-xs font-bold">
                      <span>Spotify Family</span>
                      <span className="text-[var(--color-primary)]">€14.99/mo</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <Link href="/subscriptions" className="text-xs font-black text-[var(--color-primary)] hover:underline inline-flex items-center gap-1">
                      View Subscription Manager <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              )}

            </div>
          </motion.div>
        </section>
      </section>

      {/* Feature Grid Section */}
      <section id="features" className="relative z-10 py-24 bg-[var(--color-surface-2)] border-t border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-black uppercase tracking-widest text-[var(--color-primary)]">Designed for Real Life</h2>
            <h3 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--color-text-primary)]">
              Core Pillars of Calm Coins
            </h3>
            <p className="text-[var(--color-text-secondary)] text-base font-medium">
              Everything you need to master your cashflow with total confidence and zero third-party friction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Calendar className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Payday-Anchored Budgeting</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Align envelope allocations directly with your paycheck schedule rather than arbitrary calendar months.
              </p>
              <Link href="/budget" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1 pt-2">
                Learn about Payday Cycles <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] flex items-center justify-center border border-[var(--color-border)]">
                <Flame className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Snowball & Avalanche Payoff</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Compare psychological win strategies vs. interest minimization algorithms side-by-side.
              </p>
              <Link href="/debts" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1 pt-2">
                Open Debt Calculator <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Repeat className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Commitments & Subscriptions</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Track auto-renewing memberships and monthly fixed obligations before discretionary spending.
              </p>
              <Link href="/subscriptions" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1 pt-2">
                Explore Subscriptions <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Zap className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Inline Quick Log & Shortcuts</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Use `N` keyboard shortcuts or inline fast entry to log income and expenses in seconds.
              </p>
              <Link href="/transactions" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1 pt-2">
                See Transactions Log <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] flex items-center justify-center border border-[var(--color-border)]">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Zero Bank Scraping Privacy</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                No third-party bank aggregators, credential leaks, or broken sync connections. You control your data.
              </p>
              <Link href="/login" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1 pt-2">
                Privacy Protection <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Automated Financial Insights</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Intelligent alerts and cashflow velocity analysis to spot overspending before it occurs.
              </p>
              <Link href="/insights" className="text-xs font-black text-[var(--color-primary)] hover:underline flex items-center gap-1 pt-2">
                View Insights Engine <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* Why Calm Coins Comparison */}
      <section id="why-calm" className="relative z-10 py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-black uppercase tracking-widest text-[var(--color-primary)]">The Calm Advantage</h2>
          <h3 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--color-text-primary)]">
            Why Choose Calm Coins?
          </h3>
          <p className="text-[var(--color-text-secondary)] text-base font-medium">
            See how Calm Coins compares to traditional spreadsheets and clunky bank-syncing apps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <Card className="p-8 bg-[var(--color-surface-2)] border-[var(--color-border)] space-y-4 opacity-75">
            <span className="text-xs font-black text-[var(--color-text-muted)] uppercase tracking-wider">Traditional Method</span>
            <h4 className="text-xl font-bold text-[var(--color-text-primary)]">Manual Spreadsheets</h4>
            <ul className="space-y-3 text-xs text-[var(--color-text-secondary)] font-medium">
              <li className="flex items-start gap-2">❌ Broken Excel formulas & manual entry errors</li>
              <li className="flex items-start gap-2">❌ No payday cycle anchoring</li>
              <li className="flex items-start gap-2">❌ Mobile access is clunky and frustrating</li>
            </ul>
          </Card>

          <Card className="p-8 bg-[var(--color-surface-2)] border-[var(--color-border)] space-y-4 opacity-75">
            <span className="text-xs font-black text-[var(--color-text-muted)] uppercase tracking-wider">Clunky Apps</span>
            <h4 className="text-xl font-bold text-[var(--color-text-primary)]">Bank Scraping Apps</h4>
            <ul className="space-y-3 text-xs text-[var(--color-text-secondary)] font-medium">
              <li className="flex items-start gap-2">❌ Frequent bank login disconnections</li>
              <li className="flex items-start gap-2">❌ High monthly subscription costs ($15+/mo)</li>
              <li className="flex items-start gap-2">❌ Privacy risks & credentials stored with 3rd parties</li>
            </ul>
          </Card>

          <Card className="p-8 bg-[var(--color-surface)] border-2 border-[var(--color-primary)] shadow-2xl space-y-4 relative">
            <Badge className="absolute -top-3.5 right-6 bg-[var(--color-primary)] text-[var(--color-on-primary)] font-black text-[10px]">
              RECOMMENDED
            </Badge>
            <span className="text-xs font-black text-[var(--color-primary)] uppercase tracking-wider">Modern Workspace</span>
            <h4 className="text-xl font-black text-[var(--color-text-primary)]">Calm Coins</h4>
            <ul className="space-y-3 text-xs text-[var(--color-text-primary)] font-bold">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                <span>Payday-anchored zero-based envelope budget</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                <span>100% Privacy — Zero bank login scraping</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                <span>Integer-based multi-currency math engine</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                <span>Side-by-side Debt Snowball vs Avalanche</span>
              </li>
            </ul>
          </Card>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="relative z-10 py-24 bg-[var(--color-surface-2)] border-t border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-black uppercase tracking-widest text-[var(--color-primary)]">Simple Plans</h2>
            <h3 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--color-text-primary)]">
              Transparent Pricing for Everyone
            </h3>
            <p className="text-[var(--color-text-secondary)] text-base font-medium">
              Start budgeting completely free. Upgrade anytime to unlock advanced intelligence modules.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Free Tier Card */}
            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <Badge className="bg-[var(--color-surface-2)] text-[var(--color-text-secondary)] border-[var(--color-border)]">FREE PLAN</Badge>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-black text-[var(--color-text-primary)]">€0</span>
                  <span className="text-xs text-[var(--color-text-secondary)] font-semibold">/ forever</span>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] font-medium">
                  Essential tools to take control of your payday cashflow and pay off debt.
                </p>
                <ul className="space-y-2.5 text-xs font-bold text-[var(--color-text-primary)] pt-2">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-success)]" />
                    <span>Payday-Anchored Budgeting & Envelopes</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-success)]" />
                    <span>Debt Snowball Payoff Calculator</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-success)]" />
                    <span>Recurring Subscriptions Tracker</span>
                  </li>
                </ul>
              </div>
              <Link href="/signup">
                <Button className="w-full bg-[var(--color-surface-2)] hover:bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)] font-extrabold h-12 cursor-pointer">
                  Get Started Free
                </Button>
              </Link>
            </Card>

            {/* Pro Tier Card */}
            <Card className="p-8 bg-[var(--color-surface)] border-2 border-[var(--color-primary)] shadow-2xl flex flex-col justify-between space-y-6 relative overflow-hidden">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge className="bg-[var(--color-primary-subtle)] text-[var(--color-primary)] border-[var(--color-border)] font-black">PRO PLAN ⚡</Badge>
                  <span className="text-[10px] font-black uppercase text-[var(--color-primary)] tracking-wider">POPULAR</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-black text-[var(--color-text-primary)]">€4.99</span>
                  <span className="text-xs text-[var(--color-text-secondary)] font-semibold">/ month</span>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] font-medium">
                  Complete feature suite with AI Insights, Multi-Currency FX, and Sinking Funds.
                </p>
                <ul className="space-y-2.5 text-xs font-bold text-[var(--color-text-primary)] pt-2">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-primary)]" />
                    <span>All Free Plan Features</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-primary)]" />
                    <span>Automated AI Financial Insights Engine</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-primary)]" />
                    <span>150+ Multi-Currency FX Conversion</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-primary)]" />
                    <span>Sinking Funds & Savings Goals</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--color-primary)]" />
                    <span>Attachment Vault & Receipt Storage</span>
                  </li>
                </ul>
              </div>
              <Link href="/signup">
                <Button className="w-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black h-12 shadow-lg cursor-pointer">
                  Upgrade to Pro ⚡
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Bottom Banner */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="p-12 rounded-3xl bg-[var(--color-surface-2)] border border-[var(--color-border)] shadow-2xl relative overflow-hidden space-y-6">
          <h3 className="text-3xl sm:text-5xl font-black text-[var(--color-text-primary)] tracking-tight">
            Take Control of Your Cashflow Today.
          </h3>
          <p className="text-[var(--color-text-secondary)] text-base max-w-xl mx-auto font-medium">
            Join thousands managing money intentionally with payday anchoring and exact integer precision.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
            <Link href="/signup">
              <Button size="lg" className="w-full sm:w-auto bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black text-base h-13 px-9 shadow-lg cursor-pointer">
                Create Free Account
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] font-extrabold text-base h-13 px-8 cursor-pointer">
                Sign In to Workspace
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[var(--color-border)] py-12 bg-[var(--color-surface)] text-[var(--color-text-secondary)] text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-7 w-auto dark:hidden" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-7 w-auto hidden dark:block" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 font-bold">
            <Link href="/login" className="hover:text-[var(--color-primary)] transition-colors">Sign In</Link>
            <Link href="/signup" className="hover:text-[var(--color-primary)] transition-colors">Create Account</Link>
            <Link href="/dashboard" className="hover:text-[var(--color-primary)] transition-colors">Dashboard</Link>
            <Link href="/budget" className="hover:text-[var(--color-primary)] transition-colors">Budget</Link>
            <Link href="/debts" className="hover:text-[var(--color-primary)] transition-colors">Debt Snowball</Link>
            <Link href="/subscriptions" className="hover:text-[var(--color-primary)] transition-colors">Subscriptions</Link>
            <Link href="/insights" className="hover:text-[var(--color-primary)] transition-colors">Insights</Link>
            <Link href="/accounts" className="hover:text-[var(--color-primary)] transition-colors">Accounts</Link>
            <Link href="/settings" className="hover:text-[var(--color-primary)] transition-colors">Settings</Link>
            <Link href="/admin" className="hover:text-[var(--color-primary)] transition-colors">Backoffice Admin</Link>
          </div>

          <p className="text-[var(--color-text-muted)]">© {new Date().getFullYear()} Calm Coins Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
