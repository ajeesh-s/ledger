import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    // The whole suite runs from one address; the production limit (100/min) would throttle it.
    env: { RATE_LIMIT_MAX: "100000" },
  },
  resolve: {
    alias: {
      "@ledger/core": path.resolve(__dirname, "../../packages/core/src/index.ts"),
      "@ledger/db/schema": path.resolve(__dirname, "../../packages/db/src/schema/index.ts"),
      "@ledger/db": path.resolve(__dirname, "../../packages/db/src/index.ts"),
      "@ledger/schema": path.resolve(__dirname, "../../packages/schema/src/index.ts"),
    },
  },
});
