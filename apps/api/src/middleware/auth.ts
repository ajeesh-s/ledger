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
    role: "user" | "admin";
  };
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
};

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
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
      // Better Auth session lookup error handled by dev fallback
    }

    if (session && session.user) {
      (req as AuthenticatedRequest).user = session.user as any;
      (req as AuthenticatedRequest).session = session.session as any;
      return;
    }

    // Header-based User Persona switching for Testing & Dev
    const userEmailHeader = (req.headers["x-user-email"] as string | undefined) || (req.headers["authorization"]?.replace("Bearer ", ""));
    if (userEmailHeader && userEmailHeader.includes("@")) {
      const [headerUser] = await db.select().from(users).where(eq(users.email, userEmailHeader.trim())).limit(1);
      if (headerUser) {
        (req as AuthenticatedRequest).user = {
          id: headerUser.id,
          email: headerUser.email,
          name: headerUser.name,
          role: headerUser.role as "user" | "admin",
        };
        (req as AuthenticatedRequest).session = {
          id: `session-${headerUser.id}`,
          userId: headerUser.id,
          expiresAt: new Date(Date.now() + 86400000),
        };
        return;
      }
    }

    // Dev Fallback: If no valid session or header, use demo user
    const [demoUser] = await db.select().from(users).where(eq(users.email, "demo@ledger.com")).limit(1);

    if (demoUser) {
      (req as AuthenticatedRequest).user = {
        id: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
        role: demoUser.role as "user" | "admin",
      };
      (req as AuthenticatedRequest).session = {
        id: "dev-session-id",
        userId: demoUser.id,
        expiresAt: new Date(Date.now() + 86400000),
      };
      return;
    }

    return reply.status(401).send({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required to access this resource.",
      },
    });
  } catch (err: any) {
    console.error("requireAuth outer error:", err);
    return reply.status(401).send({
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired authentication session.",
      },
    });
  }
}
