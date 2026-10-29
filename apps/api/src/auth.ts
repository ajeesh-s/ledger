// apps/api/src/auth.ts
// Better Auth server configuration with Drizzle adapter & password auth.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@ledger/db";
import * as schema from "@ledger/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { randomUUID } from "crypto";
import { emailVerificationRequired, sendEmail } from "./email/email.js";
import { verificationEmail } from "./email/templates.js";

/** How long a verification link stays valid. */
export const VERIFICATION_LINK_HOURS = 24;

const IS_PRODUCTION = process.env.NODE_ENV === "production";

if (IS_PRODUCTION && !process.env["BETTER_AUTH_SECRET"]) {
  console.warn(
    "⚠️  BETTER_AUTH_SECRET is not set — falling back to a value that is public in the source code, " +
      "so sessions can be forged. Set BETTER_AUTH_SECRET (openssl rand -hex 32) and restart."
  );
}

export const TRUSTED_ORIGINS = [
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
];

const isApiOnlyOrigin = (o: string) => /:4000$/.test(o) || /\/\/api(:|$)/.test(o);

/**
 * Public address of the web app for links in emails. Auth always goes through the website
 * (it forwards /api/auth/* to the API), so links must never point at the API host itself.
 * Prefers the browser's Origin (only when trusted), then WEB_URL / APP_URL, then BETTER_AUTH_URL.
 */
export function publicAppOrigin(request?: Request | undefined): string {
  const origin = request?.headers?.get("origin")?.replace(/\/+$/, "");
  if (origin && TRUSTED_ORIGINS.includes(origin) && !isApiOnlyOrigin(origin)) return origin;
  for (const candidate of [process.env["APP_URL"], process.env["WEB_URL"], process.env["BETTER_AUTH_URL"]]) {
    const v = candidate?.trim().replace(/\/+$/, "");
    if (v && !isApiOnlyOrigin(v) && !(IS_PRODUCTION && /localhost|127\.0\.0\.1/.test(v))) return v;
  }
  return IS_PRODUCTION ? "https://www.calmcoins.com" : "http://localhost:3000";
}

/** Rewrites a Better Auth link (built from BETTER_AUTH_URL) onto the public web app address. */
export function toPublicLink(url: string, request?: Request | undefined): string {
  const u = new URL(url);
  // Rebuild on the public origin (editing .host in place would keep the old port, e.g. :4000).
  return new URL(`${u.pathname}${u.search}${u.hash}`, `${publicAppOrigin(request)}/`).toString();
}

if (IS_PRODUCTION) {
  const configured = process.env["BETTER_AUTH_URL"] ?? "";
  if (/localhost|127\.0\.0\.1|:4000/.test(configured)) {
    console.warn(
      `⚠️  BETTER_AUTH_URL is "${configured}". It should be your website address (e.g. https://www.calmcoins.com) — ` +
        "auth runs through the website. Email links are corrected automatically, but please update it."
    );
  }
}

/** "Sign in with Google" is on only when both credentials are configured. */
export const GOOGLE_SIGN_IN_ENABLED = Boolean(
  process.env["GOOGLE_CLIENT_ID"]?.trim() && process.env["GOOGLE_CLIENT_SECRET"]?.trim()
);

export const auth = betterAuth({
  secret: process.env["BETTER_AUTH_SECRET"] ?? "calmcoins_production_super_secret_auth_key_minimum_32_chars_long",
  // Local dev defaults to the web app's origin so cookies work over plain http://localhost.
  baseURL: process.env["BETTER_AUTH_URL"] ?? (IS_PRODUCTION ? "https://calmcoins.com" : "http://localhost:3000"),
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
  trustedOrigins: TRUSTED_ORIGINS,
  ...(GOOGLE_SIGN_IN_ENABLED
    ? {
        socialProviders: {
          google: {
            clientId: process.env["GOOGLE_CLIENT_ID"]!.trim(),
            clientSecret: process.env["GOOGLE_CLIENT_SECRET"]!.trim(),
            // Google must return to the website (which forwards /api/auth/* to the API), whatever BETTER_AUTH_URL says.
            redirectURI: `${publicAppOrigin()}/api/auth/callback/google`,
            prompt: "select_account" as const,
          },
        },
      }
    : {}),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    // New accounts must confirm their email before they can sign in.
    // (Existing users were marked verified once when this was introduced — see seed.ts.)
    requireEmailVerification: emailVerificationRequired(),
  },
  emailVerification: {
    sendOnSignUp: true,
    // Clicking the link signs the user straight in.
    autoSignInAfterVerification: true,
    expiresIn: VERIFICATION_LINK_HOURS * 60 * 60,
    sendVerificationEmail: async ({ user, url }, request) => {
      // Better Auth builds `url` from BETTER_AUTH_URL; point it at the public website instead.
      url = toPublicLink(url, request);
      // Not awaited by the caller's response timing: a slow or failing email provider must not
      // reveal whether an address exists, and errors are logged instead of failing sign-up.
      void sendEmail(verificationEmail({ to: user.email, name: user.name, url, expiresHours: VERIFICATION_LINK_HOURS })).catch(
        (err) => console.error("✉️  Verification email failed:", err?.message ?? err)
      );
    },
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
            // Give the new user their own copy of every active system default category (falls back to
            // the static table if the system defaults haven't been seeded). Two inserts: parents, then subs.
            type Def = {
              id: string;
              parentId: string | null;
              kind: "expense" | "income";
              name: string;
              iconKey: string;
              colour: string;
              description: string | null;
              sortOrder: number;
            };
            let defs: Def[] = await db
              .select()
              .from(schema.categories)
              .where(and(isNull(schema.categories.userId), eq(schema.categories.isArchived, false)));
            if (defs.length === 0) {
              const { STATIC_DEFAULT_CATEGORIES } = await import("@ledger/core");
              defs = STATIC_DEFAULT_CATEGORIES;
            }

            const newIds = new Map<string, string>(defs.map((c) => [c.id, randomUUID()]));
            const toRow = (c: Def, parentId: string | null) => ({
              id: newIds.get(c.id)!,
              userId: user.id,
              parentId,
              kind: c.kind,
              name: c.name,
              iconKey: c.iconKey,
              colour: c.colour,
              description: c.description,
              sortOrder: c.sortOrder,
            });
            const parents = defs.filter((c) => !c.parentId).map((c) => toRow(c, null));
            // Subcategories whose parent is archived/missing are skipped, as before.
            const subs = defs
              .filter((c) => c.parentId && newIds.has(c.parentId) && !defs.find((p) => p.id === c.parentId)?.parentId)
              .map((c) => toRow(c, newIds.get(c.parentId!)!));
            if (parents.length > 0) await db.insert(schema.categories).values(parents);
            if (subs.length > 0) await db.insert(schema.categories).values(subs);
          } catch (err) {
            console.error("Failed to seed user default categories:", err);
          }
        },
      },
    },
  },
});
