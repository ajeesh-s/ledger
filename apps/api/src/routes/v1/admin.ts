// apps/api/src/routes/v1/admin.ts — Admin Backoffice Management API

import type { FastifyInstance } from "fastify";
import { db, users, userModules, userSubscriptions, transactions, ledgerAccounts, categories, issueReports, eq, and, or, desc, sql } from "@ledger/db";
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from "./issues.js";
import { iconKeyField, parseBody } from "./validation.js";
import { isDemoEmail } from "./demo.js";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";

// Better Auth user ids are random strings, not UUIDs (only the seeded admin has a UUID).
const MODULE_KEYS = ["debt", "subscriptions", "insights", "multi_currency", "reports", "goals", "sinking_funds", "attachments"] as const;

const ToggleModuleSchema = z.object({
  userId: z.string().min(1).max(64),
  moduleKey: z.enum(MODULE_KEYS),
  isEnabled: z.boolean(),
});

const UpdateRoleSchema = z.object({
  userId: z.string().min(1).max(64),
  role: z.enum(["user", "admin", "super_admin"]),
});

export async function adminRoutes(app: FastifyInstance) {
  // Pre-handler auth check
  app.addHook("preHandler", requireAuth);

  // Helper middleware check for admin/super_admin role
  const ensureAdmin = (req: AuthenticatedRequest, reply: any) => {
    // Role only — an email address must never grant admin rights (anyone can sign up with any address).
    if (req.user.role !== "admin" && req.user.role !== "super_admin") {
      reply.status(403).send({ error: { code: "FORBIDDEN", message: "Admin privileges required." } });
      return false;
    }
    return true;
  };

  // GET /v1/admin/stats — System Backoffice Metrics & KPIs
  app.get("/stats", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    // Throwaway "Try the demo" accounts are not real users.
    const allUsers = (await db.select().from(users)).filter((u: any) => !isDemoEmail(u.email));
    const allTx = await db.select().from(transactions);
    const allAccounts = await db.select().from(ledgerAccounts);
    const allSubs = await db.select().from(userSubscriptions);

    return {
      data: {
        totalUsers: allUsers.length,
        adminUsersCount: allUsers.filter((u: any) => u.role === "admin" || u.role === "super_admin").length,
        standardUsersCount: allUsers.filter((u: any) => u.role !== "admin" && u.role !== "super_admin").length,
        unverifiedUsersCount: allUsers.filter((u: any) => !u.emailVerified).length,
        totalTransactionsLogged: allTx.length,
        totalAccountsManaged: allAccounts.length,
        activeSubscriptionsCount: allSubs.filter((s: any) => s.status === "active").length,
        openIssuesCount: Number(
          (
            await db
              .select({ c: sql<number>`count(*)` })
              .from(issueReports)
              .where(or(eq(issueReports.status, "open"), eq(issueReports.status, "in_progress")))
          )[0]?.c ?? 0
        ),
      },
    };
  });

  // GET /v1/admin/users — List all system users with their active feature modules & subscriptions
  app.get("/users", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    // Throwaway "Try the demo" accounts are not real users.
    const allUsers = (await db.select().from(users)).filter((u: any) => !isDemoEmail(u.email));
    const allModules = await db.select().from(userModules);
    const allSubs = await db.select().from(userSubscriptions);

    const userList = allUsers.map((u: any) => {
      const uModules = allModules.filter((m: any) => m.userId === u.id);

      // Every module is free and on by default; explicit user_modules rows act as admin feature-flag overrides.
      const featureFlags = {
        debt: uModules.find((m: any) => m.moduleKey === "debt")?.isEnabled ?? true,
        subscriptions: uModules.find((m: any) => m.moduleKey === "subscriptions")?.isEnabled ?? true,
        insights: uModules.find((m: any) => m.moduleKey === "insights")?.isEnabled ?? true,
        multi_currency: uModules.find((m: any) => m.moduleKey === "multi_currency")?.isEnabled ?? true,
        reports: uModules.find((m: any) => m.moduleKey === "reports")?.isEnabled ?? true,
        goals: uModules.find((m: any) => m.moduleKey === "goals")?.isEnabled ?? true,
        sinking_funds: uModules.find((m: any) => m.moduleKey === "sinking_funds")?.isEnabled ?? true,
        attachments: uModules.find((m: any) => m.moduleKey === "attachments")?.isEnabled ?? true,
      };

      return {
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        emailVerified: !!u.emailVerified,
        baseCurrency: u.baseCurrency,
        baselineIncomeMinor: u.baselineIncomeMinor ? u.baselineIncomeMinor.toString() : "0",
        paydayAnchorDay: u.paydayAnchorDay,
        createdAt: u.createdAt,
        featureFlags,
      };
    });

    return { data: userList };
  });

  // POST /v1/admin/users/modules — Toggle specific feature flag module for a user
  app.post("/users/modules", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const parsed = ToggleModuleSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: { code: "VALIDATION_ERROR", message: "Invalid module toggle." } });
    }
    const body = parsed.data;

    const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, body.userId)).limit(1);
    if (!target) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "User not found." } });
    }

    await db
      .insert(userModules)
      .values({
        userId: body.userId,
        moduleKey: body.moduleKey,
        isEnabled: body.isEnabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [userModules.userId, userModules.moduleKey],
        set: { isEnabled: body.isEnabled, updatedAt: new Date() },
      });

    return { success: true, message: `Module '${body.moduleKey}' set to ${body.isEnabled}` };
  });

  // PATCH /v1/admin/users/verify — Mark a user's email as verified without the email link
  // (e.g. the email never arrived). Idempotent.
  app.patch("/users/verify", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const parsed = z.object({ userId: z.string().min(1).max(64) }).safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: { code: "VALIDATION_ERROR", message: "Pick a valid user." } });
    }

    const [updated] = await db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, parsed.data.userId))
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "User not found." } });
    }

    return { data: { id: updated.id, email: updated.email, emailVerified: updated.emailVerified } };
  });

  // PATCH /v1/admin/users/role — Change user role (User vs Admin)
  app.patch("/users/role", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const parsed = UpdateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: { code: "VALIDATION_ERROR", message: "Invalid role change." } });
    }
    const body = parsed.data;

    const [updated] = await db
      .update(users)
      .set({ role: body.role, updatedAt: new Date() })
      .where(eq(users.id, body.userId))
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "User not found." } });
    }

    return { data: { id: updated.id, email: updated.email, name: updated.name, role: updated.role } };
  });

  // GET /v1/admin/categories — List system default categories & subcategories (userId IS NULL)
  app.get("/categories", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const defaultCats = await db
      .select()
      .from(categories)
      .where(sql`user_id IS NULL`)
      .orderBy(categories.sortOrder, categories.name);

    return { data: defaultCats };
  });

  // POST /v1/admin/categories — Create a new system default category or subcategory
  app.post("/categories", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const CategorySchema = z.object({
      name: z.string().min(1).max(100),
      kind: z.enum(["income", "expense"]),
      parentId: z.string().nullable().optional(),
      iconKey: iconKeyField.default("IconTag"),
      colour: z.string().default("#10B981"),
      sortOrder: z.number().int().optional(),
    });

    const body = CategorySchema.parse(req.body);

    const [newCat] = await db
      .insert(categories)
      .values({
        userId: null,
        parentId: body.parentId ?? null,
        kind: body.kind,
        name: body.name,
        iconKey: body.iconKey,
        colour: body.colour,
        sortOrder: body.sortOrder ?? 0,
      })
      .returning();

    return reply.status(201).send({ data: newCat });
  });

  // PATCH /v1/admin/categories/:id — Update system default category
  app.patch("/categories/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const { id } = req.params as { id: string };
    const UpdateSchema = z.object({
      name: z.string().min(1).max(100).optional(),
      kind: z.enum(["income", "expense"]).optional(),
      parentId: z.string().nullable().optional(),
      iconKey: iconKeyField.optional(),
      colour: z.string().optional(),
      sortOrder: z.number().int().optional(),
      isArchived: z.boolean().optional(),
    });

    const body = UpdateSchema.parse(req.body);

    const [updated] = await db
      .update(categories)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), sql`user_id IS NULL`))
      .returning();

    if (!updated) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "System default category not found." } });
    }

    return { data: updated };
  });

  // DELETE /v1/admin/categories/:id — Archive system default category
  app.delete("/categories/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    const { id } = req.params as { id: string };

    const [archived] = await db
      .update(categories)
      .set({ isArchived: true, updatedAt: new Date() })
      .where(and(eq(categories.id, id), sql`user_id IS NULL`))
      .returning();

    if (!archived) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "System default category not found." } });
    }

    return { success: true, message: `Archived category ${archived.name}` };
  });

  // GET /v1/admin/account-templates — List standard default Account Envelope templates
  app.get("/account-templates", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;

    return {
      data: [
        { id: "tmpl_checking", name: "Checking Account", type: "checking", description: "Primary operational cash envelope for income & bills" },
        { id: "tmpl_savings", name: "Emergency Savings", type: "savings", description: "High-yield reserve envelope for unexpected expenses" },
        { id: "tmpl_credit", name: "Credit Line", type: "credit", description: "Revolving credit line or card envelope" },
        { id: "tmpl_cash", name: "Cash Wallet", type: "cash", description: "Physical cash envelope for day-to-day petty cash" },
      ],
    };
  });

  // ─── Reported issues ─────────────────────────────────────────────────────

  const IssueQuerySchema = z.object({
    status: z.enum([...ISSUE_STATUSES, "active", "all"] as [string, ...string[]]).default("active"),
    type: z.enum([...ISSUE_TYPES, "all"] as [string, ...string[]]).default("all"),
    search: z.string().trim().max(200).optional(),
  });

  const UpdateIssueSchema = z
    .object({
      status: z.enum(ISSUE_STATUSES, { errorMap: () => ({ message: "Choose a valid status." }) }).optional(),
      priority: z.enum(ISSUE_PRIORITIES, { errorMap: () => ({ message: "Choose a valid priority." }) }).optional(),
      adminNote: z
        .string()
        .transform((s) => s.trim())
        .pipe(z.string().max(2000, "Keep the reply under 2000 characters."))
        .nullable()
        .optional(),
    })
    .refine((v) => v.status !== undefined || v.priority !== undefined || v.adminNote !== undefined, {
      message: "Nothing to update.",
    });

  // GET /v1/admin/issues — All reports with reporter details. status=active means open + in progress.
  app.get("/issues", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;
    const q = parseBody(IssueQuerySchema, req.query);

    const conditions = [];
    if (q.status === "active") conditions.push(or(eq(issueReports.status, "open"), eq(issueReports.status, "in_progress")));
    else if (q.status !== "all") conditions.push(eq(issueReports.status, q.status));
    if (q.type !== "all") conditions.push(eq(issueReports.type, q.type));
    if (q.search) {
      const like = `%${q.search.toLowerCase()}%`;
      conditions.push(
        or(
          sql`LOWER(${issueReports.title}) LIKE ${like}`,
          sql`LOWER(${issueReports.description}) LIKE ${like}`,
          sql`LOWER(${users.email}) LIKE ${like}`
        )
      );
    }

    const rows = await db
      .select({ issue: issueReports, reporterName: users.name, reporterEmail: users.email })
      .from(issueReports)
      .leftJoin(users, eq(users.id, issueReports.userId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(issueReports.createdAt))
      .limit(500);

    const counts = await db
      .select({ status: issueReports.status, c: sql<number>`count(*)` })
      .from(issueReports)
      .groupBy(issueReports.status);

    return {
      data: rows.map((r: any) => ({ ...r.issue, reporterName: r.reporterName, reporterEmail: r.reporterEmail })),
      meta: { counts: Object.fromEntries(counts.map((c: any) => [c.status, Number(c.c)])) },
    };
  });

  // PATCH /v1/admin/issues/:id — Change status / priority / reply to the reporter.
  app.patch("/issues/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    if (!ensureAdmin(authReq, reply)) return;
    const { id } = req.params as { id: string };
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Report not found." } });
    }
    const body = parseBody(UpdateIssueSchema, req.body);

    const [existing] = await db.select().from(issueReports).where(eq(issueReports.id, id)).limit(1);
    if (!existing) return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Report not found." } });

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (body.priority !== undefined) patch["priority"] = body.priority;
    if (body.adminNote !== undefined) patch["adminNote"] = body.adminNote || null;
    if (body.status !== undefined) {
      patch["status"] = body.status;
      const done = body.status === "resolved" || body.status === "closed";
      patch["resolvedAt"] = done ? existing.resolvedAt ?? new Date() : null;
      patch["resolvedBy"] = done ? existing.resolvedBy ?? authReq.user.id : null;
    }

    const [updated] = await db.update(issueReports).set(patch).where(eq(issueReports.id, id)).returning();
    return { data: updated };
  });
}

