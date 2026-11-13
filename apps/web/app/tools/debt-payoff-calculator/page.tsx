import type { Metadata } from "next";
import { Faq, HowItWorks, PageMain, ToolCta, ToolHero, type FaqItem } from "../_components/ToolPage";
import { MoreTools } from "../_components/MoreTools";
import { DebtPayoffCalculator } from "./DebtPayoffCalculator";
import { decodeDebtParams } from "../_lib/share-params";
import { debtOgSummary } from "../_lib/og-summary";

const TITLE = "Debt payoff calculator: snowball vs avalanche";
const DESCRIPTION =
  "Free debt payoff calculator. Compare the snowball and avalanche methods side by side — see your debt-free date, total interest and which strategy saves you more.";

// Shared links carry the inputs in the query string; their previews show that result.
export async function generateMetadata({ searchParams }: PageProps<"/tools/debt-payoff-calculator">): Promise<Metadata> {
  const query = await searchParams;
  const summary = debtOgSummary(decodeDebtParams(query), new Date());
  const image = { url: `/tools/debt-payoff-calculator/og${summary ? `?${summary.query}` : ""}`, width: 1200, height: 630, alt: summary?.alt ?? TITLE };
  const ogTitle = summary ? summary.title : TITLE;
  const ogDescription = summary ? "Compare snowball and avalanche for your own debts — free, no sign-up." : DESCRIPTION;
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/tools/debt-payoff-calculator" },
    openGraph: { title: ogTitle, description: ogDescription, url: "/tools/debt-payoff-calculator", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: [image] },
  };
}

const FAQ: FaqItem[] = [
  {
    q: "Is the snowball or avalanche method better?",
    a: "Avalanche (highest interest rate first) almost always costs less in interest, so it is usually the cheapest on paper. Snowball (smallest balance first) clears individual debts sooner, and those early wins help many people stick with the plan. The calculator shows you exactly how much the difference is for your own debts — often it is small enough that motivation should decide.",
  },
  {
    q: "What happens when a debt is paid off?",
    a: "Its minimum payment doesn't disappear from your budget — it rolls over to the next debt in line. Your total monthly payment stays the same until everything is cleared, which is what makes both methods speed up over time.",
  },
  {
    q: "Why does it say “50+ years”?",
    a: "If your payments are smaller than the interest added each month, the balance never shrinks. The calculator stops after 50 years and tells you, rather than showing a misleading date. Raising a minimum payment or adding an extra monthly amount fixes it.",
  },
  {
    q: "Is my data saved or shared?",
    a: "No. Everything is calculated in your browser and nothing you type is sent anywhere. If you want Calm Coins to keep track of your debts and update the plan as you pay, create a free account.",
  },
];

export default async function DebtPayoffCalculatorPage({ searchParams }: PageProps<"/tools/debt-payoff-calculator">) {
  const initial = decodeDebtParams(await searchParams);
  return (
    <PageMain>
      <ToolHero
        eyebrow="Debt payoff calculator"
        title={TITLE}
        intro="Enter your debts to see when you'll be debt-free and how much interest you'll pay with the snowball and avalanche methods. No sign-up, and nothing leaves your browser."
      />

      <DebtPayoffCalculator initial={initial} />

      <HowItWorks>
        <p>
          Each month, the calculator sets aside a fixed <strong>monthly budget</strong>: the minimum payments on all of
          your debts plus any extra amount you choose. That budget stays the same for the whole plan.
        </p>
        <p>
          Every month, interest is added to each balance (its APR divided by 12), then every debt gets its minimum
          payment. Whatever is left over goes to one <strong>focus debt</strong>. When the focus debt is cleared, its
          minimum payment rolls on to the next debt in line, so your payments snowball as you go.
        </p>
        <p>
          The two strategies differ only in which debt is the focus. <strong>Snowball</strong> targets the smallest
          balance first, giving you quick wins. <strong>Avalanche</strong> targets the highest interest rate first,
          which keeps total interest as low as possible. The calculator runs both month by month and compares how long
          each takes and how much interest each costs.
        </p>
        <p>
          It assumes your interest rates stay the same and that you don&apos;t add new spending to these debts. Real
          lenders may calculate interest daily or charge fees, so treat the results as a close estimate rather than an
          exact statement.
        </p>
      </HowItWorks>

      <Faq items={FAQ} />

      <ToolCta blurb="Add your debts once and Calm Coins keeps your payoff plan up to date as you pay, shows how much interest you're paying, and tells you what's safe to spend until payday." />

      <MoreTools current="/tools/debt-payoff-calculator" />
    </PageMain>
  );
}
