// Server-rendered building blocks shared by every public tool page.

import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoButton } from "@/components/DemoButton";

export interface FaqItem {
  q: string;
  a: string;
}

export function ToolHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <div className="max-w-2xl">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[13px] text-fg-3">
        <Link href="/tools" className="hover:text-fg">
          Free tools
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-fg-2">{eyebrow}</span>
      </nav>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
      <p className="mt-3 text-base text-fg-2">{intro}</p>
    </div>
  );
}

export function HowItWorks({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="how-it-works" className="max-w-2xl">
      <h2 id="how-it-works" className="text-xl font-semibold tracking-tight">
        How it works
      </h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-fg-2 [&_strong]:font-semibold [&_strong]:text-fg">
        {children}
      </div>
    </section>
  );
}

export function Faq({ items }: { items: FaqItem[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({
      "@type": "Question",
      name: i.q,
      acceptedAnswer: { "@type": "Answer", text: i.a },
    })),
  };
  return (
    <section aria-labelledby="faq" className="max-w-2xl">
      <h2 id="faq" className="text-xl font-semibold tracking-tight">
        Frequently asked questions
      </h2>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
        {items.map((i) => (
          <details key={i.q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-[15px] font-medium text-fg transition-colors hover:bg-surface-2 sm:px-5 [&::-webkit-details-marker]:hidden">
              {i.q}
              <ChevronDown className="size-4 shrink-0 text-fg-3 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="px-4 pb-4 text-sm leading-relaxed text-fg-2 sm:px-5">{i.a}</p>
          </details>
        ))}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </section>
  );
}

export function ToolCta({ blurb }: { blurb: string }) {
  return (
    <section className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/85 ring-1 ring-white/15">
            <ShieldCheck className="size-3.5" aria-hidden /> Free · No bank login · Not crypto
          </span>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">Find your money leaks every month — Calm Coins is free</h2>
          <p className="mt-2 text-sm text-white/75">{blurb}</p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center md:flex-col md:items-end">
          <Button asChild variant="gold" size="lg">
            <Link href="/signup">
              Start free <ArrowRight />
            </Link>
          </Button>
          <DemoButton variant="link" className="text-sm font-medium text-white/85 hover:text-white">
            or try the demo
          </DemoButton>
        </div>
      </div>
    </section>
  );
}

export function PageMain({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-5xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">{children}</main>;
}
