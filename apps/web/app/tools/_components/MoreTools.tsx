import Link from "next/link";
import type { Route } from "next";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { TOOLS } from "./catalog";

/** Cross-links to the other free tools (server component). */
export function MoreTools({ current }: { current: Route }) {
  const others = TOOLS.filter((t) => t.href !== current);
  return (
    <nav aria-labelledby="more-tools">
      <h2 id="more-tools" className="text-xl font-semibold tracking-tight">
        More free tools
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {others.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="group flex h-full items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-card transition-colors hover:border-line-strong"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  t.tone === "gold" ? "bg-gold-subtle text-gold-fg" : "bg-primary-subtle text-primary-subtle-fg",
                )}
              >
                <t.icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium text-fg">{t.title}</span>
              <ArrowRight className="size-4 shrink-0 text-fg-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
