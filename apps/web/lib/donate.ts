// Calm Coins is free. Donations keep it running.
// Set NEXT_PUBLIC_DONATE_URL to your Buy Me a Coffee / Ko-fi / GitHub Sponsors / Stripe Payment Link page.

import { Coffee, Pizza, Smartphone, Laptop, type LucideIcon } from "lucide-react";

export const DONATE_URL = process.env.NEXT_PUBLIC_DONATE_URL ?? "";
export const DONATIONS_ENABLED = DONATE_URL.trim().length > 0;

export interface DonationTier {
  id: string;
  icon: LucideIcon;
  title: string;
  blurb: string;
  /** Suggested amount, shown as a hint only — the donation page decides the real amount. */
  amount: string;
}

export const DONATION_TIERS: DonationTier[] = [
  {
    id: "coffee",
    icon: Coffee,
    title: "Buy me a coffee",
    blurb: "Keeps the late-night bug fixing going.",
    amount: "€3",
  },
  {
    id: "pizza",
    icon: Pizza,
    title: "Pizza for the dev",
    blurb: "Fuels a whole new feature, one slice at a time.",
    amount: "€10",
  },
  {
    id: "phone",
    icon: Smartphone,
    title: "Test phone fund",
    blurb: "So Calm Coins gets tested on real phones, not just my old one.",
    amount: "€25",
  },
  {
    id: "laptop",
    icon: Laptop,
    title: "Laptop fund",
    blurb: "Helps retire a very tired laptop that builds every release.",
    amount: "€50",
  },
];

/** What donations pay for — shown so supporters know where the money goes. */
export const DONATION_USES = [
  "Servers and the database that store your budget",
  "The domain, email and backups",
  "Time to build new features and fix bugs",
];
