"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type ShareChannel = "whatsapp" | "copy" | "native" | "x" | "facebook" | "linkedin";

export interface ShareButtonsProps {
  /** Absolute link being shared. */
  url: string;
  /** Message shown before the link (no URL in it — the link is appended). */
  text: string;
  /** Short analytics suffix for where the buttons live, e.g. "debt_tool". Never user data. */
  where: string;
  /** Title for the native share sheet. */
  title?: string;
  /** Show the small X / Facebook / LinkedIn icons. Default true. */
  socials?: boolean;
  className?: string;
}

/** Builds the share link for a channel. The message always ends with the URL. */
export function shareHref(channel: "whatsapp" | "x" | "facebook" | "linkedin", url: string, text: string): string {
  const u = encodeURIComponent(url);
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
    case "x":
      return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${u}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
  }
}

const noopSubscribe = () => () => {};
/** True only after hydration, in browsers with the Web Share API (mostly phones). */
function useCanNativeShare(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false,
  );
}

/**
 * WhatsApp first (big and green), then copy link, the native share sheet where supported,
 * and small icon links for X, Facebook and LinkedIn.
 */
export function ShareButtons({ url, text, where, title = "Calm Coins", socials = true, className }: ShareButtonsProps) {
  const canShare = useCanNativeShare();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const record = (channel: ShareChannel) => track("share_clicked", `${channel}_${where}`.slice(0, 40));

  const copy = async () => {
    record("copy");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
      toast.success("Link copied", "Paste it into a chat or message.");
    } catch {
      toast.error("Couldn't copy the link", url);
    }
  };

  const nativeShare = async () => {
    record("native");
    try {
      await navigator.share({ title, text, url });
    } catch {
      // Dismissed the share sheet — nothing to do.
    }
  };

  const iconLink = "grid size-10 place-items-center rounded-xl border border-line bg-surface text-fg-2 shadow-card transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <a
        href={shareHref("whatsapp", url, text)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => record("whatsapp")}
        className="inline-flex h-11 flex-1 basis-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-[15px] font-semibold text-[#0b2e17] shadow-card transition-[filter,transform] hover:brightness-105 active:scale-[0.98] sm:flex-none sm:basis-auto"
      >
        <WhatsAppIcon className="size-5" />
        Share on WhatsApp
      </a>
      <Button type="button" variant="outline" className="h-11 flex-1 sm:flex-none" onClick={copy} aria-live="polite">
        {copied ? <Check className="text-positive" /> : <Link2 />}
        {copied ? "Copied" : "Copy link"}
      </Button>
      {canShare && (
        <Button type="button" variant="outline" className="h-11 flex-1 sm:flex-none" onClick={nativeShare}>
          <Share2 /> More…
        </Button>
      )}
      {socials && (
        <div className="flex items-center gap-2">
          <a href={shareHref("x", url, text)} target="_blank" rel="noopener noreferrer" onClick={() => record("x")} className={iconLink} aria-label="Share on X" title="Share on X">
            <XIcon className="size-4" />
          </a>
          <a href={shareHref("facebook", url, text)} target="_blank" rel="noopener noreferrer" onClick={() => record("facebook")} className={iconLink} aria-label="Share on Facebook" title="Share on Facebook">
            <FacebookIcon className="size-4" />
          </a>
          <a href={shareHref("linkedin", url, text)} target="_blank" rel="noopener noreferrer" onClick={() => record("linkedin")} className={iconLink} aria-label="Share on LinkedIn" title="Share on LinkedIn">
            <LinkedInIcon className="size-4" />
          </a>
        </div>
      )}
    </div>
  );
}

/* Brand marks (lucide no longer ships brand icons). */

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Zm-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88Zm8.41-18.3A11.81 11.81 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.94L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41Z" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}
