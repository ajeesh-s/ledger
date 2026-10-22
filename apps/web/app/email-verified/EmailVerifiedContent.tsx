"use client";

/** Landing page for the confirmation link. Better Auth redirects here (signed in), or with ?error=… */

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, LinkIcon } from "lucide-react";
import { Logo } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CheckInbox } from "@/components/CheckInbox";
import { useEffect } from "react";
import { track } from "@/lib/analytics";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EmailVerifiedContent() {
  const params = useSearchParams();
  const error = params.get("error");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [resendFor, setResendFor] = useState<string | null>(null);

  const expired = error === "TOKEN_EXPIRED" || error === "token_expired";

  useEffect(() => {
    if (!error) track("email_verified");
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col bg-bg px-4 py-5 text-fg sm:px-8">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Calm Coins home">
          <Logo />
        </Link>
        <ThemeToggle compact />
      </header>

      <main className="flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-sm">
          {!error ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center">
              <motion.span
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 14 }}
                className="mx-auto grid size-14 place-items-center rounded-2xl bg-positive-subtle text-positive"
              >
                <CheckCircle2 className="size-7" />
              </motion.span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">You&apos;re all set</h1>
              <p className="mt-2 text-sm text-fg-2">Your email is confirmed and you&apos;re signed in. Let&apos;s set up your first budget.</p>
              <Button asChild size="lg" className="mt-6 w-full">
                <Link href="/dashboard">
                  Continue to Calm Coins <ArrowRight />
                </Link>
              </Button>
            </motion.div>
          ) : resendFor ? (
            <CheckInbox email={resendFor} title="New link on its way" intro="We sent a fresh confirmation link to" onUseDifferentEmail={() => setResendFor(null)} startWithCooldown={false} sendOnMount />
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <span className="grid size-12 place-items-center rounded-2xl bg-warning-subtle text-warning">
                <LinkIcon className="size-6" />
              </span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                {expired ? "This link has expired" : "This link doesn't work anymore"}
              </h1>
              <p className="mt-2 text-sm text-fg-2">
                {expired
                  ? "Confirmation links work for 24 hours. Enter your email and we'll send a new one."
                  : "It may have been used already or copied incompletely. If you've already confirmed, just sign in — otherwise we'll send a new link."}
              </p>
              <form
                className="mt-6 space-y-3"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = email.trim();
                  if (!EMAIL_RE.test(v)) {
                    setEmailError(v ? "Enter a valid email address." : "Enter your email address.");
                    return;
                  }
                  setResendFor(v);
                }}
              >
                <Field label="Email" htmlFor="resend-email" error={emailError}>
                  <Input
                    id="resend-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    aria-invalid={!!emailError || undefined}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailError(undefined);
                    }}
                  />
                </Field>
                <Button type="submit" className="w-full">
                  Send a new link
                </Button>
                <Button asChild variant="ghost" className="w-full">
                  <Link href="/login">Back to sign in</Link>
                </Button>
              </form>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
