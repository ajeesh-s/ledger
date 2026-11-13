"use client";

import { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  BellRing,
  CalendarClock,
  Check,
  ChevronRight,
  Coffee,
  CreditCard,
  Download,
  Flame,
  HeartHandshake,
  Landmark,
  LayoutDashboard,
  Lock,
  Percent,
  PenLine,
  PieChart,
  Repeat,
  Search,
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

type PreviewTab = "overview" | "leaks" | "budget" | "debt" | "subs";
type Tone = "primary" | "gold" | "positive" | "negative" | "info" | "neutral" | "warning";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";

/** Public, no-sign-up quiz that estimates your money leaks. */
const LEAK_CHECKER = "/tools/money-leak-checker" as Route;

const navLinks = [
  { href: "#money-leaks", label: "Money leaks" },
  { href: "#features", label: "Features" },
  { href: "#trust", label: "Is it safe?" },
  { href: "#faq", label: "FAQ" },
  { href: "/tools", label: "Free tools" },
];

const trustBadges = ["No bank login", "No card details", "No ads", "Free forever"];

const leaks: { icon: LucideIcon; tone: Tone; title: string; example: string; fix: string }[] = [
  {
    icon: Repeat,
    tone: "primary",
    title: "Forgotten subscriptions",
    example: "The free trial that quietly became €9.99 a month. The app you haven't opened since spring.",
    fix: "The subscriptions tracker lists every repeat payment and what it costs you in a year.",
  },
  {
    icon: Coffee,
    tone: "gold",
    title: "Small buys that add up",
    example: "A €4 coffee, a €3 snack, a €6 delivery fee. Nothing on its own — over €100 a month together.",
    fix: "Log in seconds, and Calm Coins shows how much the small stuff adds up to.",
  },
  {
    icon: Percent,
    tone: "negative",
    title: "Fees and card interest",
    example: "Overdraft fees, late fees and card interest you pay without really noticing.",
    fix: "See fees and interest added up, and plan your debts so you pay less interest.",
  },
  {
    icon: TrendingUp,
    tone: "warning",
    title: "Spending that creeps up",
    example: "Groceries, takeaways and rides cost a little more each month, and it's hard to see.",
    fix: "Each category is compared with your last pay cycle, so rising costs stand out.",
  },
];

const features: { icon: LucideIcon; tone: Tone; title: string; body: string; href?: Route; cta?: string }[] = [
  {
    icon: Wallet,
    tone: "primary",
    title: "Know what you can spend today",
    body: "One clear number: what's left to spend each day until payday, after bills, debt payments and budgets.",
    href: "/tools/safe-to-spend-calculator",
    cta: "Safe-to-spend calculator",
  },
  {
    icon: BellRing,
    tone: "warning",
    title: "Stop overspending before it happens",
    body: "Give each pay cycle a simple budget. Get a heads-up when a budget runs over or money is running low.",
    href: "/tools/paycheck-budget-calculator",
    cta: "Paycheck budget calculator",
  },
  {
    icon: Flame,
    tone: "gold",
    title: "Pay off debt faster",
    body: "Compare snowball and avalanche plans. See your debt-free date and how much interest you save.",
    href: "/tools/debt-payoff-calculator",
    cta: "Debt payoff calculator",
  },
  {
    icon: CalendarClock,
    tone: "info",
    title: "Plan for bills before payday",
    body: "See upcoming bills and subscriptions before they land, so they're covered before you spend.",
    href: "/tools/subscription-cost-calculator",
    cta: "Subscription cost calculator",
  },
  {
    icon: PieChart,
    tone: "positive",
    title: "See where your money goes",
    body: "208 ready-made categories and a clear breakdown, so you can see exactly what each month went on.",
  },
  {
    icon: Zap,
    tone: "neutral",
    title: "Add spending in seconds",
    body: "Quick Log on the go, or import your bank's CSV statement (no bank login) with categories suggested for you.",
  },
];

const steps = [
  {
    icon: CalendarClock,
    title: "Add your payday and bills",
    body: "Tell Calm Coins when you get paid and what has to be paid. It takes a few minutes.",
  },
  {
    icon: PenLine,
    title: "Log or import your spending",
    body: "Add a purchase in seconds, or upload a statement file from your bank. No bank login needed.",
  },
  {
    icon: Search,
    title: "Spot leaks, spend with confidence",
    body: "See where your money goes, what's creeping up, and what's safe to spend until payday.",
  },
];

const trustPoints: { icon: LucideIcon; title: string; body: React.ReactNode }[] = [
  {
    icon: BadgeCheck,
    title: "A budgeting app, nothing else",
    body: "Calm Coins helps you plan and track your own money. The name is about feeling calm about everyday money — there is no coin, token or trading.",
  },
  {
    icon: Lock,
    title: "Never asks for bank logins or card details",
    body: "You type in your spending or upload a statement file. We never connect to your bank.",
  },
  {
    icon: Landmark,
    title: "Never holds or moves your money",
    body: "Calm Coins can't make payments, transfers or investments. Your money stays in your own bank.",
  },
  {
    icon: Ban,
    title: "No ads. No data selling.",
    body: "Your numbers are never sold, shared for marketing or used to show you ads.",
  },
  {
    icon: HeartHandshake,
    title: "Free forever",
    body: "Every feature is free for everyone. Donations are optional and don't unlock anything.",
  },
  {
    icon: Download,
    title: "Your data, your call",
    body: (
      <>
        Ask for a copy of your data or have it deleted at any time. Read our{" "}
        <Link href="/privacy" className="font-medium text-accent underline underline-offset-2 hover:text-fg">
          privacy policy
        </Link>
        .
      </>
    ),
  },
];

const faqs = [
  {
    q: "Is Calm Coins a cryptocurrency?",
    a: "No. Calm Coins is a free budgeting app, not a crypto coin, token or investment. The name is about feeling calm about your everyday money. There's nothing to buy, trade or mine.",
  },
  {
    q: "Is it really free? How do you make money?",
    a: "Yes, every feature is free for everyone, with no paid plans, no ads and no data selling. Calm Coins is built by an independent developer and kept running by optional donations, which don't unlock anything.",
  },
  {
    q: "Do I need to connect my bank?",
    a: "No. Calm Coins never asks for your bank login or card details. You add spending yourself in a few seconds, or upload a CSV statement file you download from your bank.",
  },
  {
    q: "Is my data safe?",
    a: "Calm Coins never holds or moves money, and it never sees your bank login. Your budget data is only used to run the app for you — never for ads or sold to anyone. You can ask for a copy of your data or have it deleted at any time.",
  },
  {
    q: "What is safe-to-spend?",
    a: "It's how much you can spend each day until your next payday, after your bills, debt payments and budgets are set aside. Spend within it and the important things stay covered.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. Calm Coins works in any browser on your phone, tablet or computer, and you can add it to your home screen so it opens like an app. Light and dark mode included.",
  },
  {
    q: "Which currencies can I use?",
    a: "More than 150 currencies, and you can use more than one. Amounts are kept exact, to the cent.",
  },
  {
    q: "How is it different from YNAB or a spreadsheet?",
    a: "Like YNAB, Calm Coins helps you give your money a plan — but it's free and never needs your bank login. Unlike a spreadsheet, there are no formulas to fix: it works out your safe-to-spend, flags rising spending and forgotten subscriptions, and plans your debt payoff for you.",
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
  featureList: [
    "See where your money goes by category",
    "Spot money leaks: rising spending, small purchases, fees and forgotten subscriptions",
    "Safe-to-spend per day until payday",
    "Budget for each pay cycle with overspending warnings",
    "Subscriptions and upcoming bills",
    "Debt payoff planner (snowball and avalanche)",
    "Bank statement CSV import without a bank login",
    "150+ currencies",
  ],
};

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("leaks");

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_JSON_LD) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }} />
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
              <Link href="/signup">Start free</Link>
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
              <HeartHandshake />
              Your free personal money helper
            </Badge>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-balance text-fg sm:text-5xl lg:text-[56px]">
              Find where your money leaks. <span className="text-accent">Keep more of it.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base text-fg-2 sm:text-lg lg:mx-0">
              See where every bit of your money goes, spot forgotten subscriptions and creeping costs, and know exactly
              what&apos;s safe to spend each day until payday. Free, and no bank login needed.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Button size="lg" asChild>
                <Link href="/signup">
                  Start free
                  <ArrowRight />
                </Link>
              </Button>
              <DemoButton size="lg" variant="outline" />
            </div>
            <p className="mt-3 text-[13px] text-fg-3">
              No sign-up needed for the demo: it uses sample data and is deleted after 24 hours.
            </p>
            <ul
              aria-label="Our promises"
              className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-fg-2 lg:justify-start"
            >
              {trustBadges.map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-positive" aria-hidden />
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
            className="min-w-0 scroll-mt-24"
          >
            <div className="rounded-[28px] border border-line bg-surface-2 p-2 shadow-overlay sm:p-3">
              <div className="rounded-[22px] border border-line bg-surface p-4 sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-fg-2">
                    <LayoutDashboard className="size-4 text-accent" />
                    Preview · sample data
                  </div>
                  <SegmentedControl<PreviewTab>
                    size="sm"
                    layoutId="landing-preview"
                    value={activeTab}
                    onChange={setActiveTab}
                    options={[
                      { value: "leaks", label: "Leaks" },
                      { value: "overview", label: "Today" },
                      { value: "budget", label: "Budget" },
                      { value: "debt", label: "Debts" },
                      { value: "subs", label: "Bills" },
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
                  {activeTab === "leaks" && <LeaksPreview />}
                  {activeTab === "budget" && <BudgetPreview />}
                  {activeTab === "debt" && <DebtPreview />}
                  {activeTab === "subs" && <SubsPreview />}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ── Money leaks ─────────────────────────────────────────── */}
        <section id="money-leaks" className="scroll-mt-16 border-y border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Money leaks"
              title="Small leaks add up to big money"
              body="Money rarely disappears in one go. It slips away a little at a time. Here's where it usually goes — and how Calm Coins helps you catch it."
            />
            <div className="reveal mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {leaks.map((l) => (
                <div key={l.title} className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                  <IconTile icon={l.icon} tone={l.tone} className="size-10" />
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-fg">{l.title}</h3>
                  <p className="mt-1.5 flex-1 text-sm text-fg-2">{l.example}</p>
                  <p className="mt-4 flex items-start gap-2 border-t border-line pt-4 text-[13px] text-fg">
                    <Check className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
                    <span>{l.fix}</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="reveal mt-8 flex flex-col items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 text-center shadow-card sm:flex-row sm:p-6 sm:text-left">
              <div>
                <p className="text-[15px] font-semibold text-fg">Not sure where your leaks are?</p>
                <p className="mt-1 text-sm text-fg-2">
                  Try the free Money Leak Checker. No sign-up, nothing to install.
                </p>
              </div>
              <Button asChild size="lg" className="shrink-0">
                <Link href={LEAK_CHECKER}>
                  Check my money leaks
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* ── Features ────────────────────────────────────────────── */}
        <section id="features" className="scroll-mt-16 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Features"
              title="Everything you need to keep more of your money"
              body="Simple tools that answer everyday money questions, without handing over your bank login."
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
                  {f.href && f.cta && (
                    <Link
                      href={f.href}
                      className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
                    >
                      Try the free {f.cta.toLowerCase()}
                      <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-6 text-center text-[13px] text-fg-3">
              Also included: 150+ currencies, light and dark mode, and an app you can add to your phone&apos;s home screen.
            </p>
          </div>
        </section>

        {/* ── How it works ────────────────────────────────────────── */}
        <section id="how-it-works" className="scroll-mt-16 border-y border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro eyebrow="How it works" title="Three steps to calmer money" />
            <ol className="reveal mt-12 grid gap-4 md:grid-cols-3 md:gap-6">
              {steps.map((s, i) => (
                <li key={s.title} className="relative rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="num grid size-8 place-items-center rounded-full bg-primary text-[13px] font-semibold text-on-primary">
                      {i + 1}
                    </span>
                    <s.icon className="size-5 text-fg-3" aria-hidden />
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-fg">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-fg-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Trust ───────────────────────────────────────────────── */}
        <section id="trust" className="scroll-mt-16 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Is it safe?"
              title="Not crypto. Not a bank. Just a free money helper."
              body="Calm Coins is a budgeting app that helps you understand your own money. Here's exactly what it is — and what it isn't."
            />
            <div className="reveal mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {trustPoints.map((t) => (
                <div key={t.title} className="flex gap-4 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-positive-subtle text-positive">
                    <t.icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-tight text-fg">{t.title}</h3>
                    <p className="mt-1.5 text-sm text-fg-2">{t.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-fg-2">
              Built and run by an independent developer — not a bank, lender or investment company. Calm Coins doesn&apos;t
              give financial advice; it shows you your own numbers clearly.{" "}
              <Link href="/terms" className="font-medium text-accent underline underline-offset-2 hover:text-fg">
                Read the terms
              </Link>
              .
            </p>
          </div>
        </section>

        {/* ── Comparison ──────────────────────────────────────────── */}
        <section id="why-calm" className="scroll-mt-16 border-y border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={container}>
            <SectionIntro
              eyebrow="Why Calm Coins"
              title="Easier than a spreadsheet. Safer than handing over your bank login."
              body="See how Calm Coins compares to spreadsheets and apps that connect to your bank."
            />
            <div className="reveal mt-12 grid gap-4 md:grid-cols-3 md:items-stretch lg:gap-5">
              <CompareCard
                label="Do it yourself"
                title="Spreadsheets"
                items={["Broken formulas and typing errors", "Hard to see where money leaks", "Clunky on a phone"]}
              />
              <CompareCard
                label="Bank-sync apps"
                title="Apps that link your bank"
                items={["Ask for your bank login", "Connections that often break", "Usually a monthly subscription"]}
              />
              <div className="relative flex flex-col rounded-card border-2 border-primary bg-surface p-5 shadow-raised sm:p-6">
                <Badge className="absolute -top-3 right-5 bg-primary text-on-primary">Recommended</Badge>
                <span className="eyebrow !text-accent">Calm Coins</span>
                <h3 className="mt-1 text-lg font-semibold tracking-tight text-fg">A free money helper</h3>
                <ul className="mt-4 space-y-3 text-sm text-fg">
                  {[
                    "Shows where your money leaks",
                    "Safe-to-spend every day until payday",
                    "No bank login: log or import a statement",
                    "Free forever, no ads",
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
                    "Safe-to-spend until payday",
                    "Money leak insights and spending breakdown",
                    "Budgets with overspending warnings",
                    "Subscriptions and upcoming bills",
                    "Debt payoff planner",
                    "Bank statement import, 150+ currencies",
                  ].map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-fg">
                      <Check className="mt-0.5 size-4 shrink-0 text-positive" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button asChild size="lg" className="mt-8">
                  <Link href="/signup">
                    Start free <ArrowRight />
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
        <section id="faq" className="scroll-mt-16 border-t border-line bg-surface-2/60 py-16 sm:py-24">
          <div className={cn(container, "max-w-3xl")}>
            <SectionIntro eyebrow="FAQ" title="Questions, answered" />
            <div className="mt-10 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
              {faqs.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium text-fg transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                    <h3>{f.q}</h3>
                    <ChevronRight className="size-4 shrink-0 text-fg-3 transition-transform group-open:rotate-90" aria-hidden />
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
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Start keeping more of your money</h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-white/75">
              Find your money leaks and know what&apos;s safe to spend until payday. Free, with no bank login and no card.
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
            <p className="mt-3 text-[13px] text-fg-2">
              A free money helper: see where your money goes and what&apos;s safe to spend. Not a bank, not crypto, no bank
              login.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-[13px] sm:grid-cols-3">
            {(
              [
                ["/login", "Sign in"],
                ["/signup", "Create account"],
                ["/tools", "Free tools"],
                [LEAK_CHECKER, "Money leak checker"],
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
            © {new Date().getFullYear()} Calm Coins. A free budgeting app — free forever, powered by coffee.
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
      <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-balance text-fg sm:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-base text-fg-2">{body}</p>}
    </div>
  );
}

function LeaksPreview() {
  return (
    <div className="space-y-3">
      <div className="flex flex-col justify-between gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs text-fg-3">Possible leaks this pay cycle</p>
          <p className="num text-[22px] font-semibold tracking-tight text-fg">€148.60</p>
        </div>
        <Badge variant="warning">
          <Search />4 found
        </Badge>
      </div>
      <div className="divide-y divide-line rounded-2xl border border-line px-4">
        <PreviewRow icon={TrendingUp} tone="warning" title="Takeaways" sub="Up 42% vs last pay cycle" amount="+€64.00" amountClass="text-negative" />
        <PreviewRow icon={Coffee} tone="gold" title="Small buys under €5" sub="14 coffees and snacks" amount="€46.20" />
        <PreviewRow icon={CreditCard} tone="negative" title="Fees and card interest" sub="Overdraft fee, card interest" amount="€19.40" />
        <PreviewRow icon={Repeat} tone="primary" title="Subscriptions" sub="2 subscriptions · €228 a year" amount="€19.00" />
      </div>
      <div className="text-right">
        <PreviewLink href={LEAK_CHECKER}>Check your own leaks</PreviewLink>
      </div>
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
          Safe to spend until payday
        </div>
        <p className="num mt-1.5 text-[40px] font-semibold leading-none tracking-tight">€1,450.00</p>
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10">
          <span className="bg-[#ff9a9f]" style={{ width: "24%" }} />
          <span className="bg-[#e3c67f]" style={{ width: "34%" }} />
          <span className="bg-white" style={{ width: "42%" }} />
        </div>
        <p className="mt-2.5 text-xs text-white/70">About €120 a day · 12 days until payday · bills already covered</p>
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
      <p className="text-[13px] font-medium text-fg-2">Budgets this pay cycle</p>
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
        <PreviewLink href="/budget">See your budgets</PreviewLink>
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
          <p className="text-xs text-fg-3">Subscriptions per month</p>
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
