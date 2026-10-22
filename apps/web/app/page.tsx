"use client";

import { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Flame,
  LayoutDashboard,
  Lock,
  PenLine,
  PiggyBank,
  Repeat,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Logo, IconTile, ProgressBar, SegmentedControl, RevealOnScroll } from "@/components/ui/kit";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DonateButton, DonationTiers } from "@/components/Support";
import { DemoButton } from "@/components/DemoButton";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

type PreviewTab = "overview" | "budget" | "debt" | "subs";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";

const navLinks = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#why-calm", label: "Why Calm Coins" },
  { href: "#free", label: "It's free" },
  { href: "/tools", label: "Free tools" },
];

const features: { icon: LucideIcon; tone: "primary" | "gold" | "positive" | "info" | "neutral" | "warning"; title: string; body: string; href: Route; cta: string }[] = [
  {
    icon: Calendar,
    tone: "primary",
    title: "Payday-anchored budgeting",
    body: "Plan each cycle around the day you get paid, not an arbitrary calendar month.",
    href: "/budget",
    cta: "Payday cycles",
  },
  {
    icon: Flame,
    tone: "gold",
    title: "Snowball and avalanche payoff",
    body: "Compare quick wins against interest savings side by side, and see your debt-free date.",
    href: "/debts",
    cta: "Debt calculator",
  },
  {
    icon: Repeat,
    tone: "info",
    title: "Commitments and subscriptions",
    body: "Track renewals and fixed bills so they're covered before any discretionary spending.",
    href: "/subscriptions",
    cta: "Subscriptions",
  },
  {
    icon: Zap,
    tone: "neutral",
    title: "Quick log and shortcuts",
    body: "Press N or use inline entry to log income and expenses in a few seconds.",
    href: "/transactions",
    cta: "Transactions",
  },
  {
    icon: ShieldCheck,
    tone: "positive",
    title: "No bank connection needed",
    body: "No aggregators, no shared bank credentials, no broken syncs. Your data stays yours.",
    href: "/login",
    cta: "Privacy",
  },
  {
    icon: TrendingUp,
    tone: "warning",
    title: "Helpful insights",
    body: "Gentle alerts and spending trends that flag overspending before it happens.",
    href: "/insights",
    cta: "Insights",
  },
];

const steps = [
  {
    icon: Calendar,
    title: "Set your payday",
    body: "Tell Calm Coins when you're paid and how much comes in. Every cycle starts there.",
  },
  {
    icon: PiggyBank,
    title: "Give every euro a job",
    body: "Split income into envelopes for bills, debt and everyday spending.",
  },
  {
    icon: PenLine,
    title: "Log as you go",
    body: "Add spending in seconds and always know what's safe to spend until next payday.",
  },
];

const faqs = [
  {
    q: "Do I need to connect my bank?",
    a: "No. Calm Coins works without bank connections. You log transactions yourself, which keeps your credentials private and your budget intentional.",
  },
  {
    q: "What does payday-anchored mean?",
    a: "Your budget cycle runs from one payday to the next, so your envelopes match the money you actually have.",
  },
  {
    q: "Can I use more than one currency?",
    a: "Yes. Amounts are stored as exact integers per currency, and you can pick from 150+ currencies.",
  },
  {
    q: "Is it really free?",
    a: "Yes — every feature, for everyone. There are no paid plans, no ads and no data selling. If Calm Coins helps you, you can buy me a coffee to keep it running.",
  },
  {
    q: "How do you keep the lights on?",
    a: "Donations. They pay for servers, the domain and time to build new features. Donating is optional and doesn't unlock anything.",
  },
];

