// apps/api/src/middleware/auth.ts
// Fastify authentication preHandler using Better Auth session validation with dev fallback.

import type { FastifyRequest, FastifyReply } from "fastify";
import { auth } from "../auth.js";
import { db, users, eq } from "@ledger/db";

export type AuthenticatedRequest = FastifyRequest & {
  user: {
    id: string;
    email: string;
    name: string;
    role: "user" | "admin" | "super_admin";
    baseCurrency?: string;
  };
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
};

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
    // 1. DEV ONLY: Header-based User Persona switching for Testing & no-session workflows
    //    NEVER runs in production (NODE_ENV === "production")
    if (process.env.NODE_ENV !== "production") {
      const userEmailHeader = (req.headers["x-user-email"] as string | undefined) || (req.headers["authorization"]?.replace("Bearer ", ""));
      if (userEmailHeader && userEmailHeader.includes("@")) {
        const [headerUser] = await db.select().from(users).where(eq(users.email, userEmailHeader.trim())).limit(1);
        if (headerUser) {
          (req as AuthenticatedRequest).user = {
            id: headerUser.id,
            email: headerUser.email,
            name: headerUser.name,
            role: headerUser.role as "user" | "admin" | "super_admin",
            baseCurrency: headerUser.baseCurrency,
          };
          (req as AuthenticatedRequest).session = {
            id: `session-${headerUser.id}`,
            userId: headerUser.id,
            expiresAt: new Date(Date.now() + 86400000),
          };
          return;
        }
      }
    }

    // 2. Better Auth Session Validation (real session cookie/token check)
    if (!process.env.VITEST) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === "string") {
          headers.set(key, value);
        } else if (Array.isArray(value)) {
          headers.set(key, value.join(", "));
        }
      }

      let session: any = null;
      try {
        session = await auth.api.getSession({ headers });
      } catch (sessionErr) {
        // Better Auth session lookup error — fall through to 401
      }

      if (session && session.user) {
        // Better Auth's session only carries its own user fields (id, email, name…), not our custom
        // columns. Read role and base currency from the database — the source of truth, and role
        // changes then apply immediately instead of after the session cookie cache expires.
        const [dbUser] = await db
          .select({ role: users.role, baseCurrency: users.baseCurrency, name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, session.user.id))
          .limit(1);
        if (!dbUser) {
          reply.status(401).send({ error: { code: "UNAUTHORIZED", message: "Authentication required." } });
          return;
        }
        (req as AuthenticatedRequest).user = {
          id: session.user.id,
          email: dbUser.email,
          name: dbUser.name,
          role: (dbUser.role as "user" | "admin" | "super_admin") ?? "user",
          baseCurrency: dbUser.baseCurrency,
        };
        (req as AuthenticatedRequest).session = session.session as any;
        return;
      }
    }

    // No session and no dev persona → 401. (The old dev fallback silently signed every visitor in as
    // the super admin, which made signed-out states and wrong passwords look like they "worked".)
    reply.status(401).send({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required.",
      },
    });
  } catch (err: any) {
    console.error("REQUIRE_AUTH_ERROR:", err);
    reply.status(401).send({
      error: {
        code: "UNAUTHORIZED",
        message: err.message || "Authentication required.",
      },
    });
  }
}
