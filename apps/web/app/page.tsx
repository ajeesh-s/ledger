"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ShieldCheck,
  Zap,
  Globe,
  Wallet,
  Calendar,
  Flame,
  ArrowRight,
  CheckCircle2,
  Lock,
  PieChart,
  Repeat,
  Sparkles,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-slate-950">
      {/* Background Subtle Gradient Blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-40 w-[30rem] h-[30rem] bg-teal-500/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>

      {/* Header Navigation */}
      <header className="relative z-10 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-black text-xl shadow-lg shadow-emerald-500/25">
              L
            </div>
            <div>
              <span className="text-xl font-black tracking-tight text-white">Ledger</span>
              <span className="text-[10px] uppercase tracking-widest text-emerald-400 font-extrabold block">
                Finance Engine
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-300">
            <a href="#features" className="hover:text-emerald-400 transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-emerald-400 transition-colors">How It Works</a>
            <a href="#currency" className="hover:text-emerald-400 transition-colors">Global Engine</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" className="text-slate-300 hover:text-white hover:bg-slate-800/60 font-bold">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold shadow-lg shadow-emerald-500/20 px-5">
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
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Zero Third-Party Bank Connections • Privacy First</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white leading-[1.1]">
            Intentional Cashflow. <br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              Anchored to Your Payday.
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-400 font-medium max-w-2xl mx-auto leading-relaxed">
            The calm personal finance workspace built for zero-based envelope budgeting, real-time safe-to-spend tracking, and multi-currency integer precision.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-base h-14 px-8 shadow-xl shadow-emerald-500/25">
                <span>Start Budgeting Free</span>
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/dashboard" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-slate-700 bg-slate-900/50 hover:bg-slate-800 text-white font-bold text-base h-14 px-8">
                <span>Explore Live Workspace</span>
              </Button>
            </Link>
          </div>

          {/* Social Proof Pills */}
          <div className="pt-8 flex flex-wrap justify-center items-center gap-6 text-xs text-slate-400 font-semibold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>No Credit Card Needed</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>150+ World Currencies</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Integer Precision Engine</span>
            </div>
          </div>
        </motion.div>

        {/* Dashboard Product Preview Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-16 relative max-w-5xl mx-auto"
        >
          <div className="p-3 bg-gradient-to-b from-slate-800/80 to-slate-900/90 rounded-3xl border border-slate-700/60 shadow-2xl shadow-emerald-950/50 backdrop-blur-xl">
            <div className="p-6 bg-slate-900 rounded-2xl border border-slate-800 text-left space-y-6">
              {/* Preview Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-extrabold text-white">Workspace Overview</span>
                    <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Active Pay Cycle</Badge>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Payday Anchored: 1st of Month</p>
                </div>

                <div className="flex items-center gap-2 p-1 bg-slate-800/80 rounded-xl text-xs text-slate-300 font-bold border border-slate-700">
                  <span className="px-3 py-1 bg-emerald-500 text-slate-950 rounded-lg">EUR (€)</span>
                  <span className="px-3 py-1 hover:text-white cursor-pointer">USD ($)</span>
                  <span className="px-3 py-1 hover:text-white cursor-pointer">GBP (£)</span>
                </div>
              </div>

              {/* Preview Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5 bg-gradient-to-br from-emerald-950/60 to-slate-900 border-emerald-800/40 text-white">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">Safe-To-Spend Power</span>
                  <span className="text-3xl font-black text-white mt-1 block">€1,450.00</span>
                  <span className="text-[11px] text-slate-400 mt-2 block">After debt reserves & envelope allocations</span>
                </Card>

                <Card className="p-5 bg-slate-950/80 border-slate-800 text-white">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Monthly Baseline Income</span>
                  <span className="text-3xl font-black text-emerald-400 mt-1 block">+€3,500.00</span>
                  <span className="text-[11px] text-slate-400 mt-2 block">Guaranteed payday cashflow</span>
                </Card>

                <Card className="p-5 bg-slate-950/80 border-slate-800 text-white">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Debt Servicing Reserve</span>
                  <span className="text-3xl font-black text-rose-400 mt-1 block">−€850.00</span>
                  <span className="text-[11px] text-slate-400 mt-2 block">Snowball payoff optimization</span>
                </Card>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Feature Grid Section */}
      <section id="features" className="relative z-10 py-24 bg-slate-900/50 border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-black uppercase tracking-widest text-emerald-400">Core Pillars</h2>
            <h3 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              Built for Complete Cashflow Clarity
            </h3>
            <p className="text-slate-400 text-base font-medium">
              Everything you need to master your money without algorithmic guesswork or third-party bank friction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="p-8 bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 transition-all text-white space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                <Calendar className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Payday-Anchored Budgeting</h4>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                Align envelope allocations directly with your paycheck schedule rather than standard calendar months.
              </p>
            </Card>

            <Card className="p-8 bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 transition-all text-white space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center border border-teal-500/20">
                <Globe className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Global Currency Engine</h4>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                Seamless support for over 150 currencies with integer minor-unit arithmetic for 100% accuracy.
              </p>
            </Card>

            <Card className="p-8 bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 transition-all text-white space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20">
                <Flame className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Snowball & Avalanche Payoff</h4>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                Compare psychological win strategies vs. interest minimization algorithms side-by-side.
              </p>
            </Card>

            <Card className="p-8 bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 transition-all text-white space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
                <Repeat className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Commitments & Subscriptions</h4>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                Track auto-renewing memberships and monthly fixed obligations before discretionary spending.
              </p>
            </Card>

            <Card className="p-8 bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 transition-all text-white space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
                <Zap className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Inline Quick Log & Shortcuts</h4>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                Use `Ctrl+N` keyboard shortcuts or inline fast entry to log income and expenses in seconds.
              </p>
            </Card>

            <Card className="p-8 bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 transition-all text-white space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center border border-rose-500/20">
                <Lock className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Zero Bank Scraping Privacy</h4>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                No third-party bank aggregators, credential leaks, or broken sync connections. You control your data.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Bottom Banner */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="p-12 rounded-3xl bg-gradient-to-r from-emerald-950/80 via-slate-900 to-teal-950/80 border border-emerald-500/30 shadow-2xl relative overflow-hidden space-y-6">
          <h3 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Take Control of Your Cashflow Today.
          </h3>
          <p className="text-slate-300 text-base max-w-xl mx-auto font-medium">
            Join thousands managing money intentionally with payday anchoring and exact integer precision.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
            <Link href="/signup">
              <Button size="lg" className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base h-13 px-8 shadow-lg shadow-emerald-500/30">
                Create Your Free Account
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-slate-700 bg-slate-900 hover:bg-slate-800 text-white font-bold text-base h-13 px-8">
                Sign In to Workspace
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/80 py-12 bg-slate-950 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center text-base">
              L
            </div>
            <span className="font-bold text-slate-200">Ledger Personal Finance Engine</span>
          </div>

          <div className="flex items-center gap-6 font-semibold">
            <Link href="/login" className="hover:text-emerald-400 transition-colors">Sign In</Link>
            <Link href="/signup" className="hover:text-emerald-400 transition-colors">Create Account</Link>
            <Link href="/dashboard" className="hover:text-emerald-400 transition-colors">Dashboard Workspace</Link>
          </div>

          <p className="text-slate-500">© {new Date().getFullYear()} Ledger Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
