// Privacy-first product analytics (Umami). Off unless NEXT_PUBLIC_UMAMI_SRC and
// NEXT_PUBLIC_UMAMI_WEBSITE_ID are set at build time.
//
// RULE: only event names and short, non-personal labels. Never amounts, categories, notes,
// emails or anything financial.

export type AnalyticsEvent =
  | "signup_submitted"
  | "signup_completed"
  | "email_verified"
  | "demo_started"
  | "transaction_logged"
  | "statement_imported"
  | "tour_completed"
  | "tour_skipped"
  | "donate_clicked"
  | "issue_reported"
  | "tool_used"
  | "share_clicked"
  | "install_prompt_shown"
  | "app_installed";

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string>) => void };
  }
}

export const ANALYTICS_ENABLED = Boolean(process.env["NEXT_PUBLIC_UMAMI_SRC"] && process.env["NEXT_PUBLIC_UMAMI_WEBSITE_ID"]);

/** Records an event. `label` must be a short fixed word (e.g. a tool or tier name), never user data. */
export function track(event: AnalyticsEvent, label?: string) {
  if (typeof window === "undefined" || !window.umami) return;
  try {
    const safe = label && /^[a-z0-9_-]{1,40}$/i.test(label) ? { label } : undefined;
    window.umami.track(event, safe);
  } catch {
    // Analytics must never break the app.
  }
}
