// Calm Coins is free. Donations keep it running.
//
// Payments go through PayPal (same setup as the my-calc project):
//   NEXT_PUBLIC_PAYPAL_CLIENT_ID  → PayPal Smart Buttons (card or PayPal, in-page checkout)
//   NEXT_PUBLIC_PAYPAL_ME_LINK    → fallback / direct link (defaults to paypal.me/ajeeshsathyan)
//   NEXT_PUBLIC_DONATE_URL        → optional override for a different donation page (Ko-fi, BMC…)
// All are baked in at build time.

import { Coffee, Pizza, Smartphone, Laptop, type LucideIcon } from "lucide-react";

// Local dev falls back to PayPal's public sandbox client ("test", as in my-calc) so the buttons can be
// tried without real money. Production never does: without a real client ID it uses the PayPal.me link.
export const PAYPAL_CLIENT_ID = (
  process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID ?? (process.env.NODE_ENV === "production" ? "" : "test")
).trim();
export const PAYPAL_ME_LINK = (process.env.NEXT_PUBLIC_PAYPAL_ME_LINK || "https://paypal.me/ajeeshsathyan").replace(/\/+$/, "");
/** Currency for donations. PayPal.me links and Smart Buttons both use it. */
export const DONATION_CURRENCY = "USD";

/** Where plain "Donate" links go: an explicit override, otherwise the PayPal.me page. */
export const DONATE_URL = (process.env.NEXT_PUBLIC_DONATE_URL ?? "").trim() || PAYPAL_ME_LINK;
export const DONATIONS_ENABLED = DONATE_URL.length > 0;
/** Smart Buttons render in-page only when a PayPal client ID is configured. */
export const PAYPAL_BUTTONS_ENABLED = PAYPAL_CLIENT_ID.length > 0;

/** PayPal.me link pre-filled with an amount, e.g. https://paypal.me/name/5USD */
export function paypalMeUrl(amount?: number) {
  return amount && amount > 0 ? `${PAYPAL_ME_LINK}/${amount}${DONATION_CURRENCY}` : PAYPAL_ME_LINK;
}

export interface DonationTier {
  id: string;
  icon: LucideIcon;
  title: string;
  blurb: string;
  /** Suggested amount in DONATION_CURRENCY. */
  amount: number;
}

export const DONATION_TIERS: DonationTier[] = [
  {
    id: "coffee",
    icon: Coffee,
    title: "Buy me a coffee",
    blurb: "Keeps the late-night bug fixing going.",
    amount: 3,
  },
  {
    id: "pizza",
    icon: Pizza,
    title: "Pizza for the dev",
    blurb: "Fuels a whole new feature, one slice at a time.",
    amount: 10,
  },
  {
    id: "phone",
    icon: Smartphone,
    title: "Test phone fund",
    blurb: "So Calm Coins gets tested on real phones, not just my old one.",
    amount: 25,
  },
  {
    id: "laptop",
    icon: Laptop,
    title: "Laptop fund",
    blurb: "Helps retire a very tired laptop that builds every release.",
    amount: 50,
  },
];

export const formatDonation = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: DONATION_CURRENCY, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);

/** What donations pay for — shown so supporters know where the money goes. */
export const DONATION_USES = [
  "Servers and the database that store your budget",
  "The domain, email and backups",
  "Time to build new features and fix bugs",
];
