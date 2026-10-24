import type { Metadata } from "next";
import { Faq, HowItWorks, PageMain, ToolCta, ToolHero, type FaqItem } from "../_components/ToolPage";
import { MoreTools } from "../_components/MoreTools";
import { BudgetSplitCalculator } from "./BudgetSplitCalculator";

const PATH = "/tools/50-30-20-budget-calculator";
const DESCRIPTION =
  "Free 50/30/20 budget calculator. Split your take-home pay into needs, wants and savings, compare the targets with what you actually spend, or try your own split like 60/20/20.";

export const metadata: Metadata = {
  title: { absolute: "50/30/20 Budget Calculator — Free, No Sign-up | Calm Coins" },
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { title: "50/30/20 Budget Calculator — Free, No Sign-up", description: DESCRIPTION, url: PATH, type: "website" },
};

const FAQ: FaqItem[] = [
  {
    q: "What is the 50/30/20 rule?",
    a: "It's a simple way to divide your take-home pay: about 50% on needs (housing, food, utilities, transport, minimum debt payments), 30% on wants (eating out, shopping, hobbies, subscriptions) and 20% on savings and paying off debt faster. It gives every part of your pay a job without tracking dozens of categories.",
  },
  {
    q: "Should I use my salary before or after tax?",
    a: "After tax. Use your take-home pay — what actually reaches your account after tax and other deductions. If money for a pension or retirement plan is taken out before you're paid, you can count it as savings you've already made.",
  },
  {
    q: "What if my needs are more than 50%?",
    a: "That's very common, especially where rent is high. Try a 60/20/20 or 70/20/10 split while you look for ways to bring needs down, such as a cheaper phone plan, insurance or energy deal. The aim is a split you can actually stick to, not a perfect one.",
  },
  {
    q: "Where do debt payments go?",
    a: "Minimum payments count as needs, because you have to make them. Anything you pay on top of the minimums belongs in the 20% savings and debt part, because it's money you're choosing to put toward your future.",
  },
];

export default function BudgetSplitCalculatorPage() {
  return (
    <PageMain>
      <ToolHero
        eyebrow="50/30/20 budget calculator"
        title="50/30/20 budget calculator"
        intro="Split your take-home pay into needs, wants and savings, then see how your real spending compares. No sign-up, and nothing leaves your browser."
      />

      <BudgetSplitCalculator />

      <HowItWorks>
        <p>
          Start with your <strong>take-home pay</strong> — monthly, or yearly if that&apos;s easier. A yearly figure is
          divided by 12 to get the monthly amount the budget is built on.
        </p>
        <p>
          The calculator then multiplies your monthly pay by each percentage: <strong>50% for needs</strong>,{" "}
          <strong>30% for wants</strong> and <strong>20% for savings and debt</strong>. Needs and wants are rounded down
          to the cent and savings gets whatever is left, so the three always add up to exactly your pay. Yearly targets
          are worked out the same way from your yearly pay.
        </p>
        <p>
          You can change the split to suit your situation — 60/20/20 and 70/20/10 are popular when housing costs are
          high. Any whole-number split works as long as the three parts <strong>add up to 100%</strong>.
        </p>
        <p>
          If you enter what you actually spend on needs and wants each month, the calculator compares each one with its
          target and shows it as a share of your pay. Whatever is left after needs and wants is what you have for savings
          and debt. Anything within 1% of your pay counts as on target; otherwise you&apos;ll see how far over or under
          you are, with a suggestion for where to start.
        </p>
      </HowItWorks>

      <Faq items={FAQ} />

      <ToolCta blurb="Calm Coins turns your split into a real budget that runs from payday to payday, tracks spending against each part and shows what's safe to spend every day." />

      <MoreTools current={PATH} />
    </PageMain>
  );
}
