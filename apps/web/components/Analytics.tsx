import Script from "next/script";

/**
 * Umami analytics (cookie-less, self-hostable). Renders nothing unless configured.
 * Query strings are dropped from page URLs and Do Not Track is respected.
 */
export function Analytics() {
  const src = process.env["NEXT_PUBLIC_UMAMI_SRC"];
  const websiteId = process.env["NEXT_PUBLIC_UMAMI_WEBSITE_ID"];
  if (!src || !websiteId) return null;
  const domains = process.env["NEXT_PUBLIC_UMAMI_DOMAINS"]; // e.g. "www.calmcoins.com,calmcoins.com"
  return (
    <Script
      src={src}
      data-website-id={websiteId}
      data-exclude-search="true"
      data-do-not-track="true"
      {...(domains ? { "data-domains": domains } : {})}
      strategy="afterInteractive"
    />
  );
}
