// Per-result link preview: /tools/debt-payoff-calculator/og?c=USD&x=150&d=4800_27.9_140_Credit+card…
// Bad or missing params fall back to a generic card for the tool.

import type { NextRequest } from "next/server";
import { decodeDebtParams } from "../../_lib/share-params";
import { debtOgSummary } from "../../_lib/og-summary";
import { toolOgImage } from "../../_components/ToolOgImage";

export function GET(request: NextRequest) {
  const summary = debtOgSummary(decodeDebtParams(request.nextUrl.searchParams), new Date());
  if (summary) return toolOgImage(summary, { maxAge: 3600, sMaxAge: 86400 });
  return toolOgImage(
    {
      eyebrow: "Free debt payoff calculator",
      headline: "When will you be debt-free?",
      sub: "Compare snowball vs avalanche and see which saves you more.",
      chips: ["Free", "No sign-up", "Nothing leaves your browser"],
    },
    { maxAge: 86400, sMaxAge: 604800 }
  );
}
