import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typedRoutes: true,
  transpilePackages: ["@ledger/ui", "@ledger/core", "@ledger/schema"],
  async redirects() {
    // One canonical address: calmcoins.com/anything → https://www.calmcoins.com/anything (query string is kept).
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "calmcoins.com" }],
        destination: "https://www.calmcoins.com/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // The service worker must always be revalidated so a fix (or the kill switch) reaches people fast.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/offline.html",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
  async rewrites() {
    const targetApi =
      process.env.API_INTERNAL_URL ||
      (process.env.NODE_ENV === "production" ? "http://api:4000" : "http://localhost:4000");

    // Umami analytics through our own domain (/stats/*): works when Umami itself is only served over
    // http (an https page can't load an http script) and isn't hidden by most ad blockers.
    const umami = process.env.UMAMI_UPSTREAM?.trim().replace(/\/+$/, "");
    const analytics = umami
      ? [
          { source: "/stats/script.js", destination: `${umami}/script.js` },
          { source: "/stats/api/send", destination: `${umami}/api/send` },
        ]
      : [];

    return [
      ...analytics,
      {
        source: "/api/auth/:path*",
        destination: `${targetApi}/api/auth/:path*`,
      },
      {
        source: "/v1/:path*",
        destination: `${targetApi}/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
