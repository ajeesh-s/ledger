// Every public tool, in one place: the /tools index cards, the footer links and the
// "More free tools" row all read from here.

import type { Route } from "next";
import { CalendarRange, Droplets, PieChart, Repeat, ShieldCheck, TrendingDown, type LucideIcon } from "lucide-react";

export interface ToolInfo {
  href: Route;
  /** Card / link title. */
  title: string;
  /** Short footer label. */
  short: string;
  description: string;
  icon: LucideIcon;
  tone: "primary" | "gold";
}

export const TOOLS: ToolInfo[] = [
  {
    href: "/tools/money-leak-checker",
    title: "Money leak checker",
    short: "Money leaks",
    description:
      "Find out how much you lose every year to coffee, delivery, subscriptions, fees and interest — in 60 seconds, with easy wins to keep more of it.",
    icon: Droplets,
    tone: "gold",
  },
  {
    href: "/tools/paycheck-budget-calculator",
    title: "Budget by paycheck calculator",
    short: "Paycheck budget",
    description:
      "See which bills each paycheck has to cover over the next two months, and what's left to spend from every payday.",
    icon: CalendarRange,
    tone: "primary",
  },
  {
    href: "/tools/50-30-20-budget-calculator",
    title: "50/30/20 budget calculator",
    short: "50/30/20 budget",
    description:
      "Split your take-home pay into needs, wants and savings — then compare the targets with what you actually spend.",
    icon: PieChart,
    tone: "gold",
  },
  {
    href: "/tools/debt-payoff-calculator",
    title: "Debt payoff calculator",
    short: "Debt payoff",
    description:
      "Compare the snowball and avalanche methods side by side. See your debt-free date, total interest and which strategy saves you more.",
    icon: TrendingDown,
    tone: "primary",
  },
  {
    href: "/tools/safe-to-spend-calculator",
    title: "Safe-to-spend calculator",
    short: "Safe to spend",
    description:
      "Work out how much you can spend each day until payday after bills, debt payments and savings are covered.",
    icon: ShieldCheck,
    tone: "gold",
  },
  {
    href: "/tools/subscription-cost-calculator",
    title: "Subscription cost calculator",
    short: "Subscription cost",
    description:
      "Add up what your subscriptions really cost per month, per year and over five years — and what cancelling one would save.",
    icon: Repeat,
    tone: "primary",
  },
];
