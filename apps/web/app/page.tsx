"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Globe,
  Calendar,
  Flame,
  ArrowRight,
  CheckCircle2,
  Lock,
  Repeat,
  Sparkles,
  Zap,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text-primary)] selection:bg-[var(--color-primary-subtle)] selection:text-[var(--color-primary)]">
      {/* Background Subtle Gradient Blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 opacity-40">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-[var(--color-primary-subtle)] rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-40 w-[30rem] h-[30rem] bg-[var(--color-secondary-subtle)] rounded-full blur-3xl" />
      </div>

      {/* Header Navigation */}
      <header className="relative z-10 border-b border-[var(--color-border)] glass-nav sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-9 w-auto dark:hidden" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-9 w-auto hidden dark:block" />
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-[var(--color-text-secondary)]">
            <a href="#features" className="hover:text-[var(--color-primary)] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[var(--color-primary)] transition-colors">How It Works</a>
            <a href="#currency" className="hover:text-[var(--color-primary)] transition-colors">Global Engine</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" className="text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] font-bold cursor-pointer">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-extrabold shadow-md px-5 cursor-pointer">
                Create Free Account
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 pt-20 pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="space-y-6 max-w-4xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)] text-xs font-bold shadow-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Zero Third-Party Bank Connections • Privacy First</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-[var(--color-text-primary)] leading-[1.1]">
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
              <Button size="lg" className="w-full sm:w-auto bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black text-base h-14 px-8 shadow-xl cursor-pointer">
                <span>Start Budgeting Free</span>
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/dashboard" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] font-bold text-base h-14 px-8 hover:bg-[var(--color-surface-2)] cursor-pointer">
                <span>Explore Live Workspace</span>
              </Button>
            </Link>
          </div>

          {/* Social Proof Pills */}
          <div className="pt-8 flex flex-wrap justify-center items-center gap-6 text-xs text-[var(--color-text-secondary)] font-semibold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>No Credit Card Needed</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>150+ World Currencies</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>Integer Precision Engine</span>
            </div>
          </div>
        </motion.div>

        {/* Dashboard Showcase Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-16 relative max-w-5xl mx-auto"
        >
          <div className="p-3 bg-[var(--color-surface-2)] rounded-3xl border border-[var(--color-border)] shadow-2xl">
            <div className="p-6 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] text-left space-y-6">
              {/* Preview Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-extrabold text-[var(--color-text-primary)]">Workspace Overview</span>
                    <Badge className="bg-[var(--color-primary-subtle)] text-[var(--color-primary)] border-[var(--color-border)]">Active Pay Cycle</Badge>
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-1">Payday Anchored: 1st of Month</p>
                </div>

                <div className="flex items-center gap-2 p-1 bg-[var(--color-surface-2)] rounded-xl text-xs font-bold border border-[var(--color-border)]">
                  <span className="px-3 py-1 bg-[var(--color-primary)] text-[var(--color-on-primary)] rounded-lg">EUR (€)</span>
                  <span className="px-3 py-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer">USD ($)</span>
                  <span className="px-3 py-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer">GBP (£)</span>
                </div>
              </div>

              {/* Preview Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5 bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)]">
                  <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">Safe-To-Spend Power</span>
                  <span className="text-3xl font-black text-[var(--color-text-primary)] mt-1 block">€1,450.00</span>
                  <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block">After debt reserves & envelope allocations</span>
                </Card>

                <Card className="p-5 bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)]">
                  <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">Baseline Monthly Income</span>
                  <span className="text-3xl font-black text-[var(--color-success)] mt-1 block">+€3,500.00</span>
                  <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block">Guaranteed payday cashflow</span>
                </Card>

                <Card className="p-5 bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)]">
                  <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">Debt Servicing Reserve</span>
                  <span className="text-3xl font-black text-[var(--color-error)] mt-1 block">−€850.00</span>
                  <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block">Snowball payoff optimization</span>
                </Card>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Feature Grid Section */}
      <section id="features" className="relative z-10 py-24 bg-[var(--color-surface-2)] border-t border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-black uppercase tracking-widest text-[var(--color-primary)]">Core Pillars</h2>
            <h3 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--color-text-primary)]">
              Built for Complete Cashflow Clarity
            </h3>
            <p className="text-[var(--color-text-secondary)] text-base font-medium">
              Everything you need to master your money without algorithmic guesswork or third-party bank friction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Calendar className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Payday-Anchored Budgeting</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Align envelope allocations directly with your paycheck schedule rather than standard calendar months.
              </p>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] flex items-center justify-center border border-[var(--color-border)]">
                <Globe className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Global Currency Engine</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Seamless support for over 150 currencies with integer minor-unit arithmetic for 100% accuracy.
              </p>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Flame className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Snowball & Avalanche Payoff</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Compare psychological win strategies vs. interest minimization algorithms side-by-side.
              </p>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Repeat className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Commitments & Subscriptions</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Track auto-renewing memberships and monthly fixed obligations before discretionary spending.
              </p>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-secondary-subtle)] text-[var(--color-secondary-text)] flex items-center justify-center border border-[var(--color-border)]">
                <Zap className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Inline Quick Log & Shortcuts</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                Use `N` keyboard shortcuts or inline fast entry to log income and expenses in seconds.
              </p>
            </Card>

            <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-border)]">
                <Lock className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-[var(--color-text-primary)]">Zero Bank Scraping Privacy</h4>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed font-medium">
                No third-party bank aggregators, credential leaks, or broken sync connections. You control your data.
              </p>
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
              <Button size="lg" className="w-full sm:w-auto bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-extrabold text-base h-13 px-8 shadow-lg cursor-pointer">
                Create Your Free Account
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] font-bold text-base h-13 px-8 cursor-pointer">
                Sign In to Workspace
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[var(--color-border)] py-12 bg-[var(--color-surface)] text-[var(--color-text-secondary)] text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-7 w-auto dark:hidden" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-7 w-auto hidden dark:block" />
          </div>

          <div className="flex items-center gap-6 font-semibold">
            <Link href="/login" className="hover:text-[var(--color-primary)] transition-colors">Sign In</Link>
            <Link href="/signup" className="hover:text-[var(--color-primary)] transition-colors">Create Account</Link>
            <Link href="/dashboard" className="hover:text-[var(--color-primary)] transition-colors">Dashboard Workspace</Link>
          </div>

          <p className="text-[var(--color-text-muted)]">© {new Date().getFullYear()} Calm Coins Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
