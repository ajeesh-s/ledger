import type { Metadata } from "next";
import { Faq, HowItWorks, PageMain, ToolCta, ToolHero, type FaqItem } from "../_components/ToolPage";
import { MoreTools } from "../_components/MoreTools";
import { SubscriptionCostCalculator } from "./SubscriptionCostCalculator";

const PATH = "/tools/subscription-cost-calculator";
const DESCRIPTION =
  "Free subscription cost calculator. Add your subscriptions to see what they cost per month, per year and over five years, which cost the most, and how much cancelling one would save.";

export const metadata: Metadata = {
  title: { absolute: "Subscription Cost Calculator — Free, No Sign-up | Calm Coins" },
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { title: "Subscription Cost Calculator — Free, No Sign-up", description: DESCRIPTION, url: PATH, type: "website" },
};

const FAQ: FaqItem[] = [
  {
    q: "How do I compare weekly, monthly and yearly subscriptions?",
    a: "Turn them all into a yearly cost first: weekly prices are multiplied by 52, monthly by 12, every-three-months by 4, and yearly prices stay as they are. Dividing by 12 then gives a fair monthly average. That's exactly what this calculator does, so a cheap-looking weekly plan and a yearly plan can be compared side by side.",
  },
  {
    q: "Why is the monthly total different from adding up the prices?",
    a: "Because weekly, quarterly and yearly subscriptions don't charge exactly once a month. A weekly plan charges 52 times a year — about 4.33 times a month, not 4 — and a yearly plan is spread across 12 months. The monthly total is the average you pay over a whole year.",
  },
  {
    q: "Is a yearly plan cheaper than paying monthly?",
    a: "Often, yes — many services discount yearly plans. Enter the monthly price in one row and the yearly price in another to compare their yearly costs. A yearly plan only saves money if you'd keep the subscription for the full year, so it's best for the ones you use all the time.",
  },
  {
    q: "Is anything I enter stored?",
    a: "No. Everything is calculated in your browser and nothing you type is sent anywhere. A free Calm Coins account can keep your subscriptions with your other bills so they're always counted before you spend.",
  },
];

export default function SubscriptionCostCalculatorPage() {
  return (
    <PageMain>
      <ToolHero
        eyebrow="Subscription cost calculator"
        title="Subscription cost calculator"
        intro="Add up what your subscriptions really cost per month, per year and over five years — and see what cancelling one would save. No sign-up, and nothing leaves your browser."
      />

      <SubscriptionCostCalculator />

      <HowItWorks>
        <p>
          Subscriptions bill on different schedules, so the calculator first turns each one into a{" "}
          <strong>yearly cost</strong>: a weekly price × 52, a monthly price × 12, an every-three-months price × 4, and a
          yearly price as it is.
        </p>
        <p>
          The <strong>monthly cost</strong> of each subscription is its yearly cost divided by 12, rounded to the nearest
          cent. That&apos;s why a weekly plan costs about 4.33 times its price each month rather than 4 times. The
          totals add up every subscription&apos;s monthly and yearly cost, and the <strong>five-year cost</strong> is the
          yearly total × 5, assuming prices stay the same.
        </p>
        <p>
          The list below ranks your subscriptions from most to least expensive by yearly cost, with a bar showing each
          one&apos;s share of the total. Small prices on frequent billing cycles often climb higher than you&apos;d
          expect.
        </p>
        <p>
          Turn on <strong>What if I cancel?</strong> for any subscription to see what you&apos;d save. The savings are
          that subscription&apos;s monthly and yearly cost, and its yearly cost × 5 over five years. The headline total
          keeps showing everything, so you can compare what you pay now with what you&apos;d pay after cancelling.
        </p>
      </HowItWorks>

      <Faq items={FAQ} />

      <ToolCta blurb="Calm Coins keeps your subscriptions alongside your other bills, sets the money aside before payday and shows what's safe to spend — no bank connection needed." />

      <MoreTools current={PATH} />
    </PageMain>
  );
}
