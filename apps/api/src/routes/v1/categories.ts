// apps/api/src/routes/v1/categories.ts
// Categories CRUD — system defaults as baseline + full user customization for category names and subcategories

import type { FastifyInstance } from "fastify";
import { db, categories, eq, or, and, isNull } from "@ledger/db";
import { STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";

const CreateCategorySchema = z.object({
  name: z.string().min(1).max(100),
  kind: z.enum(["income", "expense"]),
  parentId: z.string().nullable().optional(),
  iconKey: z.string().default("IconTag"),
  colour: z.string().default("#1D5E4A"),
  sortOrder: z.number().int().optional(),
});

const UpdateCategorySchema = CreateCategorySchema.partial();

export async function categoriesRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/categories — Fetch active categories (System default baselines + User customized categories)
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;

    // 1. Fetch all categories for this specific user (active & archived)
    const userCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.userId, authReq.user.id));

    const activeUserCategories = userCategories.filter((c: any) => !c.isArchived);
    const archivedUserCategories = userCategories.filter((c: any) => c.isArchived);

    // Sets for suppressed/archived defaults
    const archivedIds = new Set(archivedUserCategories.map((c: any) => c.id));
    const archivedNames = new Set(archivedUserCategories.map((c: any) => `${c.kind}:${c.name.toLowerCase()}`));

    // 2. Fetch system default categories from DB (userId IS NULL)
    const systemDefaultsInDb = await db
      .select()
      .from(categories)
      .where(and(isNull(categories.userId), eq(categories.isArchived, false)))
      .orderBy(categories.sortOrder);

    const resultCategoriesMap = new Map<string, any>();

    // Add system defaults from DB if not suppressed by user
    for (const sysCat of systemDefaultsInDb) {
      const nameKey = `${sysCat.kind}:${sysCat.name.toLowerCase()}`;
      if (!archivedIds.has(sysCat.id) && !archivedNames.has(nameKey)) {
        resultCategoriesMap.set(sysCat.id, {
          ...sysCat,
          isSystemDefault: true,
          isEditable: true,
        });
      }
    }

    // Add static fallback defaults if missing from DB and not suppressed
    for (const sc of STATIC_DEFAULT_CATEGORIES) {
      const nameKey = `${sc.kind}:${sc.name.toLowerCase()}`;
      if (!resultCategoriesMap.has(sc.id) && !archivedIds.has(sc.id) && !archivedNames.has(nameKey)) {
        resultCategoriesMap.set(sc.id, {
          ...sc,
          isSystemDefault: true,
          isEditable: true,
        });
      }
    }

    // User-owned customized categories override defaults
    for (const uCat of activeUserCategories) {
      resultCategoriesMap.set(uCat.id, {
        ...uCat,
        isSystemDefault: false,
        isEditable: true,
      });
    }

    return { data: Array.from(resultCategoriesMap.values()) };
  });

  // POST /v1/categories — Create custom category or subcategory
  app.post("/", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const body = CreateCategorySchema.parse(req.body);

    const [newCat] = await db
      .insert(categories)
      .values({
        userId: authReq.user.id,
        parentId: body.parentId ?? null,
        kind: body.kind,
        name: body.name,
        iconKey: body.iconKey,
        colour: body.colour,
        sortOrder: body.sortOrder ?? 0,
      })
      .returning();

    return reply.status(201).send({
      data: {
        ...newCat,
        isSystemDefault: false,
        isEditable: true,
      },
    });
  });

  // PATCH /v1/categories/:id — Update any category name or subcategory
  app.patch("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };
    const body = UpdateCategorySchema.parse(req.body);

    // Check if category exists for this user or as a default base
    const [existingUserCat] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, authReq.user.id)))
      .limit(1);

    if (existingUserCat) {
      // Direct update of user-owned category
      const [updated] = await db
        .update(categories)
        .set({
          ...body,
          updatedAt: new Date(),
        })
        .where(eq(categories.id, id))
        .returning();

      return { data: { ...updated, isEditable: true } };
    }

    // Check if it's a default base category
    const [existingSystemCat] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);

    const staticDefault = STATIC_DEFAULT_CATEGORIES.find((sc) => sc.id === id);
    const baseSource = existingSystemCat || staticDefault;

    if (baseSource) {
      // Fork/create a user-owned category with the user's updated name & subcategory properties!
      const [userCopy] = await db
        .insert(categories)
        .values({
          userId: authReq.user.id,
          parentId: body.parentId !== undefined ? (body.parentId === "none" ? null : body.parentId) : baseSource.parentId,
          kind: body.kind ?? baseSource.kind,
          name: body.name ?? baseSource.name,
          iconKey: body.iconKey ?? baseSource.iconKey,
          colour: body.colour ?? baseSource.colour,
          sortOrder: body.sortOrder ?? 0,
        })
        .returning();

      return { data: { ...userCopy, isEditable: true } };
    }

    return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Category not found." } });
  });

  // DELETE /v1/categories/:id — Delete/Archive category for user
  app.delete("/:id", async (req, reply) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params as { id: string };

    const [existingUserCat] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, authReq.user.id)))
      .limit(1);

    if (existingUserCat) {
      await db
        .update(categories)
        .set({ isArchived: true, updatedAt: new Date() })
        .where(eq(categories.id, id));

      return { success: true };
    }

    // For system defaults, archive or mark hidden
    const [existingSystemCat] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);

    const staticDefault = STATIC_DEFAULT_CATEGORIES.find((sc) => sc.id === id);
    const baseSource = existingSystemCat || staticDefault;

    if (baseSource) {
      await db
        .insert(categories)
        .values({
          userId: authReq.user.id,
          parentId: baseSource.parentId,
          kind: baseSource.kind,
          name: baseSource.name,
          iconKey: baseSource.iconKey,
          colour: baseSource.colour,
          isArchived: true,
        });

      return { success: true };
    }

    return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Category not found." } });
  });
}
