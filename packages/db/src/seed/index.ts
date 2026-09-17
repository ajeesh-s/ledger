// packages/db/src/seed/index.ts
// Seeds system default categories into the database.
// Also creates a demo user if DEMO_SEED=true.

import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import { SYSTEM_CATEGORIES } from "./system-categories.js";
import { categories, users } from "../schema/index.js";
import { eq, isNull } from "drizzle-orm";

export async function seedSystemCategories(db: any) {
  console.log("🌱 Seeding system default categories...");

  for (const catSeed of SYSTEM_CATEGORIES) {
    // Check if top-level category already exists
    const [existingParent] = await db
      .select()
      .from(categories)
      .where(isNull(categories.userId))
      .where(eq(categories.name, catSeed.name));

    let parentId = existingParent?.id;

    if (!parentId) {
      const [inserted] = await db
        .insert(categories)
        .values({
          userId: null,
          parentId: null,
          kind: catSeed.kind,
          name: catSeed.name,
          iconKey: catSeed.iconKey,
          colour: catSeed.colour,
          sortOrder: catSeed.sortOrder,
        })
        .returning({ id: categories.id });
      parentId = inserted.id;
    }

    // Insert subcategories
    if (catSeed.children && catSeed.children.length > 0) {
      for (const childSeed of catSeed.children) {
        const [existingChild] = await db
          .select()
          .from(categories)
          .where(isNull(categories.userId))
          .where(eq(categories.name, childSeed.name))
          .where(eq(categories.parentId, parentId));

        if (!existingChild) {
          await db.insert(categories).values({
            userId: null,
            parentId: parentId,
            kind: childSeed.kind,
            name: childSeed.name,
            iconKey: childSeed.iconKey,
            colour: childSeed.colour,
            sortOrder: childSeed.sortOrder,
          });
        }
      }
    }
  }

  console.log("✅ System default categories seeded successfully.");
}

export async function runSeed(databaseUrl?: string) {
  const connectionString = databaseUrl ?? process.env["DATABASE_URL"];

  if (connectionString && !connectionString.startsWith("pglite://")) {
    const pool = new pg.Pool({ connectionString });
    const db = drizzlePg(pool);
    await seedSystemCategories(db);
    await pool.end();
  } else {
    const client = new PGlite("./.pglite-data");
    const db = drizzlePglite(client);
    await seedSystemCategories(db);
  }
}

// Executable directly: `pnpm exec tsx src/seed/index.ts`
if (process.argv[1] && process.argv[1].endsWith("index.ts")) {
  runSeed().catch((err) => {
    console.error("❌ Seeding failed:", err);
    process.exit(1);
  });
}
