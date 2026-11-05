import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Public marketing pages are crawlable; the signed-in app and API are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/v1/",
        "/stats/",
        "/dashboard",
        "/transactions",
        "/budget",
        "/accounts",
        "/debts",
        "/subscriptions",
        "/insights",
        "/settings",
        "/support",
        "/reports",
        "/admin",
        "/email-verified",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
