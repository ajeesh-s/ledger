// apps/api/src/auth.ts
// Better Auth server configuration with Drizzle adapter & password auth.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@ledger/db";
import * as schema from "@ledger/db/schema";
import { isNull } from "drizzle-orm";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            // Copy system default categories to new user
            const systemCats = await db
              .select()
              .from(schema.categories)
              .where(isNull(schema.categories.userId));

            const parentMap = new Map<string, string>(); // oldParentId -> newParentId

            // 1. Insert top-level categories first
            const topLevels = systemCats.filter((c: any) => !c.parentId);
            for (const top of topLevels) {
              const [inserted] = await db
                .insert(schema.categories)
                .values({
                  userId: user.id,
                  parentId: null,
                  kind: top.kind,
                  name: top.name,
                  iconKey: top.iconKey,
                  colour: top.colour,
                  sortOrder: top.sortOrder,
                })
                .returning({ id: schema.categories.id });

              if (inserted) {
                parentMap.set(top.id, inserted.id);
              }
            }

            // 2. Insert subcategories
            const subCategories = systemCats.filter((c: any) => c.parentId);
            for (const sub of subCategories) {
              const newParentId = parentMap.get(sub.parentId!);
              if (newParentId) {
                await db.insert(schema.categories).values({
                  userId: user.id,
                  parentId: newParentId,
                  kind: sub.kind,
                  name: sub.name,
                  iconKey: sub.iconKey,
                  colour: sub.colour,
                  sortOrder: sub.sortOrder,
                });
              }
            }
          } catch (err) {
            console.error("Failed to seed user default categories:", err);
          }
        },
      },
    },
  },
});
