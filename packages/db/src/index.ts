// packages/db/src/index.ts
// Database singleton supporting both PGlite (zero-dep local) and Postgres (production).

import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePGlite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import * as schema from "./schema/index";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultPgliteDir = path.resolve(__dirname, "../.pglite-data");

const DATABASE_URL = process.env["DATABASE_URL"];

const globalForDb = globalThis as unknown as {
  db: any;
  pglite: any;
};

if (!globalForDb.db) {
  if (DATABASE_URL && (DATABASE_URL.startsWith("postgres://") || DATABASE_URL.startsWith("postgresql://"))) {
    // Real PostgreSQL — used for both local development with a local DB and production
    const isLocalOrDocker =
      DATABASE_URL.includes("localhost") ||
      DATABASE_URL.includes("127.0.0.1") ||
      DATABASE_URL.includes("@db:") ||
      DATABASE_URL.includes("@postgres:") ||
      DATABASE_URL.includes("sslmode=disable");
    const pool = new Pool({
      connectionString: DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: isLocalOrDocker ? false : { rejectUnauthorized: false },
    });
    globalForDb.db = drizzleNode(pool, { schema });
  } else {
    // PGlite fallback — zero-config embedded DB for CI / quick local dev without Postgres
    try {
      const pgliteDataDir = process.env["PGLITE_DATA_DIR"] || defaultPgliteDir;
      globalForDb.pglite = process.env.VITEST ? new PGlite() : new PGlite(pgliteDataDir);
    } catch (_) {
      globalForDb.pglite = new PGlite();
    }
    globalForDb.db = drizzlePGlite(globalForDb.pglite, { schema });
  }
}

export const db = globalForDb.db;
export type DB = typeof db;

// Re-export schema and drizzle operators for convenience
export * from "./schema/index";
export { seed } from "./seed";
export { upgradeCategoryTaxonomyV2, type TaxonomyUpgradeResult } from "./category-taxonomy";
export { eq, and, or, gte, lte, desc, isNull, isNotNull, sql, inArray } from "drizzle-orm";
