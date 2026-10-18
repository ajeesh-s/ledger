// apps/api/src/server.ts
// Entry point — starts the network listener. Separate from app.ts for testability.

import { buildApp } from "./app.js";
import { logEmailConfig } from "./email/email.js";

const PORT = Number(process.env["API_PORT"] ?? 4000);
const HOST = process.env["API_HOST"] ?? "0.0.0.0";

async function start() {
  const app = await buildApp();
  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`🚀 API listening on http://${HOST}:${PORT}`);
    logEmailConfig();
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
