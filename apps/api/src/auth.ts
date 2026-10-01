// apps/api/src/auth.ts
// Better Auth server configuration with Drizzle adapter & password auth.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@ledger/db";
import * as schema from "@ledger/db/schema";
import { isNull } from "drizzle-orm";

export const auth = betterAuth({
  secret: process.env["BETTER_AUTH_SECRET"] ?? "calmcoins_production_super_secret_auth_key_minimum_32_chars_long",
  baseURL: process.env["BETTER_AUTH_URL"] ?? "https://calmcoins.com",
  basePath: "/api/auth",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  trustedOrigins: [
    process.env["WEB_URL"] ?? "https://calmcoins.com",
    process.env["BETTER_AUTH_URL"] ?? "https://calmcoins.com",
    "https://calmcoins.com",
    "https://www.calmcoins.com",
    "http://calmcoins.com",
    "http://www.calmcoins.com",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:4000",
    "http://api:4000",
  ],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
  },
  advanced: {
    crossSubDomainCookies: {
      enabled: false,
    },
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    },
  },
  onAPIError: {
    onError(error, ctx) {
      console.error("Detailed Better Auth Error:", error);
    },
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

            if (systemCats.length > 0) {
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
            } else {
              // Fallback to static seed table from @ledger/core if DB system categories table is empty
              const { STATIC_DEFAULT_CATEGORIES } = await import("@ledger/core");

              const topLevels = STATIC_DEFAULT_CATEGORIES.filter((c) => !c.parentId);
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
                    sortOrder: 0,
                  })
                  .returning({ id: schema.categories.id });

                if (inserted) {
                  parentMap.set(top.id, inserted.id);
                }
              }

              const subCategories = STATIC_DEFAULT_CATEGORIES.filter((c) => c.parentId);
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
                    sortOrder: 0,
                  });
                }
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
