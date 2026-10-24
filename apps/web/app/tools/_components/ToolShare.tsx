"use client";

import { useEffect, useRef } from "react";
import { Share2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ShareButtons } from "@/components/ShareButtons";
import { SITE_URL } from "@/lib/site";

/**
 * Keeps the address bar in step with the calculator inputs (debounced, no navigation or scroll),
 * so a copied link reopens the same result. Only starts once the visitor has changed something,
 * and keeps the last good link while the form holds an invalid value (`query` null).
 */
export function useSyncQuery(query: string | null, touched: boolean, delay = 400) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!touched || query === null || query === last.current) return;
    const t = setTimeout(() => {
      last.current = query;
      const url = `${window.location.pathname}?${query}${window.location.hash}`;
      // Plain history API: Next keeps its router in sync and nothing re-renders on the server.
      window.history.replaceState(window.history.state, "", url);
    }, delay);
    return () => clearTimeout(t);
  }, [query, touched, delay]);
}

/** Absolute link to a tool with its inputs. */
export function toolShareUrl(path: string, query: string | null): string {
  return `${SITE_URL}${path}${query ? `?${query}` : ""}`;
}

/** "Share your result" panel under a calculator. */
export function ToolSharePanel({
  url,
  text,
  where,
  title,
}: {
  url: string;
  /** Message the link is appended to, e.g. "I can safely spend $28/day until payday 🗓️ Check yours free 👉". */
  text: string;
  where: string;
  title: string;
}) {
  return (
    <Card className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary-subtle-fg">
          <Share2 className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-fg">Share your result</h2>
          <p className="mt-0.5 text-sm text-fg-2">
            The link opens this calculator with your numbers — only share what you&apos;re happy for others to see.
          </p>
        </div>
      </div>
      <blockquote className="rounded-2xl rounded-tl-sm border border-line bg-surface-2/60 p-3.5 text-sm leading-relaxed text-fg">
        {text}
        <span className="mt-1 block truncate text-accent">{url}</span>
      </blockquote>
      <ShareButtons url={url} text={text} where={where} title={title} />
    </Card>
  );
}
