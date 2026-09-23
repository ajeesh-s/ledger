"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { ArrowRight, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

const IS_DEV = process.env.NODE_ENV !== "production";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (loginEmail: string, loginPassword = "password123") => {
    setLoading(true);
    setError(null);

    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("ledger_user_email", loginEmail);
      }

      // In non-dev / production, attempt real Better Auth session sign in
      if (!IS_DEV) {
        const { error: authError } = await authClient.signIn.email({
          email: loginEmail,
          password: loginPassword,
          callbackURL: "/dashboard",
        });

        if (authError) {
          setError(authError.message ?? "Invalid email or password. Please try again.");
          return;
        }
      } else {
        // In local development, attempt Better Auth sign-in but gracefully fall back
        try {
          await authClient.signIn.email({
            email: loginEmail,
            password: loginPassword,
            callbackURL: "/dashboard",
          });
        } catch (_) {
          // Dev fallback via x-user-email header is active
        }
      }

      router.push("/dashboard");
    } catch (err: any) {
      if (IS_DEV) {
        router.push("/dashboard");
        return;
      }
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }
    handleLogin(email, password);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--color-bg)] text-[var(--color-text-primary)] relative overflow-hidden transition-colors">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md space-y-6 relative z-10"
      >
        <Card className="p-8 bg-[var(--color-surface)] border-[var(--color-border)] shadow-2xl text-[var(--color-text-primary)]">
          <div className="flex flex-col items-center text-center space-y-3 mb-6">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-10 w-auto dark:hidden" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-10 w-auto hidden dark:block" />
            <h1 className="text-xl font-black tracking-tight text-[var(--color-text-primary)] pt-2">Sign in to Calm Coins</h1>
            <p className="text-xs text-[var(--color-text-secondary)] font-medium">
              Enter your credentials to access your financial workspace
            </p>
          </div>

          {/* Error message */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 flex items-start gap-2.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-error)] p-3"
            >
              <AlertCircle className="w-4 h-4 text-[var(--color-error)] shrink-0 mt-0.5" />
              <p className="text-xs font-semibold text-[var(--color-error)]">{error}</p>
            </motion.div>
          )}

          <form className="space-y-4" onSubmit={handleFormSubmit} noValidate>
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="text-xs font-bold text-[var(--color-text-primary)]">
                Email Address
              </label>
              <Input
                id="login-email"
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(null); }}
                placeholder="you@example.com"
                className="bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-xs font-bold text-[var(--color-text-primary)]">
                Password
              </label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(null); }}
                  placeholder="••••••••"
                  className="bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              id="login-submit"
              className="w-full h-11 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black text-sm shadow-md cursor-pointer disabled:opacity-70"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating...
                </span>
              ) : (
                "Sign In to Workspace"
              )}
            </Button>
          </form>

          {/* Quick Login Personas — DEV ONLY */}
          {IS_DEV && (
            <div className="mt-8 pt-6 border-t border-[var(--color-border)] space-y-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--color-text-secondary)] block text-center">
                ⚡ Dev — 1-Click Test Personas
              </span>

              <div className="space-y-2">
                {[
                  { email: "admin@ledger.com", label: "Super Admin (USD $)", sub: "admin@ledger.com • Backoffice", icon: "👑" },
                  { email: "alex@ledger.com", label: "Normal User 1 — Alex (EUR €)", sub: "alex@ledger.com • Tech Lead", icon: "👤" },
                  { email: "demo@ledger.com", label: "Normal User 2 — Sarah (GBP £)", sub: "demo@ledger.com • Standard User", icon: "👤" },
                ].map(({ email: pEmail, label, sub, icon }) => (
                  <button
                    key={pEmail}
                    type="button"
                    disabled={loading}
                    onClick={() => handleLogin(pEmail)}
                    className="w-full p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] hover:border-[var(--color-primary)] transition-all text-left flex items-center justify-between group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-subtle)] text-[var(--color-primary)] border border-[var(--color-border)] flex items-center justify-center font-bold text-xs">
                        {icon}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-primary)] transition-colors">
                          {label}
                        </div>
                        <div className="text-[10px] text-[var(--color-text-secondary)]">{sub}</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--color-text-secondary)] group-hover:text-[var(--color-primary)] transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="text-center pt-6 text-xs font-semibold text-[var(--color-text-secondary)]">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="text-[var(--color-primary)] hover:underline font-bold">
              Create one
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
