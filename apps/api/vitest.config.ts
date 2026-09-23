import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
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
