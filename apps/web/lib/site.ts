// Public site address used for canonical URLs, sitemap and social previews.
export const SITE_URL = (
  process.env["NEXT_PUBLIC_APP_URL"] || (process.env.NODE_ENV === "production" ? "https://www.calmcoins.com" : "http://localhost:3000")
).replace(/\/+$/, "");

export const SITE_NAME = "Calm Coins";
export const SITE_TAGLINE = "Free payday-to-payday budgeting";
export const SITE_DESCRIPTION =
  "Calm Coins is a free budgeting app that plans your money from one payday to the next. Know what's safe to spend, track spending, pay off debt and import bank statements — no bank connection, no ads, no data selling.";
