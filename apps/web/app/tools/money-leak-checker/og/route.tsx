// Per-result link preview: /tools/money-leak-checker/og?c=USD&k=4.50x4w&l=10x2w&s=30m
// Bad or missing params fall back to a generic card for the tool.

import type { NextRequest } from "next/server";
import { decodeLeakParams } from "../../_lib/money-leaks";
import { leakOgSummary } from "../../_lib/og-summary";
import { toolOgImage } from "../../_components/ToolOgImage";

export function GET(request: NextRequest) {
  const summary = leakOgSummary(decodeLeakParams(request.nextUrl.searchParams));
  if (summary) return toolOgImage(summary, { maxAge: 86400, sMaxAge: 604800 });
  return toolOgImage(
    {
      eyebrow: "Free money leak checker",
      headline: "How much do you leak every year?",
      sub: "Find out in 60 seconds — and the easy wins that keep more of it.",
      chips: ["Free", "No sign-up", "Nothing leaves your browser"],
    },
    { maxAge: 86400, sMaxAge: 604800 }
  );
}
