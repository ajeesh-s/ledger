"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Heart, Share2, Link2, ShieldCheck, Ban, Sparkles } from "lucide-react";
import { PageHeader, SectionHeader, IconTile } from "@/components/ui/kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DonateButton, DonationTiers } from "@/components/Support";
import { DONATION_USES, DONATIONS_ENABLED } from "@/lib/donate";
import { toast } from "@/lib/toast";

const PROMISES = [
  { icon: Sparkles, title: "Every feature, free", text: "Budget, debts, subscriptions, insights — nothing is locked." },
  { icon: Ban, title: "No ads, ever", text: "Your budget is a calm place. It stays that way." },
  { icon: ShieldCheck, title: "Your data isn't for sale", text: "No bank scraping, no data brokers, no tracking for profit." },
];

export default function SupportPage() {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.origin;
    const data = { title: "Calm Coins", text: "A free, calm way to budget from payday to payday.", url };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied", "Thanks for spreading the word!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Share sheet dismissed — nothing to do.
    }
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader title="Support Calm Coins" description="Calm Coins is free for everyone. If it helps you, you can help keep it going." />

      <section className="hero-surface relative overflow-hidden rounded-3xl p-6 shadow-raised sm:p-10">
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 size-56 rounded-full bg-[#c9a24d]/20 blur-3xl"
          animate={{ scale: [1, 1.15, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="relative grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/85 ring-1 ring-white/15">
              <Heart className="heartbeat size-3.5 fill-[#ff9aab] text-[#ff9aab]" /> Independent and ad-free
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Free forever. Powered by coffee.</h2>
            <p className="mt-3 max-w-lg text-sm text-white/75 sm:text-base">
              There&apos;s no paid plan and nothing to unlock. Donations cover the running costs and buy time to make
              Calm Coins better for everyone.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <DonateButton variant="light">Buy me a coffee</DonateButton>
              <button
                type="button"
                onClick={() => void share()}
                className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white ring-1 ring-white/25 transition-colors hover:bg-white/10"
              >
                {copied ? <Check className="size-4" /> : <Share2 className="size-4" />}
                Tell a friend
              </button>
            </div>
          </div>
          <ul className="space-y-2.5 rounded-2xl bg-white/[0.08] p-5 ring-1 ring-white/10">
            <li className="text-xs font-medium uppercase tracking-wide text-white/60">Your support pays for</li>
            {DONATION_USES.map((u) => (
              <li key={u} className="flex items-start gap-2.5 text-sm text-white/90">
                <Check className="mt-0.5 size-4 shrink-0 text-[#e3c67f]" />
                {u}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader
          title="Pick a treat"
          description={
            DONATIONS_ENABLED
              ? "Any amount helps. These are just ideas — you choose the amount on the next page."
              : "Donations open soon. Any amount will help — these are just ideas."
          }
        />
        <DonationTiers />
      </section>

      <section className="space-y-4">
        <SectionHeader title="Our promise" description="Going free isn't a trial. It's how Calm Coins works." />
        <div className="stagger grid gap-3 md:grid-cols-3">
          {PROMISES.map((p) => (
            <Card key={p.title} className="flex gap-3 p-5 sm:p-5">
              <IconTile icon={p.icon} tone="primary" />
              <div>
                <p className="text-sm font-semibold text-fg">{p.title}</p>
                <p className="mt-0.5 text-[13px] text-fg-2">{p.text}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <IconTile icon={Link2} tone="gold" />
          <div>
            <p className="text-sm font-semibold text-fg">Can&apos;t donate? That&apos;s completely fine.</p>
            <p className="text-[13px] text-fg-2">Sharing Calm Coins with one friend helps just as much.</p>
          </div>
        </div>
        <Button variant="outline" onClick={() => void share()}>
          {copied ? <Check /> : <Share2 />} Share Calm Coins
        </Button>
      </Card>
    </div>
  );
}
