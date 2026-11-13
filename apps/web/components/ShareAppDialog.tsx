"use client";

import { motion } from "framer-motion";
import { Gift, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ShareButtons } from "@/components/ShareButtons";
import { SITE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

export const SHARE_APP_TEXT =
  "I'm using Calm Coins — a free budgeting app that shows where your money goes and what's safe to spend until payday. No bank login, no ads, not crypto. Try the demo 👉";

/** "Invite a friend": a friendly prefilled message plus the share buttons. */
export function ShareAppDialog({
  open,
  onOpenChange,
  where,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Analytics suffix, e.g. "app_menu" or "app_nudge". */
  where: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite a friend</DialogTitle>
          <DialogDescription>Know someone who&apos;d like to keep more of their money? Send them this:</DialogDescription>
        </DialogHeader>
        <blockquote className="rounded-2xl rounded-tl-sm border border-line bg-surface-2/60 p-3.5 text-sm leading-relaxed text-fg">
          {SHARE_APP_TEXT} <span className="break-all text-accent">{SITE_URL}</span>
        </blockquote>
        <ShareButtons url={SITE_URL} text={SHARE_APP_TEXT} where={where} title="Calm Coins" />
      </DialogContent>
    </Dialog>
  );
}

/** One-off gentle prompt shown after a milestone (finishing the tour, 10th transaction). */
export function ShareNudge({ onShare, onDismiss, className }: { onShare: () => void; onDismiss: () => void; className?: string }) {
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "relative flex flex-col gap-3 rounded-card border border-line bg-surface px-4 py-3 pr-11 text-sm text-fg shadow-card sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <p className="flex items-start gap-2.5">
        <Gift className="mt-0.5 size-4 shrink-0 text-heart" aria-hidden />
        <span>
          <span className="font-medium">Enjoying Calm Coins?</span>{" "}
          <span className="text-fg-2">Share it with a friend — it&apos;s free for them too.</span>
        </span>
      </p>
      <Button size="sm" variant="gold" onClick={onShare} className="shrink-0 self-start sm:self-auto">
        Share it
      </Button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="absolute right-2.5 top-2.5 rounded-lg p-1.5 text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <X className="size-4" />
      </button>
    </motion.div>
  );
}
