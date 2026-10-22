// apps/api/src/routes/v1/index.ts
import type { FastifyInstance } from "fastify";
import { usersRoutes } from "./users.js";
import { settingsRoutes } from "./settings.js";
import { accountsRoutes } from "./accounts.js";
import { categoriesRoutes } from "./categories.js";
import { transactionsRoutes } from "./transactions.js";
import { budgetRoutes } from "./budget.js";
import { debtsRoutes } from "./debts.js";
import { insightsRoutes } from "./insights.js";
import { subscriptionsRoutes } from "./subscriptions.js";
import { dashboardRoutes } from "./dashboard.js";
import { adminRoutes } from "./admin.js";
import { issuesRoutes } from "./issues.js";
import { demoRoutes, registerDemoGuards } from "./demo.js";

export async function v1Routes(app: FastifyInstance) {
  app.get("/", async () => ({ version: "1.0.0", status: "ok" }));
  registerDemoGuards(app);
  await app.register(dashboardRoutes, { prefix: "/dashboard" });
  await app.register(usersRoutes, { prefix: "/users" });
  await app.register(settingsRoutes, { prefix: "/settings" });
  await app.register(accountsRoutes, { prefix: "/accounts" });
  await app.register(categoriesRoutes, { prefix: "/categories" });
  await app.register(transactionsRoutes, { prefix: "/transactions" });
  await app.register(budgetRoutes, { prefix: "/budget" });
  await app.register(debtsRoutes, { prefix: "/debts" });
  await app.register(insightsRoutes, { prefix: "/insights" });
  await app.register(subscriptionsRoutes, { prefix: "/subscriptions" });
  await app.register(adminRoutes, { prefix: "/admin" });
  await app.register(issuesRoutes, { prefix: "/issues" });
  // Public (no auth): "Try the demo — no sign-up". Rate-limited per IP.
  await app.register(demoRoutes, { prefix: "/demo" });
}
