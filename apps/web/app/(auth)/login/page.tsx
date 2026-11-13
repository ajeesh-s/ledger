"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, ShieldCheck, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Logo } from "@/components/ui/kit";
import { ThemeToggle } from "@/components/ThemeToggle";
import { authClient } from "@/lib/auth-client";
import { CheckInbox } from "@/components/CheckInbox";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { DemoButton } from "@/components/DemoButton";

const IS_DEV = process.env.NODE_ENV !== "production";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEV_PERSONAS = [
  { email: "admin@ledger.com", label: "Super admin", sub: "USD · Backoffice" },
  { email: "sam@calmcoins.test", label: "Sam", sub: "Sample data" },
  { email: "pat@calmcoins.test", label: "Pat", sub: "Sample data" },
  { email: "alex@ledger.com", label: "Alex", sub: "EUR · Tech lead" },
  { email: "demo@ledger.com", label: "Sarah", sub: "GBP · Standard user" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when the account exists but its email hasn't been confirmed yet.
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  // Google sends people back here with ?error=… if they cancel or something goes wrong.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("Google sign-in didn't finish. Please try again, or sign in with your email.");
    }
  }, []);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string | undefined; password?: string | undefined }>({});

  /**
   * `persona` = dev shortcut button: those accounts may not have a password, so in dev we fall back to the
   * x-user-email header. Credentials typed into the form are always checked, so a wrong password shows an error.
   */
  const handleLogin = async (loginEmail: string, loginPassword = "password123", persona = false) => {
    setLoading(true);
    setError(null);

    const remember = () => {
      try {
        localStorage.setItem("ledger_user_email", loginEmail);
      } catch {}
    };

    try {
      setUnverifiedEmail(null);
      let authError: { message?: string | undefined; status?: number | undefined; code?: string | undefined } | null = null;
      try {
        const res = await authClient.signIn.email({
          email: loginEmail,
          password: loginPassword,
          callbackURL: "/dashboard",
        });
        authError = res.error ?? null;
      } catch (err) {
        authError = { message: err instanceof Error ? err.message : undefined };
      }

      if (authError && (authError.code === "EMAIL_NOT_VERIFIED" || authError.status === 403)) {
        setUnverifiedEmail(loginEmail);
        return;
      }

      if (authError && !(IS_DEV && persona)) {
        setError(
          authError.status === 401 || /invalid/i.test(authError.message ?? "")
            ? "That email and password don't match. Please try again."
            : authError.message || "Couldn't sign you in. Please try again."
        );
        return;
      }

      remember();
      router.push("/dashboard");
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password || !EMAIL_RE.test(trimmedEmail)) {
      setFieldErrors({
        email: !trimmedEmail
          ? "Enter your email address."
          : !EMAIL_RE.test(trimmedEmail)
            ? "Enter a valid email address."
            : undefined,
        password: password ? undefined : "Enter your password.",
      });
      return;
    }
    setFieldErrors({});
    void handleLogin(trimmedEmail, password);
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
            <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">Welcome back</h1>
            <p className="mt-1.5 text-sm text-fg-2">Sign in to see what&apos;s safe to spend until payday.</p>

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-negative/20 bg-negative-subtle p-3 text-sm text-negative"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {unverifiedEmail && (
              <div className="mt-6">
                <CheckInbox
                  email={unverifiedEmail}
                  title="Confirm your email first"
                  intro="Your account isn't confirmed yet. We sent a confirmation link to"
                  startWithCooldown={false}
                  onUseDifferentEmail={() => setUnverifiedEmail(null)}
                />
              </div>
            )}

            {!unverifiedEmail && (
              <div className="mt-6">
                <GoogleSignInButton />
              </div>
            )}

            <form className={unverifiedEmail ? "hidden" : "mt-6 space-y-4"} onSubmit={handleFormSubmit} noValidate>
              <Field label="Email" htmlFor="login-email" error={fieldErrors.email}>
                <Input
                  id="login-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                    setFieldErrors((f) => ({ ...f, email: undefined }));
                  }}
                  placeholder="you@example.com"
                  aria-invalid={!!fieldErrors.email}
                  className="h-11"
                  required
                />
              </Field>

              <Field label="Password" htmlFor="login-password" error={fieldErrors.password}>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                      setFieldErrors((f) => ({ ...f, password: undefined }));
                    }}
                    placeholder="Your password"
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

              <Button id="login-submit" type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight />
                  </>
                )}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-fg-2">
              New to Calm Coins?{" "}
              <Link href="/signup" className="font-medium text-accent hover:underline">
                Create an account
              </Link>
            </p>
            <p className="mt-2 text-center text-sm text-fg-2">
              Just looking?{" "}
              <DemoButton variant="link" className="font-medium">
                Try the demo
              </DemoButton>{" "}
              — no sign-up needed.
            </p>

            {/* Quick login personas — DEV ONLY */}
            {IS_DEV && (
              <details className="group mt-10 rounded-xl border border-dashed border-line-strong">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-fg-3 hover:text-fg-2 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-1.5">
                    <Terminal className="size-3.5" />
                    Developer shortcuts
                  </span>
                  <span className="text-fg-3 group-open:hidden">Show</span>
                  <span className="hidden text-fg-3 group-open:inline">Hide</span>
                </summary>
                <div className="space-y-0.5 border-t border-dashed border-line-strong p-1.5">
                  {DEV_PERSONAS.map(({ email: pEmail, label, sub }) => (
                    <button
                      key={pEmail}
                      type="button"
                      disabled={loading}
                      onClick={() => handleLogin(pEmail, undefined, true)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="min-w-0">
                        <span className="font-medium text-fg-2">{label}</span>
                        <span className="text-fg-3"> · {sub}</span>
                        <span className="block truncate text-fg-3">{pEmail}</span>
                      </span>
                      <ArrowRight className="size-3.5 shrink-0 text-fg-3" />
                    </button>
                  ))}
                </div>
              </details>
            )}
          </motion.div>
        </main>

        <footer className="text-center text-xs text-fg-3 lg:text-left">© {new Date().getFullYear()} Calm Coins</footer>
      </div>

      <BrandPanel />
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="hidden p-4 lg:block">
      <div className="hero-surface relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-10 shadow-raised xl:p-14">
        <div>
          <p className="text-[13px] font-medium text-white/70">Your free money helper</p>
          <h2 className="mt-3 max-w-md text-[32px] font-semibold leading-tight tracking-tight">
            See where your money goes, and what&apos;s safe to spend until payday.
          </h2>
        </div>

        <div className="max-w-sm rounded-2xl bg-white/[0.08] p-5 ring-1 ring-white/15 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-[13px] font-medium text-white/75">
            <ShieldCheck className="size-4" />
            Safe to spend until payday
          </div>
          <p className="num mt-1.5 text-[40px] font-semibold leading-none tracking-tight">€1,450.00</p>
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10">
            <span className="bg-[#ff9a9f]" style={{ width: "24%" }} />
            <span className="bg-[#e3c67f]" style={{ width: "34%" }} />
            <span className="bg-white" style={{ width: "42%" }} />
          </div>
          <p className="mt-2.5 text-xs text-white/65">About €120 a day · 12 days until payday</p>
        </div>

        <ul className="space-y-3 text-sm text-white/85">
          {["No bank login or card details, ever", "Spot rising costs, fees and forgotten subscriptions", "Not crypto, not a bank — a free budgeting app"].map(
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
