import type { Metadata } from "next";
import { Faq, HowItWorks, PageMain, ToolCta, ToolHero, type FaqItem } from "../_components/ToolPage";
import { MoreTools } from "../_components/MoreTools";
import { SafeToSpendCalculator } from "./SafeToSpendCalculator";
import { decodeSafeParams } from "../_lib/share-params";
import { safeOgSummary } from "../_lib/og-summary";

const TITLE = "How much can I safely spend until payday?";
const DESCRIPTION =
  "Free safe-to-spend calculator. Enter your take-home pay, bills, debt payments and savings goal to see how much you can spend per day until your next payday.";

// Shared links carry the inputs in the query string; their previews show that result.
export async function generateMetadata({ searchParams }: PageProps<"/tools/safe-to-spend-calculator">): Promise<Metadata> {
  const query = await searchParams;
  const summary = safeOgSummary(decodeSafeParams(query), new Date());
  const image = { url: `/tools/safe-to-spend-calculator/og${summary ? `?${summary.query}` : ""}`, width: 1200, height: 630, alt: summary?.alt ?? TITLE };
  const ogTitle = summary ? summary.title : TITLE;
  const ogDescription = summary ? "Work out what you can safely spend each day until payday — free, no sign-up." : DESCRIPTION;
  return {
    title: "Safe-to-spend calculator: how much can I spend until payday?",
    description: DESCRIPTION,
    alternates: { canonical: "/tools/safe-to-spend-calculator" },
    openGraph: { title: ogTitle, description: ogDescription, url: "/tools/safe-to-spend-calculator", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: [image] },
  };
}

const FAQ: FaqItem[] = [
  {
    q: "What does “safe to spend” mean?",
    a: "It's the money left from your pay after your bills, debt payments and savings goal are covered. Spending within it means you won't dip into money that's already promised elsewhere before your next payday.",
  },
  {
    q: "Should I count bills I've already paid this month?",
    a: "Yes. Enter your full monthly bills and debt payments, paid or not. Only put day-to-day spending — groceries, eating out, transport, shopping — in “already spent”, so nothing is counted twice.",
  },
  {
    q: "What if my pay changes from month to month?",
    a: "Use a cautious figure, such as your lowest take-home pay from the last few months. If a month turns out better, the extra can go to savings or debt instead of being spent by default.",
  },
  {
    q: "Is anything I enter stored?",
    a: "No. The calculation runs in your browser and nothing you type is sent anywhere. A free Calm Coins account can keep the figures for you and update your safe-to-spend as you log spending.",
  },
];

export default async function SafeToSpendCalculatorPage({ searchParams }: PageProps<"/tools/safe-to-spend-calculator">) {
  const initial = decodeSafeParams(await searchParams);
  return (
    <PageMain>
      <ToolHero
        eyebrow="Safe-to-spend calculator"
        title={TITLE}
        intro="Find out what you can spend each day until your next payday without touching money meant for bills, debts or savings. No sign-up, and nothing leaves your browser."
      />

      <SafeToSpendCalculator initial={initial} />

      <HowItWorks>
        <p>
          The calculator starts with your <strong>monthly take-home pay</strong> and takes away everything that&apos;s
          already spoken for: bills and fixed costs, minimum debt payments, and the amount you want to save. What
          remains is your spending money for the whole pay cycle.
        </p>
        <p>
          Next it subtracts what you&apos;ve <strong>already spent</strong> since your last payday. That leaves the
          amount that is safe to spend for the rest of the cycle.
        </p>
        <p>
          Your pay cycle runs from payday to the day before your next payday. Using today&apos;s date and your payday,
          the calculator counts the <strong>days left</strong>, including today, and divides the remaining money
          evenly across them to give a daily amount. If you&apos;re paid on the 29th, 30th or 31st, months that are
          shorter move payday to their last day.
        </p>
        <p>
          If your fixed costs and savings are more than your pay, or you&apos;ve already spent more than the cycle
          allows, the daily amount shows as zero and the calculator tells you how far over you are. A daily figure is
          easier to stick to than a monthly one: spend less today and tomorrow&apos;s amount goes up.
        </p>
      </HowItWorks>

      <Faq items={FAQ} />

      <ToolCta blurb="Calm Coins works out your safe-to-spend automatically from payday to payday, updates it every time you log a purchase and keeps your bills, debts and savings in view." />

      <MoreTools current="/tools/safe-to-spend-calculator" />
    </PageMain>
  );
}
