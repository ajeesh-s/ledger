import type { Metadata } from "next";
import Link from "next/link";
import { Faq, HowItWorks, PageMain, ToolCta, ToolHero, type FaqItem } from "../_components/ToolPage";
import { MoreTools } from "../_components/MoreTools";
import { MoneyLeakChecker } from "./MoneyLeakChecker";
import { decodeLeakParams } from "../_lib/money-leaks";
import { leakOgSummary } from "../_lib/og-summary";

const PATH = "/tools/money-leak-checker";
const OG_TITLE = "Money Leak Checker — Find Where Your Money Goes";
const DESCRIPTION =
  "Free money leak checker. Answer a few quick questions about coffee, lunches, delivery, subscriptions, fees and card interest to see how much you lose every year — and the easy wins that keep more of it.";

// Shared links carry the answers in the query string; their previews show that result.
export async function generateMetadata({ searchParams }: PageProps<"/tools/money-leak-checker">): Promise<Metadata> {
  const summary = leakOgSummary(decodeLeakParams(await searchParams));
  const image = { url: `${PATH}/og${summary ? `?${summary.query}` : ""}`, width: 1200, height: 630, alt: summary?.alt ?? OG_TITLE };
  const ogTitle = summary ? summary.title : OG_TITLE;
  const ogDescription = summary ? "Find out how much you lose every year in 60 seconds — free, no sign-up." : DESCRIPTION;
  return {
    title: { absolute: `${OG_TITLE} | Calm Coins` },
    description: DESCRIPTION,
    alternates: { canonical: PATH },
    openGraph: { title: ogTitle, description: ogDescription, url: PATH, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: [image] },
  };
}

const FAQ: FaqItem[] = [
  {
    q: "What counts as a money leak?",
    a: "Small, regular costs that are easy to stop noticing: the takeaway coffee, bought lunches, delivery fees, subscriptions you rarely use, bank and late fees, card interest and impulse buys. None of them are bad on their own — they just add up to more than most people expect over a year.",
  },
  {
    q: "How accurate is the result?",
    a: "It's as accurate as your answers. Rough guesses are fine — the point is to see which leaks are biggest, not to get every cent right. For a precise number, check a month of your bank or card statements and update your answers.",
  },
  {
    q: "How is the card interest worked out?",
    a: "It assumes you carry the same balance for a whole year and multiplies it by your APR: a $2,000 balance at 22.9% costs about $458 a year. If the balance is going down, the real interest will be lower; if it's growing, it will be higher.",
  },
  {
    q: "Does the 5-year figure include interest or investment growth?",
    a: "No. Every multi-year figure is just the yearly amount added up — plain savings, with no interest, investment returns or price rises assumed.",
  },
  {
    q: "Is anything I enter stored?",
    a: "No. Everything is calculated in your browser and nothing you type is sent anywhere. If you share your result, your answers are in the link itself, so only share it with people you're happy to show them to.",
  },
];

export default async function MoneyLeakCheckerPage({ searchParams }: PageProps<"/tools/money-leak-checker">) {
  const initial = decodeLeakParams(await searchParams);
  return (
    <PageMain>
      <ToolHero
        eyebrow="Money leak checker"
        title="Money Leak Checker: find out how much you lose every year in 60 seconds"
        intro="A few quick questions about the small stuff — coffee, lunches, delivery, subscriptions, fees — and you'll see where your money quietly slips away, plus easy wins to keep more of it. No sign-up, and nothing leaves your browser."
      />

      <MoneyLeakChecker initial={initial} />

      <HowItWorks>
        <p>
          Each answer is turned into a <strong>yearly cost</strong>. For everyday habits it&apos;s the price × how many
          times × how often that happens in a year: 365 for a day, 52 for a week, 12 for a month. So a $4.50 coffee four
          times a week is $4.50 × 4 × 52 = $936 a year. Totals like subscriptions or fees are multiplied the same way
          (monthly × 12, weekly × 52).
        </p>
        <p>
          <strong>Card interest</strong> is estimated as the balance you carry × your APR — it assumes the balance stays
          about the same for the year. Anything you skip or leave empty counts as zero.
        </p>
        <p>
          The yearly costs are added up and ranked from biggest to smallest. Your <strong>monthly</strong> figure is the
          yearly total ÷ 12, the <strong>daily</strong> figure is ÷ 365, and the 5-year figure is simply × 5 — plain
          savings, with no interest or investment returns.
        </p>
        <p>
          For your three biggest leaks, the checker suggests an <strong>easy win</strong>: cutting about half of a habit
          (for example, brewing at home two of your four coffee days) or, for things like an unused membership or late
          fees, stopping them altogether. It then shows what that saving could become — such as a starter emergency fund
          or weeks of groceries — using rough everyday prices. Want to dig into subscriptions? Use the{" "}
          <Link href="/tools/subscription-cost-calculator" className="font-medium text-accent hover:underline">
            subscription cost calculator
          </Link>
          .
        </p>
      </HowItWorks>

      <Faq items={FAQ} />

      <ToolCta blurb="Calm Coins keeps an eye on the small stuff for you: log spending in seconds, see where it goes by category and keep your safe-to-spend up to date — no bank connection needed." />

      <MoreTools current={PATH} />
    </PageMain>
  );
}
