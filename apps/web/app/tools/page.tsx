import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Calculator, Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageMain, ToolCta } from "./_components/ToolPage";
import { TOOLS } from "./_components/catalog";

const DESCRIPTION =
  "Free money tools from Calm Coins: find where your money leaks in 60 seconds, then budget by paycheck, try the 50/30/20 rule, add up subscriptions, compare debt snowball vs avalanche and see what's safe to spend until payday. No sign-up needed.";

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
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Find where your money leaks</h1>
        <p className="mt-3 text-base text-fg-2">
          Start with the 60-second Money Leak Checker to see what the small stuff costs you each year — and the easy wins
          that keep more of it. Then plan paydays, bills and debts with the other free calculators. Everything runs in your
          browser — nothing you type is stored or sent anywhere.
        </p>
        <Button asChild variant="gold" size="lg" className="mt-5">
          <Link href="/tools/money-leak-checker">
            <Droplets /> Check my money leaks <ArrowRight />
          </Link>
        </Button>
      </div>

      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t, i) => (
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
              <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold tracking-tight text-fg">
                {t.title}
                {i === 0 && (
                  <span className="rounded-full bg-gold-subtle px-2 py-0.5 text-[11px] font-semibold text-gold-fg">Start here</span>
                )}
              </h2>
              <p className="mt-1.5 flex-1 text-sm text-fg-2">{t.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent">
                {i === 0 ? "Check yours in 60 seconds" : "Open calculator"} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <ToolCta blurb="Calm Coins is a free money helper. It shows where your money goes, spots leaks like rising costs and fees, and tells you what's safe to spend until payday — no bank login needed." />
    </PageMain>
  );
}
