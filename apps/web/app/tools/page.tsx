import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageMain, ToolCta } from "./_components/ToolPage";
import { TOOLS } from "./_components/catalog";

const DESCRIPTION =
  "Free money calculators from Calm Coins: budget by paycheck, the 50/30/20 rule, subscription costs, debt snowball vs avalanche and how much you can safely spend until payday. No sign-up needed.";

export const metadata: Metadata = {
  title: "Free budgeting tools and calculators",
  description: DESCRIPTION,
  alternates: { canonical: "/tools" },
  openGraph: { title: "Free budgeting tools and calculators", description: DESCRIPTION, url: "/tools", type: "website" },
};

export default function ToolsIndexPage() {
  return (
    <PageMain>
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-subtle px-3 py-1 text-xs font-medium text-gold-fg">
          <Calculator className="size-3.5" aria-hidden /> Free, no sign-up
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Free budgeting tools</h1>
        <p className="mt-3 text-base text-fg-2">
          Quick calculators for the money questions that come up between paydays. Everything runs in your browser —
          nothing you type is stored or sent anywhere.
        </p>
      </div>

      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="lift group flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-colors hover:border-line-strong sm:p-6"
            >
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-xl",
                  t.tone === "gold" ? "bg-gold-subtle text-gold-fg" : "bg-primary-subtle text-primary-subtle-fg",
                )}
              >
                <t.icon className="size-5" aria-hidden />
              </span>
              <h2 className="mt-4 text-lg font-semibold tracking-tight text-fg">{t.title}</h2>
              <p className="mt-1.5 flex-1 text-sm text-fg-2">{t.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent">
                Open calculator <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <ToolCta blurb="Calm Coins is a free, payday-to-payday budgeting app. It keeps your safe-to-spend, bills and debt payoff plan up to date — no bank connection needed." />
    </PageMain>
  );
}
