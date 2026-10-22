// apps/api/src/app.ts
// Fastify application factory — separate from server.ts so tests can import
// the app without starting a real network listener.

import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { toNodeHandler } from "better-auth/node";
import { errorHandler } from "./plugins/error-handler";
import { v1Routes } from "./routes/v1/index";
import { auth, GOOGLE_SIGN_IN_ENABLED } from "./auth";
import { seed } from "@ledger/db";

// Ensure BigInt values serialize to JSON strings safely
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

export async function buildApp() {
  // Auto-run DB schema DDL & seed to ensure all PostgreSQL tables exist on server startup (with retries)
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await seed();
      break;
    } catch (seedErr) {
      console.warn(`DB Schema Initialization Attempt ${attempt}/3 Warning:`, seedErr);
      if (attempt < 3) await new Promise((res) => setTimeout(res, 1000));
    }
  }

  const app = Fastify({
    // Only believe X-Forwarded-For from our own reverse proxies (Traefik, the web container) on
    // private networks; otherwise anyone could spoof their IP and dodge rate limits.
    trustProxy: process.env["TRUST_PROXY"]?.trim() || "loopback,linklocal,uniquelocal",
    logger: {
      level: process.env["LOG_LEVEL"] ?? "info",
    },
  });

  // ─── Plugins ────────────────────────────────────────────────────────────
  const allowedOrigins = [
    process.env["WEB_URL"] ?? "http://localhost:3000",
    "http://localhost:3000",
    "http://localhost:3001",
    "https://calmcoins.com",
    "https://www.calmcoins.com",
    "http://calmcoins.com",
  ].filter(Boolean);

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV === "production") {
        cb(null, true);
      } else {
        cb(new Error("Not allowed by CORS"), false);
      }
    },
    credentials: true,
  });

  // General rate limit: 100 requests/min per IP by default (RATE_LIMIT_MAX overrides, e.g. for local e2e runs)
  await app.register(rateLimit, {
    max: Number(process.env["RATE_LIMIT_MAX"] ?? 100),
    timeWindow: "1 minute",
    keyGenerator: (req) => req.ip,
  });

  // ─── Error handler ──────────────────────────────────────────────────────
  app.setErrorHandler(errorHandler);

  // ─── Health check ────────────────────────────────────────────────────────
  app.get("/health", async () => ({ status: "ok", timestamp: new Date().toISOString() }));

  // ─── Better Auth handler ──────────────────────────────────────────────────
  app.all("/api/auth/*", {
    config: {
      rateLimit: {
        max: 20,
        timeWindow: "15 minutes",
        keyGenerator: (req: any) => `auth:${req.ip}`,
        // Only credential-bearing calls (sign-in, sign-up, password reset…) count towards the strict
        // limit. Read-only GETs such as /get-session run on every page load and must not lock users out.
        allowList: (req: any) => req.method === "GET",
        errorResponseBuilder: (_req: any, context: any) => ({
          statusCode: 429,
          code: "RATE_LIMITED",
          message: `Too many authentication attempts. Please try again in ${context.after}.`,
        }),
      },
    },
  }, async (req, reply) => {
    const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
    const host = (req.headers["x-forwarded-host"] as string) || req.headers["host"] || req.hostname;
    const origin = `${proto}://${host}`;
    const url = new URL(req.url, origin);

    const headers = new Headers();
    for (const [key, val] of Object.entries(req.headers)) {
      if (val !== undefined) {
        if (Array.isArray(val)) {
          val.forEach((v) => headers.append(key, v));
        } else {
          headers.set(key, val as string);
        }
      }
    }

    const body = ["GET", "HEAD"].includes(req.method)
      ? undefined
      : typeof req.body === "string"
      ? req.body
      : req.body
      ? JSON.stringify(req.body)
      : undefined;

    const webReq = new Request(url.toString(), {
      method: req.method,
      headers,
      body: body ?? null,
    });

    try {
      const webRes = await auth.handler(webReq);

      reply.status(webRes.status);
      webRes.headers.forEach((value, key) => {
        if (key.toLowerCase() === "set-cookie") {
          reply.header("set-cookie", value);
        } else {
          reply.header(key, value);
        }
      });

      const responseText = await webRes.text();
      return reply.send(responseText);
    } catch (err: any) {
      console.error("Auth Handler Bridge Error:", err);
      return reply.status(500).send({ error: "Authentication failed", details: err?.message || String(err) });
    }
  });

  // ─── API v1 routes ────────────────────────────────────────────────────────
  // Public, non-sensitive feature switches for the sign-in pages.
  app.get("/v1/auth-config", async () => ({ data: { googleSignIn: GOOGLE_SIGN_IN_ENABLED } }));

  await app.register(v1Routes, { prefix: "/v1" });

  return app;
}
