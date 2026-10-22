// apps/web/lib/demo.ts
// "Try the demo — no sign-up": starts a throwaway account with sample data (deleted after 24 hours).

import { fetchApi } from "@/lib/api";
import { track } from "@/lib/analytics";

/** Currencies the demo can be seeded in (mirrors the API allow-list). */
export type DemoCurrency = "USD" | "EUR" | "GBP" | "SEK" | "INR";

const EURO_LANGS = ["de", "fr", "es", "it", "nl", "pt", "fi", "el", "ga", "et", "lv", "lt", "sk", "sl", "mt"];

/** Best guess at the visitor's currency from the browser language, so the sample data feels local. */
export function guessDemoCurrency(): DemoCurrency {
  if (typeof navigator === "undefined") return "USD";
  const tag = (navigator.languages?.[0] ?? navigator.language ?? "").toLowerCase();
  const [lang, region] = tag.split("-");
  if (region === "gb" || region === "uk") return "GBP";
  if (region === "in" || lang === "hi") return "INR";
  if (region === "se" || lang === "sv") return "SEK";
  if (region === "us") return "USD";
  if (EURO_LANGS.includes(lang ?? "") || region === "ie") return "EUR";
  return "USD";
}

/**
 * Creates the demo account and signs this browser in (the API sets the session cookie).
 * Throws with a readable message (including the "too many demos" one) on failure.
 */
export async function startDemo(): Promise<void> {
  // The dev-only header shortcut would otherwise override the demo session.
  try {
    localStorage.removeItem("ledger_user_email");
  } catch {}
  await fetchApi<{ data: { ok: true } }>("/v1/demo", {
    method: "POST",
    body: JSON.stringify({ currency: guessDemoCurrency() }),
  });
  track("demo_started");
}
