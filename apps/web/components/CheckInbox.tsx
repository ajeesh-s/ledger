"use client";

/** "Check your inbox" panel with a resend button — used after sign-up, on sign-in and for expired links. */

import * as React from "react";
import { motion } from "framer-motion";
import { MailCheck, RotateCcw } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";

export const VERIFY_CALLBACK_URL = "/email-verified";
const COOLDOWN_SECONDS = 60;

export function CheckInbox({
  email,
  title = "Check your inbox",
  intro,
  onUseDifferentEmail,
  startWithCooldown = true,
  sendOnMount = false,
}: {
  email: string;
  title?: string | undefined;
  intro?: React.ReactNode | undefined;
  onUseDifferentEmail?: (() => void) | undefined;
  /** True right after an email was sent, so "Resend" isn't offered immediately. */
  startWithCooldown?: boolean | undefined;
  /** Send an email as soon as the panel appears (e.g. after asking for a new link). */
  sendOnMount?: boolean | undefined;
}) {
  const [cooldown, setCooldown] = React.useState(startWithCooldown ? COOLDOWN_SECONDS : 0);
  const [sending, setSending] = React.useState(false);
  const [lastSent, setLastSent] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sentOnMount = React.useRef(false);
  React.useEffect(() => {
    if (sendOnMount && !sentOnMount.current) {
      sentOnMount.current = true;
      void resend();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendOnMount]);

  const resend = async () => {
    setSending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({ email, callbackURL: VERIFY_CALLBACK_URL });
      if (error) throw new Error(error.message || "Couldn't send the email.");
      toast.success("Email sent", `We sent a new link to ${email}.`);
      setLastSent(new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }));
      setCooldown(COOLDOWN_SECONDS);
    } catch (err: any) {
      toast.error("Couldn't resend the email", err?.message?.includes("Too many") ? err.message : "Please try again in a minute.");
    } finally {
      setSending(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-line bg-surface p-6 text-center shadow-card"
      role="status"
    >
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-subtle text-primary-subtle-fg"
      >
        <MailCheck className="size-6" />
      </motion.span>
      <h2 className="mt-4 text-lg font-semibold text-fg">{title}</h2>
      <p className="mt-1 text-sm text-fg-2">
        {intro ?? "We sent a confirmation link to"} <span className="break-all font-medium text-fg">{email}</span>. Open it to finish
        setting up your account.
      </p>
      {lastSent && <p className="mt-3 text-xs font-medium text-positive">New link sent at {lastSent}.</p>}
      <p className="mt-3 text-xs text-fg-3">The link works for 24 hours. Can&apos;t find it? Check your spam or promotions folder.</p>

      <div className="mt-5 flex flex-col gap-2">
        <Button variant="outline" onClick={() => void resend()} disabled={sending || cooldown > 0}>
          <RotateCcw className={sending ? "animate-spin" : undefined} />
          {sending ? "Sending…" : cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
        </Button>
        {onUseDifferentEmail && (
          <Button variant="ghost" onClick={onUseDifferentEmail}>
            Use a different email
          </Button>
        )}
      </div>
    </motion.div>
  );
}
