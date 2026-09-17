// apps/api/src/app.ts
// Fastify application factory — separate from server.ts so tests can import
// the app without starting a real network listener.

import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { toNodeHandler } from "better-auth/node";
import { errorHandler } from "./plugins/error-handler.js";
import { v1Routes } from "./routes/v1/index.js";
import { auth } from "./auth.js";

// Ensure BigInt values serialize to JSON strings safely
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env["LOG_LEVEL"] ?? "info",
    },
  });

  // ─── Plugins ────────────────────────────────────────────────────────────
  await app.register(cors, {
    origin: process.env["WEB_URL"] ?? "http://localhost:3000",
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });

  // ─── Error handler ──────────────────────────────────────────────────────
  app.setErrorHandler(errorHandler);

  // ─── Health check ────────────────────────────────────────────────────────
  app.get("/health", async () => ({ status: "ok", timestamp: new Date().toISOString() }));

  // ─── Better Auth handler ──────────────────────────────────────────────────
  app.all("/api/auth/*", async (req, reply) => {
    return toNodeHandler(auth)(req.raw, reply.raw);
  });

  // ─── API v1 routes ────────────────────────────────────────────────────────
  await app.register(v1Routes, { prefix: "/v1" });

  return app;
}
