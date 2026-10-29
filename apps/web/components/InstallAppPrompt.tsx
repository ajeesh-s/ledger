"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { LogoMark } from "@/components/ui/kit";
import { fetchApi } from "@/lib/api";
import { track } from "@/lib/analytics";
import { neverAskInstall, recordVisitAndCheck, snoozeInstallPrompt, useInstallApp } from "@/lib/install-app";
import { cn } from "@/lib/utils";

/** Shown if nothing else got the card on screen first (a navigation within the session also does). */
const SESSION_DELAY_MS = 20_000;

/** Any modal on screen — the product tour, Quick Log, Radix dialogs — means "wait". */
function overlayIsOpen() {
  return Boolean(
    document.querySelector('[aria-modal="true"], [role="dialog"][data-state="open"], [role="alertdialog"]')
  );
}

/** iOS steps: "Tap Share, then Add to Home Screen". */
function IosSteps({ className }: { className?: string }) {
  return (
    <ol className={cn("space-y-1.5 text-[13px] text-fg-2", className)}>
      <li className="flex items-center gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-subtle text-[11px] font-semibold text-primary-subtle-fg">
          1
        </span>
        <span>
          Tap <Share aria-label="Share" className="inline size-4 -translate-y-px text-accent" /> <b className="font-medium text-fg">Share</b>{" "}
          in Safari
        </span>
      </li>
      <li className="flex items-center gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-subtle text-[11px] font-semibold text-primary-subtle-fg">
          2
        </span>
        <span>
          Choose <SquarePlus aria-hidden className="inline size-4 -translate-y-px text-accent" />{" "}
          <b className="font-medium text-fg">Add to Home Screen</b>
        </span>
      </li>
    </ol>
  );
}

/**
 * Friendly, dismissible "Add Calm Coins to your home screen" card for the signed-in app.
 * Appears only from the second separate day of use, never in the installed app, never over a modal
 * or the product tour, and never for demo visitors. "Not now" hides it for 30 days.
 */
export function InstallAppPrompt() {
  const { mode, platform, promptInstall } = useInstallApp();
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const [eligible, setEligible] = useState(false);
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [isRealUser, setIsRealUser] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [firstPath] = useState(pathname);
  const shownRef = useRef(false);

  // Count today's visit; decide once per mount whether we may ask at all (storage is browser-only).
  useEffect(() => {
    const t = setTimeout(() => setEligible(recordVisitAndCheck()), 0);
    return () => clearTimeout(t);
  }, []);

  // Never on the very first screen of a session: wait for a navigation or a little while.
  const sessionReady = delayElapsed || pathname !== firstPath;
  useEffect(() => {
    if (!eligible || !mode) return;
    const t = setTimeout(() => setDelayElapsed(true), SESSION_DELAY_MS);
    return () => clearTimeout(t);
  }, [eligible, mode]);

  // Demo accounts disappear after 24 hours — don't ask them to install.
  useEffect(() => {
    if (!eligible || !mode || !sessionReady || isRealUser) return;
    let cancelled = false;
    fetchApi<{ data?: { isDemo?: boolean } }>("/v1/users/me")
      .then((res) => {
        if (!cancelled && res.data && !res.data.isDemo) setIsRealUser(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [eligible, mode, sessionReady, isRealUser]);

  // Step aside whenever a modal or the product tour is open.
  useEffect(() => {
    if (!eligible || !mode) return;
    const check = () => setOverlayOpen(overlayIsOpen());
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-modal", "data-state", "role"],
    });
    return () => observer.disconnect();
  }, [eligible, mode]);

  const visible = Boolean(mode) && eligible && sessionReady && isRealUser && !overlayOpen && !closed;
  const label = mode === "ios" ? "ios" : platform;

  useEffect(() => {
    if (visible && !shownRef.current) {
      shownRef.current = true;
      track("install_prompt_shown", label);
    }
  }, [visible, label]);

  const notNow = () => {
    snoozeInstallPrompt();
    setClosed(true);
  };
  const never = () => {
    neverAskInstall();
    setClosed(true);
  };
  const install = async () => {
    setInstalling(true);
    const outcome = await promptInstall();
    setInstalling(false);
    // Accepted → `appinstalled` records it; dismissed → treat as "not now".
    if (outcome === "dismissed") snoozeInstallPrompt();
    setClosed(true);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="install-app"
          role="region"
          aria-label="Install Calm Coins"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.25, ease: "easeOut" }}
          // Sits just above the mobile tab bar (4rem + the raised + button); bottom-right on desktop.
          className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[45] mx-auto max-w-md lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[22rem]"
        >
          <Card className="relative p-4 shadow-raised sm:p-4">
            <button
              type="button"
              onClick={notNow}
              aria-label="Not now"
              className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <X className="size-4" />
            </button>
            <div className="flex gap-3 pr-6">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-on-primary shadow-card">
                <LogoMark className="size-6" />
              </div>
              <div className="min-w-0">
                <CardTitle>Add Calm Coins to your home screen</CardTitle>
                <CardDescription>Open it in one tap, like an app — a quick daily check-in keeps payday calm.</CardDescription>
              </div>
            </div>

            {mode === "ios" ? (
              <>
                <IosSteps className="mt-3 rounded-xl bg-surface-2 p-3" />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <Button variant="ghost" size="sm" onClick={never}>
                    Don&apos;t ask again
                  </Button>
                  <Button variant="outline" size="sm" onClick={notNow}>
                    <Check /> Got it
                  </Button>
                </div>
              </>
            ) : (
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={never}>
                  Don&apos;t ask again
                </Button>
                <Button size="sm" onClick={install} disabled={installing}>
                  <SquarePlus /> Install
                </Button>
              </div>
            )}
          </Card>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** Settings card: "Install the app", always available (also after "Don't ask again"). */
export function InstallAppSettingsCard({ id, className }: { id?: string; className?: string }) {
  const { ready, standalone, installed, mode, promptInstall } = useInstallApp();
  const [installing, setInstalling] = useState(false);

  if (!ready) return null;

  let body: React.ReactNode;
  if (standalone || installed) {
    body = (
      <p className="flex items-center gap-2 text-[13px] text-fg-2">
        <Check className="size-4 text-positive" /> You&apos;re using the installed app. Nice!
      </p>
    );
  } else if (mode === "prompt") {
    body = (
      <Button
        size="sm"
        disabled={installing}
        onClick={async () => {
          setInstalling(true);
          await promptInstall();
          setInstalling(false);
        }}
      >
        <SquarePlus /> Install Calm Coins
      </Button>
    );
  } else if (mode === "ios") {
    body = <IosSteps />;
  } else {
    body = (
      <p className="text-[13px] text-fg-2">
        Open Calm Coins in Safari on iPhone or iPad, or in Chrome or Edge on Android and desktop, then add it to
        your home screen from the browser menu.
      </p>
    );
  }

  return (
    <Card id={id} className={className}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <CardTitle>Install the app</CardTitle>
          <CardDescription>Put Calm Coins on your home screen and open it in one tap — no app store needed.</CardDescription>
        </div>
        <div className="min-w-0 sm:max-w-xs sm:shrink-0">{body}</div>
      </div>
    </Card>
  );
}
