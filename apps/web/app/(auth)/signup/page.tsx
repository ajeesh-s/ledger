"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { AlertCircle, Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError("Please fill in all fields.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error: authError } = await authClient.signUp.email({
        name,
        email,
        password,
        callbackURL: "/dashboard",
      });

      if (authError) {
        setError(authError.message ?? "Failed to create account. That email may already be in use.");
        return;
      }

      setSuccess(true);
      if (typeof window !== "undefined") {
        localStorage.setItem("ledger_user_email", email);
      }
      setTimeout(() => router.push("/dashboard"), 1200);
    } catch (err: any) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--color-bg)] text-[var(--color-text-primary)] relative overflow-hidden transition-colors">
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md relative z-10">
        <Card className="w-full p-8 bg-[var(--color-surface)] border-[var(--color-border)] shadow-2xl text-[var(--color-text-primary)]">
          <div className="flex flex-col items-center text-center space-y-3 mb-6">
            <img src="/horizontal-light.svg" alt="Calm Coins" className="h-10 w-auto dark:hidden" />
            <img src="/horizontal-dark.svg" alt="Calm Coins" className="h-10 w-auto hidden dark:block" />
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--color-text-primary)] pt-2">Create your account</h1>
            <p className="text-xs text-[var(--color-text-secondary)] font-medium">
              Get started with Calm Coins — no bank connections required.
            </p>
          </div>

          {success && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-4 flex items-center gap-2.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-success)] p-3"
            >
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0" />
              <p className="text-xs font-semibold text-[var(--color-success)]">
                Account created! Redirecting to your workspace...
              </p>
            </motion.div>
          )}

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

          <form className="space-y-4" onSubmit={handleSignup} noValidate>
            <div className="space-y-1.5">
              <label htmlFor="signup-name" className="text-xs font-bold text-[var(--color-text-primary)]">
                Full Name
              </label>
              <Input
                id="signup-name"
                type="text"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => { setName(e.target.value); setError(null); }}
                placeholder="Jane Doe"
                className="bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="signup-email" className="text-xs font-bold text-[var(--color-text-primary)]">
                Email Address
              </label>
              <Input
                id="signup-email"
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
              <label htmlFor="signup-password" className="text-xs font-bold text-[var(--color-text-primary)]">
                Password (8+ characters)
              </label>
              <div className="relative">
                <Input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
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
              id="signup-submit"
              className="w-full h-11 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-on-primary)] font-black text-sm shadow-md cursor-pointer disabled:opacity-70"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Account...
                </span>
              ) : (
                "Create Free Account"
              )}
            </Button>
          </form>

          <div className="text-center pt-6 text-xs font-semibold text-[var(--color-text-secondary)]">
            Already have an account?{" "}
            <Link href="/login" className="text-[var(--color-primary)] hover:underline font-bold">
              Sign in
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
