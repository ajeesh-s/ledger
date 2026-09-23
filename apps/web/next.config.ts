import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typedRoutes: true,
  transpilePackages: ["@ledger/ui", "@ledger/core", "@ledger/schema"],
};

export default nextConfig;