/** Tells search engines this is a free web app (eligible for rich results). */
const APP_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Any (web browser)",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("overview");

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_JSON_LD) }} />
      {/* ── Nav ───────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className={cn(container, "flex h-16 items-center justify-between gap-3")}>
          <Link href="/" aria-label="Calm Coins home" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Sections">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle compact />
            <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 sm:px-3">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild className="h-9">
              <Link href="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <RevealOnScroll />
        {/* ── Hero ────────────────────────────────────────────────── */}
        <section className={cn(container, "grid gap-12 pb-16 pt-12 sm:pt-16 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-14 lg:pb-24 lg:pt-20")}>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-center lg:text-left"
          >
            <Badge variant="gold" className="px-3 py-1">
              <ShieldCheck />
              No bank connection needed
            </Badge>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-fg sm:text-5xl lg:text-[56px]">
              Budget from payday to payday, <span className="text-accent">calmly.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base text-fg-2 sm:text-lg lg:mx-0">
              Calm Coins anchors your budget to the day you get paid, so you always know what&apos;s safe to spend. Envelopes,
              debt payoff and subscriptions in one quiet place.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Button size="lg" asChild>
                <Link href="/signup">
                  Start budgeting free
                  <ArrowRight />
                </Link>
              </Button>
              <DemoButton size="lg" variant="outline" />
            </div>
            <p className="mt-3 text-[13px] text-fg-3">
              No sign-up needed: explore a demo with sample data. It&apos;s deleted after 24 hours.
            </p>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-fg-2 lg:justify-start">
              {["No credit card required", "Multi-currency", "Private by design"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-positive" />
                  {t}
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Interactive product preview */}
          <motion.div
            id="demo"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="scroll-mt-24"
          >
            <div className="rounded-[28px] border border-line bg-surface-2 p-2 shadow-overlay sm:p-3">
              <div className="rounded-[22px] border border-line bg-surface p-4 sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-fg-2">
                    <LayoutDashboard className="size-4 text-accent" />
                    Preview
                  </div>
                  <SegmentedControl<PreviewTab>
                    size="sm"
                    layoutId="landing-preview"
                    value={activeTab}
                    onChange={setActiveTab}
                    options={[
                      { value: "overview", label: "Overview" },
                      { value: "budget", label: "Budget" },
                      { value: "debt", label: "Debts" },
                      { value: "subs", label: "Subscriptions" },
                    ]}
                  />
                </div>

                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="min-h-[340px]"
                >
                  {activeTab === "overview" && <OverviewPreview />}
                  {activeTab === "budget" && <BudgetPreview />}
                  {activeTab === "debt" && <DebtPreview />}
                  {activeTab === "subs" && <SubsPreview />}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ── Features ────────────────────────────────────────────── */}
        <section id="features" className="scroll-mt-16 border-y border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Features"
              title="Everything you need, nothing you don't"
              body="Simple tools to plan your cashflow with confidence, without handing over your bank login."
            />
            <div className="reveal mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {features.map((f) => (
                <div
                  key={f.title}
                  className="group flex flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-colors hover:border-line-strong sm:p-6"
                >
                  <IconTile icon={f.icon} tone={f.tone} className="size-10" />
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-fg">{f.title}</h3>
                  <p className="mt-1.5 flex-1 text-sm text-fg-2">{f.body}</p>
                  <Link
                    href={f.href}
                    className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
                  >
                    {f.cta}
                    <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ────────────────────────────────────────── */}
        <section id="how-it-works" className="scroll-mt-16 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro eyebrow="How it works" title="Three steps to a calmer month" />
            <ol className="reveal mt-12 grid gap-4 md:grid-cols-3 md:gap-6">
              {steps.map((s, i) => (
                <li key={s.title} className="relative rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="num grid size-8 place-items-center rounded-full bg-primary text-[13px] font-semibold text-on-primary">
                      {i + 1}
                    </span>
                    <s.icon className="size-5 text-fg-3" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-fg">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-fg-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Comparison ──────────────────────────────────────────── */}
        <section id="why-calm" className="scroll-mt-16 border-y border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Why Calm Coins"
              title="A better fit than spreadsheets or bank-sync apps"
              body="See how Calm Coins compares to traditional spreadsheets and bank-syncing apps."
            />
            <div className="reveal mt-12 grid gap-4 md:grid-cols-3 md:items-stretch lg:gap-5">
              <CompareCard
                label="Traditional method"
                title="Manual spreadsheets"
                items={[
                  "Broken formulas and manual entry errors",
                  "No payday cycle anchoring",
                  "Clunky and frustrating on mobile",
                ]}
              />
              <CompareCard
                label="Bank-sync apps"
                title="Bank scraping apps"
                items={[
                  "Frequent bank login disconnections",
                  "High subscription costs ($15+/mo)",
                  "Credentials stored with third parties",
                ]}
              />
              <div className="relative flex flex-col rounded-card border-2 border-primary bg-surface p-5 shadow-raised sm:p-6">
                <Badge className="absolute -top-3 right-5 bg-primary text-on-primary">Recommended</Badge>
                <span className="eyebrow !text-accent">Calm Coins</span>
                <h3 className="mt-1 text-lg font-semibold tracking-tight text-fg">Payday-first budgeting</h3>
                <ul className="mt-4 space-y-3 text-sm text-fg">
                  {[
                    "Payday-anchored, zero-based envelope budget",
                    "Private: no bank login scraping",
                    "Exact integer multi-currency maths",
                    "Debt snowball vs avalanche, side by side",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-positive-subtle text-positive">
                        <Check className="size-3.5" />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ── Free forever + support ─────────────────────────────── */}
        <section id="free" className="scroll-mt-16 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Pricing? None."
              title="Free forever. Every feature."
              body="No paid plans, no ads, no selling your data. Calm Coins runs on coffee — donated by people who find it useful."
            />
            <div className="reveal mx-auto mt-12 grid max-w-5xl gap-4 lg:grid-cols-[1fr_1.4fr] lg:gap-6">
              <div className="flex flex-col rounded-card border-2 border-accent/40 bg-surface p-6 shadow-raised sm:p-8">
                <Badge variant="positive" className="self-start">For everyone</Badge>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="num text-5xl font-semibold tracking-tight text-fg">€0</span>
                  <span className="text-sm text-fg-3">forever</span>
                </div>
                <ul className="mt-6 space-y-2.5">
                  {[
                    "Payday-anchored budgeting and envelopes",
                    "Debt snowball and avalanche planner",
                    "Subscriptions and recurring bills",
                    "Spending insights",
                    "150+ currencies",
                    "Light and dark mode, on any device",
                  ].map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-fg">
                      <Check className="mt-0.5 size-4 shrink-0 text-positive" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button asChild size="lg" className="mt-8">
                  <Link href="/signup">
                    Start budgeting free <ArrowRight />
                  </Link>
                </Button>
              </div>

              <div id="support" className="scroll-mt-16 flex flex-col gap-4 rounded-card border border-line bg-surface-2/60 p-6 sm:p-8">
                <div>
                  <p className="text-[15px] font-semibold text-fg">Like it? Fuel the dev.</p>
                  <p className="mt-1 text-sm text-fg-2">
                    Totally optional, and it doesn&apos;t unlock anything — everyone gets the same app. Pay securely with
                    PayPal or a card.
                  </p>
                </div>
                <DonationTiers className="sm:grid-cols-2 lg:grid-cols-2" />
                <DonateButton className="self-start">Buy me a coffee</DonateButton>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────── */}
        <section className="border-t border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={cn(container, "max-w-3xl")}>
            <SectionIntro eyebrow="FAQ" title="Questions, answered" />
            <div className="mt-10 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
              {faqs.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium text-fg transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ChevronRight className="size-4 shrink-0 text-fg-3 transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="px-5 pb-4 text-sm text-fg-2">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Closing CTA ─────────────────────────────────────────── */}
        <section className={cn(container, "reveal py-16 sm:py-24")}>
          <div className="hero-surface relative overflow-hidden rounded-3xl px-6 py-12 text-center shadow-raised sm:px-12 sm:py-16">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Take control of your cashflow today</h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-white/75">
              Plan from payday to payday, with exact numbers and no bank connection.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" variant="gold" asChild>
                <Link href="/signup">
                  Create free account
                  <ArrowRight />
                </Link>
              </Button>
              <DemoButton
                size="lg"
                variant="ghost"
                className="text-white ring-1 ring-white/25 hover:bg-white/10 hover:text-white"
              />
            </div>
            <p className="mt-4 text-[13px] text-white/70">
              The demo needs no sign-up. Already have an account?{" "}
              <Link href="/login" className="font-medium text-white underline underline-offset-4 hover:text-gold">
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-line bg-surface">
        <div className={cn(container, "flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between")}>
          <div className="max-w-xs">
            <Logo />
            <p className="mt-3 text-[13px] text-fg-2">Calm, payday-anchored budgeting. No bank connection needed.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-[13px] sm:grid-cols-3">
            {(
              [
                ["/login", "Sign in"],
                ["/signup", "Create account"],
                ["/tools", "Free tools"],
                ["/tools/debt-payoff-calculator", "Debt payoff calculator"],
                ["/tools/safe-to-spend-calculator", "Safe-to-spend calculator"],
                ["/donate", "Donate"],
                ["/privacy", "Privacy"],
                ["/terms", "Terms"],
              ] as [Route, string][]
            ).map(([href, label]) => (
              <Link key={href} href={href} className="py-1 text-fg-2 transition-colors hover:text-fg">
                {label}
              </Link>
            ))}
          </div>
        </div>
        <div className="border-t border-line">
          <p className={cn(container, "py-5 text-xs text-fg-3")}>
            © {new Date().getFullYear()} Calm Coins. Free forever, powered by coffee.
          </p>
        </div>
      </footer>
    </div>
  );
}

/* ── Sections ─────────────────────────────────────────────────────────── */

function SectionIntro({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string | undefined }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="eyebrow !text-accent">{eyebrow}</span>
      <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-fg sm:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-base text-fg-2">{body}</p>}
    </div>
  );
}

function CompareCard({ label, title, items }: { label: string; title: string; items: string[] }) {
  return (
    <div className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
      <span className="eyebrow">{label}</span>
      <h3 className="mt-1 text-lg font-semibold tracking-tight text-fg">{title}</h3>
      <ul className="mt-4 space-y-3 text-sm text-fg-2">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-2.5">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-2 text-fg-3">
              <X className="size-3.5" />
            </span>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PreviewRow({
  icon,
  tone,
  title,
  sub,
  amount,
  amountClass,
}: {
  icon: LucideIcon;
  tone: "primary" | "gold" | "positive" | "negative" | "info" | "neutral" | "warning";
  title: string;
  sub: string;
  amount: string;
  amountClass?: string | undefined;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <IconTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg">{title}</p>
        <p className="truncate text-xs text-fg-3">{sub}</p>
      </div>
      <span className={cn("num text-sm font-medium text-fg", amountClass)}>{amount}</span>
    </div>
  );
}

function PreviewLink({ href, children }: { href: Route; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
      {children}
      <ChevronRight className="size-3.5" />
    </Link>
  );
}

function OverviewPreview() {
  return (
    <div className="space-y-3">
      <div className="hero-surface relative overflow-hidden rounded-2xl p-5 shadow-raised">
        <div className="flex items-center gap-2 text-[13px] font-medium text-white/75">
          <ShieldCheck className="size-4" />
          Safe to spend this cycle
        </div>
        <p className="num mt-1.5 text-[40px] font-semibold leading-none tracking-tight">€1,450.00</p>
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10">
          <span className="bg-[#ff9a9f]" style={{ width: "24%" }} />
          <span className="bg-[#e3c67f]" style={{ width: "34%" }} />
          <span className="bg-white" style={{ width: "42%" }} />
        </div>
        <p className="mt-2.5 text-xs text-white/70">12 days until payday · after debt reserves and envelopes</p>
      </div>
      <div className="divide-y divide-line rounded-2xl border border-line px-4">
        <PreviewRow icon={Wallet} tone="positive" title="Payday income" sub="Monthly, on the 25th" amount="+€3,500.00" amountClass="text-positive" />
        <PreviewRow icon={Flame} tone="warning" title="Debt payoff reserve" sub="Snowball target" amount="€850.00" />
        <PreviewRow icon={TrendingUp} tone="info" title="Spending pace" sub="18% lower than last cycle" amount="On track" amountClass="text-positive" />
      </div>
      <div className="text-right">
        <PreviewLink href="/dashboard">Open dashboard</PreviewLink>
      </div>
    </div>
  );
}

function BudgetPreview() {
  const envelopes = [
    { name: "Rent and housing", spent: "€1,200.00", total: "€1,200.00", pct: 100, color: "var(--chart-1)" },
    { name: "Groceries", spent: "€320.00", total: "€500.00", pct: 64, color: "var(--chart-3)" },
    { name: "Leisure", spent: "€180.00", total: "€350.00", pct: 51, color: "var(--chart-2)" },
    { name: "Transport", spent: "€62.00", total: "€120.00", pct: 52, color: "var(--chart-4)" },
  ];
  return (
    <div className="space-y-3">
      <p className="text-[13px] font-medium text-fg-2">Envelopes this payday cycle</p>
      <div className="space-y-2">
        {envelopes.map((e) => (
          <div key={e.name} className="rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-fg">
                <span className="size-2 rounded-full" style={{ backgroundColor: e.color }} />
                {e.name}
              </span>
              <span className="num text-[13px] text-fg-2">
                {e.spent} <span className="text-fg-3">/ {e.total}</span>
              </span>
            </div>
            <ProgressBar value={e.pct} className="mt-2.5" />
          </div>
        ))}
      </div>
      <div className="text-right">
        <PreviewLink href="/budget">Manage envelopes</PreviewLink>
      </div>
    </div>
  );
}

function DebtPreview() {
  return (
    <div className="space-y-3">
      <div className="flex flex-col justify-between gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs text-fg-3">Strategy</p>
          <p className="text-[15px] font-semibold text-fg">Snowball (quick wins first)</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-fg-3">Debt-free by</p>
          <p className="text-[15px] font-semibold text-positive">March 2027</p>
        </div>
      </div>
      <div className="divide-y divide-line rounded-2xl border border-line px-4">
        <PreviewRow icon={Flame} tone="negative" title="Credit card" sub="Target · €150/mo" amount="€1,200" />
        <PreviewRow icon={Wallet} tone="neutral" title="Car loan" sub="Minimum · €210/mo" amount="€6,480" />
      </div>
      <div className="space-y-1.5 rounded-2xl border border-line p-4">
        <div className="flex justify-between text-[13px]">
          <span className="text-fg-2">Paid off so far</span>
          <span className="num font-medium text-fg">38%</span>
        </div>
        <ProgressBar value={38} tone="positive" />
      </div>
      <div className="text-right">
        <PreviewLink href="/debts">Open snowball calculator</PreviewLink>
      </div>
    </div>
  );
}

function SubsPreview() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-surface-2 p-4">
        <div>
          <p className="text-xs text-fg-3">Monthly commitments</p>
          <p className="num text-[22px] font-semibold tracking-tight text-fg">€44.97</p>
        </div>
        <Badge variant="info">
          <Repeat />3 active
        </Badge>
      </div>
      <div className="divide-y divide-line rounded-2xl border border-line px-4">
        <PreviewRow icon={Repeat} tone="primary" title="Netflix Premium" sub="Renews on the 3rd" amount="€17.99/mo" />
        <PreviewRow icon={Repeat} tone="positive" title="Spotify Family" sub="Renews on the 14th" amount="€14.99/mo" />
        <PreviewRow icon={Lock} tone="gold" title="Password manager" sub="Renews on the 20th" amount="€11.99/mo" />
      </div>
      <div className="text-right">
        <PreviewLink href="/subscriptions">View subscriptions</PreviewLink>
      </div>
    </div>
  );
}
