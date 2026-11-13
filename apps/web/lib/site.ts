// Public site address used for canonical URLs, sitemap and social previews.
export const SITE_URL = (
  process.env["NEXT_PUBLIC_APP_URL"] || (process.env.NODE_ENV === "production" ? "https://www.calmcoins.com" : "http://localhost:3000")
).replace(/\/+$/, "");

export const SITE_NAME = "Calm Coins";
export const SITE_TAGLINE = "Free money helper: find your money leaks";
export const SITE_DESCRIPTION =
  "Calm Coins is a free budget app that shows where your money goes, finds money leaks and tells you what's safe to spend until payday. No bank login, no ads.";
/** Default page title (≤ 65 characters so search results don't cut it off). */
export const SITE_TITLE = "Calm Coins — Free budget app that finds your money leaks";
/** Short line for social cards, where the description is shown under the title. */
export const SOCIAL_DESCRIPTION =
  "See where your money goes, catch forgotten subscriptions and creeping costs, and know what's safe to spend until payday. Free, no bank login, not crypto.";
