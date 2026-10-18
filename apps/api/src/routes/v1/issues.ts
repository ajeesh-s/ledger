// apps/api/src/routes/v1/issues.ts — Users report bugs / confusing things / ideas; they can follow their status.
// Admins manage reports via /v1/admin/issues (see admin.ts).

import type { FastifyInstance } from "fastify";
import { db, issueReports, eq, desc } from "@ledger/db";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { parseBody } from "./validation.js";

export const ISSUE_TYPES = ["bug", "confusing", "idea"] as const;
export const ISSUE_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export const ISSUE_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const text = (label: string, min: number, max: number) =>
  z
    .string({ required_error: `Add ${label}.`, invalid_type_error: `Add ${label}.` })
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .min(min, min > 1 ? `Add a bit more detail to the ${label.replace(/^(a|an) /, "")} (at least ${min} characters).` : `Add ${label}.`)
        .max(max, `Keep the ${label.replace(/^(a|an) /, "")} under ${max} characters.`)
    );

const short = (max: number) => z.string().trim().max(max).optional();

const CreateIssueSchema = z.object({
  type: z.enum(ISSUE_TYPES, { errorMap: () => ({ message: "Choose what kind of report this is." }) }),
  title: text("a title", 3, 120),
  description: text("a description", 10, 5000),
  pagePath: z
    .string()
    .trim()
    .max(300, "That page address is too long.")
    .regex(/^\/[^\s]*$/, "That page address isn't valid.")
    .optional(),
  // Captured automatically by the app; only these keys are stored, each capped.
  context: z
    .object({
      userAgent: short(400),
      viewport: short(20),
      theme: short(10),
      locale: short(35),
      timezone: short(60),
    })
    .strip()
    .optional(),
});

export async function issuesRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // POST /v1/issues — Report a problem. Limited to 10 reports per 15 minutes per user/IP.
  app.post(
    "/",
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: "15 minutes",
          keyGenerator: (req: any) => `issues:${req.headers["x-user-email"] ?? ""}:${req.ip}`,
          errorResponseBuilder: (_req: any, context: any) => ({
            statusCode: 429,
            code: "RATE_LIMITED",
            message: `You've sent a lot of reports — please try again in ${context.after}.`,
          }),
        },
      },
    },
    async (req, reply) => {
      const authReq = req as AuthenticatedRequest;
      const body = parseBody(CreateIssueSchema, req.body);
      const [issue] = await db
        .insert(issueReports)
        .values({
          userId: authReq.user.id,
          type: body.type,
          title: body.title,
          description: body.description,
          pagePath: body.pagePath ?? null,
          context: body.context ?? null,
        })
        .returning();
      return reply.status(201).send({ data: toPublic(issue) });
    }
  );

  // GET /v1/issues/mine — The signed-in user's own reports, newest first.
  app.get("/mine", async (req) => {
    const authReq = req as AuthenticatedRequest;
    const rows = await db
      .select()
      .from(issueReports)
      .where(eq(issueReports.userId, authReq.user.id))
      .orderBy(desc(issueReports.createdAt))
      .limit(200);
    return { data: rows.map(toPublic) };
  });
}

/** What a reporter may see about their own report (no internal fields like who resolved it). */
function toPublic(r: any) {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    description: r.description,
    pagePath: r.pagePath,
    status: r.status,
    adminNote: r.adminNote,
    resolvedAt: r.resolvedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}
