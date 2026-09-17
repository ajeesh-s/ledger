// packages/db/src/index.ts
// Database singleton supporting both PGlite (zero-dep local) and Postgres (production).

import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePGlite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import * as schema from "./schema/index.js";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultPgliteDir = path.resolve(__dirname, "../.pglite-data");

const DATABASE_URL = process.env["DATABASE_URL"];

let dbInstance: any;

if (DATABASE_URL && (DATABASE_URL.startsWith("postgres://") || DATABASE_URL.startsWith("postgresql://")) && !DATABASE_URL.includes("localhost:5432")) {
  const pool = new Pool({
    connectionString: DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  dbInstance = drizzleNode(pool, { schema });
} else {
  // Use shared embedded PGlite directory for local development and testing
  const pgliteDataDir = process.env["PGLITE_DATA_DIR"] || defaultPgliteDir;
  const pglite = new PGlite(pgliteDataDir);
  dbInstance = drizzlePGlite(pglite, { schema });
}

export const db = dbInstance;
export type DB = typeof db;

// Re-export schema and drizzle operators for convenience
export * from "./schema/index.js";
export { eq, and, or, gte, lte, desc, isNull, isNotNull, sql, inArray } from "drizzle-orm";
