// Per-result link preview: /tools/safe-to-spend-calculator/og?c=USD&t=3200&b=1450&d=310&s=300&x=420&p=25
// The daily figure depends on today's date, so it's cached for a few hours at most.
// Bad or missing params fall back to a generic card for the tool.

import type { NextRequest } from "next/server";
import { decodeSafeParams } from "../../_lib/share-params";
import { safeOgSummary } from "../../_lib/og-summary";
import { toolOgImage } from "../../_components/ToolOgImage";

export function GET(request: NextRequest) {
  const summary = safeOgSummary(decodeSafeParams(request.nextUrl.searchParams), new Date());
  if (summary) return toolOgImage(summary, { maxAge: 3600, sMaxAge: 3600 * 6 });
  return toolOgImage(
    {
      eyebrow: "Free safe-to-spend calculator",
      headline: "How much can I spend until payday?",
      sub: "Your daily spending money after bills, debts and savings.",
      chips: ["Free", "No sign-up", "Nothing leaves your browser"],
    },
    { maxAge: 86400, sMaxAge: 604800 }
  );
}
