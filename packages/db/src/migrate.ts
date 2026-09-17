// packages/db/src/migrate.ts
// Programmatic database migration runner.
// Supports standard Postgres (node-postgres) or PGlite WASM engine.

import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import * as schema from "./schema/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.resolve(__dirname, "migrations");

export async function runMigrations(databaseUrl?: string) {
  const connectionString = databaseUrl ?? process.env["DATABASE_URL"];

  if (connectionString && !connectionString.startsWith("pglite://")) {
    console.log(`📦 Running migrations on Postgres: ${connectionString.replace(/:[^:@]+@/, ":***@")}`);
    const pool = new pg.Pool({ connectionString });
    const db = drizzlePg(pool, { schema });
    await migratePg(db, { migrationsFolder });
    await pool.end();
    console.log("✅ Postgres migrations complete.");
  } else {
    console.log("📦 Running migrations on PGlite WASM engine...");
    const client = new PGlite("./.pglite-data");
    const db = drizzlePglite(client, { schema });
    await migratePglite(db, { migrationsFolder });
    console.log("✅ PGlite migrations complete.");
  }
}

// Allow direct execution: `node dist/migrate.js` or `tsx src/migrate.ts`
if (process.argv[1] && process.argv[1].endsWith("migrate.ts")) {
  runMigrations().catch((err) => {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  });
}
