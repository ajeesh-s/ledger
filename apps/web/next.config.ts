import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typedRoutes: true,
  transpilePackages: ["@ledger/ui", "@ledger/core", "@ledger/schema"],
  async rewrites() {
    const targetApi =
      process.env.API_INTERNAL_URL ||
      (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes("localhost")
        ? process.env.NEXT_PUBLIC_API_URL
        : process.env.NODE_ENV === "production"
        ? "http://api:4000"
        : "http://localhost:4000");

    return [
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
