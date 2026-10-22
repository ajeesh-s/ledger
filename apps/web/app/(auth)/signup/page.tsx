"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Logo } from "@/components/ui/kit";
import { ThemeToggle } from "@/components/ThemeToggle";
import { authClient } from "@/lib/auth-client";
import { CheckInbox, VERIFY_CALLBACK_URL } from "@/components/CheckInbox";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { DemoButton } from "@/components/DemoButton";
import { track } from "@/lib/analytics";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = { name?: string | undefined; email?: string | undefined; password?: string | undefined };

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [success, setSuccess] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const errors: FieldErrors = {
      name: trimmedName ? undefined : "Enter your name.",
      email: !trimmedEmail
        ? "Enter your email address."
        : !EMAIL_RE.test(trimmedEmail)
          ? "Enter a valid email address."
          : undefined,
      password: !password
        ? "Choose a password."
        : password.length < 8
          ? "Password must be at least 8 characters."
          : undefined,
    };
    if (errors.name || errors.email || errors.password) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setLoading(true);
    setError(null);
    track("signup_submitted");

    try {
      const { error: authError } = await authClient.signUp.email({
        name: trimmedName,
        email: trimmedEmail,
        password,
        // The confirmation link lands here, already signed in.
        callbackURL: VERIFY_CALLBACK_URL,
      });

      if (authError) {
        setError(
          authError.status === 422 || /exist/i.test(authError.message ?? "")
            ? "An account with this email already exists. Try signing in instead."
            : authError.message || "Couldn't create your account. Please try again."
        );
        return;
      }

      // Accounts must be confirmed by email before first sign-in.
      track("signup_completed");
      setSentTo(trimmedEmail);
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const clear = (key: keyof FieldErrors) => {
    setError(null);
    setFieldErrors((f) => ({ ...f, [key]: undefined }));
  };

  return (
    <div className="grid min-h-dvh bg-bg text-fg lg:grid-cols-[1fr_1fr]">
      {/* ── Form column ─────────────────────────────────────────── */}
      <div className="flex flex-col px-4 py-5 sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="Calm Coins home">
            <Logo />
          </Link>
          <ThemeToggle compact />
        </header>

        <main className="flex flex-1 items-center justify-center py-10">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-sm"
          >
            <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">
              {success ? "One last step" : "Create your account"}
            </h1>
            <p className="mt-1.5 text-sm text-fg-2">
              {success ? "Confirm your email and you're in." : "Free forever. No bank connection needed."}
            </p>

            {success && (
              <div className="mt-6">
                <CheckInbox
                  email={sentTo}
                  intro="Almost there! We sent a confirmation link to"
                  onUseDifferentEmail={() => {
                    setSuccess(false);
                    setEmail("");
                    setPassword("");
                  }}
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-negative/20 bg-negative-subtle p-3 text-sm text-negative"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {!success && (
              <div className="mt-6">
                <GoogleSignInButton label="Sign up with Google" />
              </div>
            )}

            <form className={success ? "hidden" : "mt-6 space-y-4"} onSubmit={handleSignup} noValidate>
              <Field label="Name" htmlFor="signup-name" error={fieldErrors.name}>
                <Input
                  id="signup-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clear("name");
                  }}
                  placeholder="Jane Doe"
                  aria-invalid={!!fieldErrors.name}
                  className="h-11"
                  required
                />
              </Field>

              <Field label="Email" htmlFor="signup-email" error={fieldErrors.email}>
                <Input
                  id="signup-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clear("email");
                  }}
                  placeholder="you@example.com"
                  aria-invalid={!!fieldErrors.email}
                  className="h-11"
                  required
                />
              </Field>

              <Field
                label="Password"
                htmlFor="signup-password"
                hint="At least 8 characters."
                error={fieldErrors.password}
              >
                <div className="relative">
                  <Input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clear("password");
                    }}
                    placeholder="Create a password"
                    aria-invalid={!!fieldErrors.password}
                    className="h-11 pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>

              <Button id="signup-submit" type="submit" size="lg" className="w-full" disabled={loading || success}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Creating account…
                  </>
                ) : (
                  <>
                    Create free account
                    <ArrowRight />
                  </>
                )}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-fg-2">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-accent hover:underline">
                Sign in
              </Link>
            </p>
            <p className="mt-2 text-center text-sm text-fg-2">
              Just looking?{" "}
              <DemoButton variant="link" className="font-medium">
                Try the demo
              </DemoButton>{" "}
              — no sign-up needed.
            </p>
          </motion.div>
        </main>

        <footer className="text-center text-xs text-fg-3 lg:text-left">© {new Date().getFullYear()} Calm Coins</footer>
      </div>

      <BrandPanel />
    </div>
  );
}

function BrandPanel() {
  const envelopes = [
    { name: "Rent and housing", pct: 100 },
    { name: "Groceries", pct: 64 },
    { name: "Leisure", pct: 51 },
  ];
  return (
    <aside className="hidden p-4 lg:block">
      <div className="hero-surface relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-10 shadow-raised xl:p-14">
        <div>
          <p className="text-[13px] font-medium text-white/70">Start in minutes</p>
          <h2 className="mt-3 max-w-md text-[32px] font-semibold leading-tight tracking-tight">
            Give every euro a job, from one payday to the next.
          </h2>
        </div>

        <div className="max-w-sm space-y-3.5 rounded-2xl bg-white/[0.08] p-5 ring-1 ring-white/15 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white/75">
            <PiggyBank className="size-4" />
            Your envelopes this cycle
          </div>
          {envelopes.map((e) => (
            <div key={e.name} className="space-y-1.5">
              <div className="flex justify-between text-[13px]">
                <span className="text-white/85">{e.name}</span>
                <span className="num text-white/65">{e.pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#e3c67f]" style={{ width: `${e.pct}%` }} />
              </div>
            </div>
          ))}
        </div>

        <ul className="space-y-3 text-sm text-white/85">
          {["Every feature free, forever", "Private: no bank login shared", "No ads and no data selling"].map(
            (t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="grid size-5 place-items-center rounded-full bg-white/15">
                  <Check className="size-3.5" />
                </span>
                {t}
              </li>
            )
          )}
        </ul>
      </div>
    </aside>
  );
}
