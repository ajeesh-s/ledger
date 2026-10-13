"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Heart } from "lucide-react";
import { Logo } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DonateWidget } from "@/components/DonateWidget";
import { DONATION_USES } from "@/lib/donate";

/** Public donation page (no sign-in needed). Landing-page tiers link here with ?amount=. */
export function DonatePageContent() {
  const params = useSearchParams();
  const requested = Number(params.get("amount"));
  const initialAmount = Number.isFinite(requested) && requested > 0 ? requested : undefined;

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Calm Coins home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="page-stagger mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="space-y-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-subtle px-3 py-1 text-xs font-medium text-gold-fg">
              <Heart className="heartbeat size-3.5 fill-heart/30 text-heart" /> Free forever, powered by coffee
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Support Calm Coins</h1>
            <p className="mt-2 text-base text-fg-2">
              Calm Coins has no paid plans, no ads and never sells your data. If it helps you budget calmly, a small
              donation keeps it running for everyone.
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-2">
              {DONATION_USES.map((u) => (
                <li key={u} className="inline-flex items-center gap-1.5">
                  <Check className="size-4 text-positive" /> {u}
                </li>
              ))}
            </ul>
          </div>

          <DonateWidget initialAmount={initialAmount} />

          <p className="text-center text-sm text-fg-3">
            Not using Calm Coins yet?{" "}
            <Link href="/signup" className="font-medium text-accent underline-offset-4 hover:underline">
              Start budgeting free
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
