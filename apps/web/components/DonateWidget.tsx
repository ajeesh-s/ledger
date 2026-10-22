"use client";

/**
 * PayPal donation widget (ported from the my-calc project).
 *
 * - Pick a tier or type a custom amount (USD).
 * - With NEXT_PUBLIC_PAYPAL_CLIENT_ID: PayPal Smart Buttons — pay by PayPal or card, in-page.
 *   The PayPal SDK is loaded only here, never on other pages.
 * - Without it (or if the SDK is blocked): a PayPal.me button pre-filled with the amount.
 */

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from "@paypal/react-paypal-js";
import { Check, Copy, ExternalLink, Heart, Lock, RotateCcw } from "lucide-react";
import { DonationTiers } from "@/components/Support";
import { Skeleton } from "@/components/ui/kit";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";
import {
  DONATION_CURRENCY,
  PAYPAL_BUTTONS_ENABLED,
  PAYPAL_CLIENT_ID,
  PAYPAL_ME_LINK,
  formatDonation,
  paypalMeUrl,
} from "@/lib/donate";

const MIN = 1;
const MAX = 10_000;

export function DonateWidget({ initialAmount, className }: { initialAmount?: number | undefined; className?: string | undefined }) {
  const [selected, setSelected] = React.useState<number | null>(initialAmount && initialAmount > 0 ? initialAmount : 10);
  const [custom, setCustom] = React.useState("");
  const [thanks, setThanks] = React.useState<{ name?: string | undefined; amount: number } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const customValue = custom.trim() ? Number(custom) : null;
  const amount = customValue ?? selected ?? 0;
  const valid = Number.isFinite(amount) && amount >= MIN && amount <= MAX;
  // Round to cents so PayPal never sees e.g. 3.333
  const value = Math.round(amount * 100) / 100;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(PAYPAL_ME_LINK);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  if (thanks) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className={cn("rounded-card border border-gold/40 bg-gold-subtle p-8 text-center", className)}
      >
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 14 }}
          className="mx-auto grid size-14 place-items-center rounded-full bg-surface shadow-card"
        >
          <Heart className="heartbeat size-7 fill-heart/30 text-heart" />
        </motion.span>
        <h3 className="mt-4 text-xl font-semibold text-fg">
          Thank you{thanks.name ? `, ${thanks.name}` : ""}!
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-sm text-fg-2">
          Your {formatDonation(thanks.amount)} keeps Calm Coins free for everyone. It genuinely makes a difference.
        </p>
        <button
          type="button"
          onClick={() => setThanks(null)}
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-fg-2 transition-colors hover:bg-surface hover:text-fg"
        >
          <RotateCcw className="size-4" /> Donate again
        </button>
      </motion.div>
    );
  }

  return (
    <div id="donate" className={cn("scroll-mt-24 space-y-5", className)}>
      <DonationTiers
        compact
        selected={customValue === null ? selected : null}
        onSelect={(a) => {
          setSelected(a);
          setCustom("");
        }}
      />

      <div className="grid gap-5 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 md:grid-cols-[1fr_1.1fr] md:items-start">
        <div className="space-y-2">
          <label htmlFor="donate-custom" className="block text-[13px] font-medium text-fg">
            Or choose your own amount
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3">$</span>
            <input
              id="donate-custom"
              type="number"
              inputMode="decimal"
              min={MIN}
              max={MAX}
              step="1"
              placeholder={selected ? String(selected) : "10"}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              aria-invalid={custom.trim() !== "" && !valid}
              className="num h-11 w-full rounded-xl border border-line bg-surface pl-7 pr-14 text-base text-fg shadow-card transition-[border-color,box-shadow] placeholder:text-fg-3 hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-negative"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-fg-3">
              {DONATION_CURRENCY}
            </span>
          </div>
          {custom.trim() !== "" && !valid ? (
            <p className="text-xs text-negative">
              Enter an amount between {formatDonation(MIN)} and {formatDonation(MAX)}.
            </p>
          ) : (
            <p className="text-xs text-fg-3">One-time donation. Nothing is unlocked — it&apos;s a thank-you.</p>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-fg-2">You&apos;re giving</span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={valid ? value : "none"}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="num text-2xl font-semibold tracking-tight text-fg"
              >
                {valid ? formatDonation(value) : "—"}
              </motion.span>
            </AnimatePresence>
          </div>

          {!valid ? (
            <div className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-3">
              Choose an amount to continue.
            </div>
          ) : PAYPAL_BUTTONS_ENABLED ? (
            <PayPalScriptProvider
              options={{
                clientId: PAYPAL_CLIENT_ID,
                currency: DONATION_CURRENCY,
                intent: "capture",
                components: "buttons",
              }}
            >
              <PayPalArea value={value} onPaid={(name) => setThanks({ name, amount: value })} />
            </PayPalScriptProvider>
          ) : (
            <PayPalMeButton value={value} />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-fg-3">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="size-3.5" /> Processed securely by PayPal. We never see your card details.
            </span>
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label="Copy PayPal link"
            >
              {copied ? <Check className="size-3.5 text-positive" /> : <Copy className="size-3.5" />}
              {PAYPAL_ME_LINK.replace(/^https?:\/\//, "")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Smart Buttons with loading skeleton and a PayPal.me fallback if the SDK can't load (e.g. blocked). */
function PayPalArea({ value, onPaid }: { value: number; onPaid: (name?: string) => void }) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();

  if (isRejected) {
    return (
      <div className="space-y-2">
        <p className="text-xs text-fg-3">PayPal checkout couldn&apos;t load here (an ad blocker can cause this).</p>
        <PayPalMeButton value={value} />
      </div>
    );
  }

  return (
    <div className="relative min-h-[110px]">
      {isPending && (
        <div className="absolute inset-0 space-y-2">
          <Skeleton className="h-12 rounded-full" />
          <Skeleton className="h-12 rounded-full" />
        </div>
      )}
      <PayPalButtons
        // Re-create the order whenever the amount changes.
        key={value}
        style={{ layout: "vertical", shape: "pill", color: "gold", label: "donate", height: 48 }}
        createOrder={(_data, actions) =>
          actions.order.create({
            intent: "CAPTURE",
            purchase_units: [
              {
                description: "Donation to Calm Coins",
                amount: { currency_code: DONATION_CURRENCY, value: value.toFixed(2) },
              },
            ],
          })
        }
        onApprove={async (_data, actions) => {
          const details = await actions.order?.capture();
          onPaid(details?.payer?.name?.given_name);
          track("donate_clicked", "paypal_paid");
          toast.success("Donation received", "Thank you for supporting Calm Coins!");
        }}
        onCancel={() => toast.info("Donation cancelled", "No money was taken.")}
        onError={(err) => {
          console.error("PayPal error", err);
          toast.error("PayPal couldn't complete the donation", "Please try again, or use the PayPal.me link.");
        }}
      />
    </div>
  );
}

function PayPalMeButton({ value }: { value: number }) {
  return (
    <a
      onClick={() => track("donate_clicked", "paypal_me")}
      href={paypalMeUrl(value)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gold text-[15px] font-semibold text-[#2a1d05] shadow-card transition-[filter,transform] hover:brightness-105 active:scale-[0.99]"
    >
      Donate {formatDonation(value)} with PayPal
      <ExternalLink className="size-4 opacity-70" />
    </a>
  );
}
