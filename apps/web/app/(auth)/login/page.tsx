"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { ShieldCheck, UserCheck, ArrowRight, KeyRound } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@ledger.com");
  const [password, setPassword] = useState("password123");
  const [loading, setLoading] = useState(false);

  const handleLogin = (loginEmail: string) => {
    setLoading(true);
    if (typeof window !== "undefined") {
      localStorage.setItem("ledger_user_email", loginEmail);
    }
    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 400);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative overflow-hidden transition-colors">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md space-y-6 relative z-10"
      >
        <Card className="p-8 bg-white/95 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl text-slate-900 dark:text-white">
          <div className="flex flex-col items-center text-center space-y-2 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg shadow-emerald-500/25">
              L
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">Sign in to Ledger</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Select a test user persona or enter your credentials</p>
          </div>

          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); handleLogin(email); }}>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Email Address</label>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:border-emerald-500"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Password</label>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:border-emerald-500"
                required
              />
            </div>

            <Button
              id="login-submit"
              className="w-full h-11 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-lg shadow-emerald-500/20"
              type="submit"
              disabled={loading}
            >
              {loading ? "Authenticating..." : "Sign In to Workspace"}
            </Button>
          </form>

          {/* Quick Login Test Personas */}
          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block text-center">
              ⚡ 1-Click Test User Personas
            </span>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleLogin("admin@ledger.com")}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-slate-800/50 transition-all text-left flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center font-bold text-xs">
                    👑
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Admin User (USD $)
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">admin@ledger.com • Executive Treasury</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => handleLogin("alex@ledger.com")}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-slate-800/50 transition-all text-left flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold text-xs">
                    👤
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Normal User 1 — Alex (EUR €)
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">alex@ledger.com • Tech Lead</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => handleLogin("demo@ledger.com")}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-slate-800/50 transition-all text-left flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 flex items-center justify-center font-bold text-xs">
                    👤
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Normal User 2 — Sarah (GBP £)
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">demo@ledger.com • Standard User</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
              </button>
            </div>
          </div>

          <div className="text-center pt-6 text-xs font-semibold text-slate-500">
            Don't have an account?{" "}
            <Link href="/signup" className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold">
              Create one
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
