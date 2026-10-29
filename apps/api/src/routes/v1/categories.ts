// apps/api/src/routes/v1/categories.ts
// Categories CRUD — system defaults as baseline + full user customization for category names and subcategories

import type { FastifyInstance } from "fastify";
import { db, categories, transactions, userSubscriptions, budgetAllocations, budgetPeriods, eq, or, and, isNull } from "@ledger/db";
import { LEGACY_V1_DEFAULT_CATEGORIES, STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth.js";
import { z } from "zod";
import { colourField, iconKeyField, intField, nameField, parseBody, ValidationError } from "./validation.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KIND_MESSAGE = "Type must be expense or income.";

// "none" / "" are what older clients send for "top level"; treat them as null.
const parentIdField = z
  .union([z.string({ invalid_type_error: "Pick a valid parent category." }), z.null()], {
    errorMap: () => ({ message: "Pick a valid parent category." }),
  })
  .transform((v) => (v === null || v.trim() === "" || v === "none" ? null : v.trim()))
  .optional();

const CreateCategorySchema = z.object({
  name: nameField("a category name"),
  kind: z.enum(["income", "expense"], { errorMap: () => ({ message: KIND_MESSAGE }) }),
  parentId: parentIdField,
  iconKey: iconKeyField.default("IconTag"),
  colour: colourField.default("#1D5E4A"),
  sortOrder: intField(-1_000_000, 1_000_000, "Sort order must be a whole number.").optional(),
});

const UpdateCategorySchema = CreateCategorySchema.partial();

/** An active category the user can see (their own or a system default), or null. */
async function findVisibleCategory(userId: string, id: string) {
  if (!UUID_RE.test(id)) return null;
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), or(eq(categories.userId, userId), isNull(categories.userId))))
    .limit(1);
  return row && !row.isArchived ? row : null;
}

/**
 * Subcategories are one level deep: the parent must exist, be top-level, have the same kind,
 * and not be the category itself. Throws a 400 ValidationError otherwise.
 */
async function assertValidParent(userId: string, parentId: string | null, kind: string, selfId?: string) {
  if (!parentId) return;
  if (selfId && parentId === selfId) throw new ValidationError("A category can't be inside itself.");
  const parent = await findVisibleCategory(userId, parentId);
  if (!parent) throw new ValidationError("That parent category doesn't exist.");
  if (parent.parentId) {
    throw new ValidationError("Pick a top-level category as the parent. Subcategories can't have their own subcategories.");
  }
  if (parent.kind !== kind) {
    throw new ValidationError(`The parent must be ${kind === "income" ? "an income" : "an expense"} category too.`);
  }
}

export async function categoriesRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /v1/categories — Fetch active categories (System default baselines + User customized categories)
  app.get("/", async (req) => {
    const authReq = req as AuthenticatedRequest;

    // 1. Fetch all categories for this specific user (active & archived)
    const userCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.userId, authReq.user.id))
      .orderBy(categories.sortOrder, categories.name);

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

    // Add static fallback defaults only if missing from DB (by id or by kind+name) and not suppressed.
    // Without the name check every system category was returned twice (UUID row + legacy static id).
    const dbDefaultNames = new Set(systemDefaultsInDb.map((c: any) => `${c.kind}:${c.name.toLowerCase()}`));
    for (const sc of STATIC_DEFAULT_CATEGORIES) {
      const nameKey = `${sc.kind}:${sc.name.toLowerCase()}`;
      if (
        !resultCategoriesMap.has(sc.id) &&
        !dbDefaultNames.has(nameKey) &&
        !archivedIds.has(sc.id) &&
        !archivedNames.has(nameKey)
      ) {
        resultCategoriesMap.set(sc.id, {
          ...sc,
          isSystemDefault: true,
          isEditable: true,
        });
      }
    }

    // New users get their own copy of every default (see auth.ts). Hide a default when the user has a
    // copy with the same kind + name — unless the default is still referenced by their data, so nothing
    // ends up with an invisible category.
    const userNameKeys = new Set(activeUserCategories.map((c: any) => `${c.kind}:${c.name.toLowerCase()}`));
    // Users who own a copy of the defaults (anyone who signed up after copies were introduced) manage
    // their categories entirely through those copies, so a default they renamed (e.g. "Housing" → "Home")
    // must not reappear next to it. Same threshold as the taxonomy migration.
    const defaultNameKeys = new Set(
      [...STATIC_DEFAULT_CATEGORIES, ...LEGACY_V1_DEFAULT_CATEGORIES].map((c) => `${c.kind}:${c.name.toLowerCase()}`)
    );
    const ownsDefaultCopies =
      userCategories.filter((c: any) => defaultNameKeys.has(`${c.kind}:${c.name.toLowerCase()}`)).length >= 12;
    if (userNameKeys.size > 0) {
      const [txRefs, subRefs, allocRefs] = await Promise.all([
        db.selectDistinct({ id: transactions.categoryId }).from(transactions).where(eq(transactions.userId, authReq.user.id)),
        db.selectDistinct({ id: userSubscriptions.categoryId }).from(userSubscriptions).where(eq(userSubscriptions.userId, authReq.user.id)),
        db
          .selectDistinct({ id: budgetAllocations.categoryId })
          .from(budgetAllocations)
          .innerJoin(budgetPeriods, eq(budgetAllocations.periodId, budgetPeriods.id))
          .where(eq(budgetPeriods.userId, authReq.user.id)),
      ]);
      const referenced = new Set([...txRefs, ...subRefs, ...allocRefs].map((r: any) => r.id).filter(Boolean));
      for (const [id, cat] of resultCategoriesMap) {
        if ((ownsDefaultCopies || userNameKeys.has(`${cat.kind}:${cat.name.toLowerCase()}`)) && !referenced.has(id)) {
          resultCategoriesMap.delete(id);
        }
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
    const body = parseBody(CreateCategorySchema, req.body);
    await assertValidParent(authReq.user.id, body.parentId ?? null, body.kind);

    const [newCat] = await db
      .insert(categories)
      .values({
        userId: authReq.user.id,
        parentId: body.parentId ?? null,
        kind: body.kind,
        name: body.name,
        iconKey: body.iconKey,
        colour: body.colour,
        // Without an explicit order, new categories go after the defaults (numbered in steps of 10).
        sortOrder: body.sortOrder ?? 10_000,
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
    const body = parseBody(UpdateCategorySchema, req.body);

    // Check if category exists for this user or as a default base
    const [existingUserCat] = UUID_RE.test(id)
      ? await db
          .select()
          .from(categories)
          .where(and(eq(categories.id, id), eq(categories.userId, authReq.user.id)))
          .limit(1)
      : [];

    if (existingUserCat) {
      const kind = body.kind ?? existingUserCat.kind;
      const parentId = body.parentId !== undefined ? body.parentId : existingUserCat.parentId;
      await assertValidParent(authReq.user.id, parentId, kind, id);
      if (parentId || kind !== existingUserCat.kind) {
        // Moving a category that has subcategories would nest them two deep or mix kinds.
        const [child] = await db
          .select({ id: categories.id })
          .from(categories)
          .where(and(eq(categories.parentId, id), eq(categories.userId, authReq.user.id), eq(categories.isArchived, false)))
          .limit(1);
        if (child) {
          throw new ValidationError(
            parentId
              ? "This category has subcategories, so it can't go inside another one."
              : "This category has subcategories, so its type can't change."
          );
        }
      }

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
    const [existingSystemCat] = UUID_RE.test(id)
      ? await db
          .select()
          .from(categories)
          .where(and(eq(categories.id, id), isNull(categories.userId)))
          .limit(1)
      : [];

    const staticDefault = STATIC_DEFAULT_CATEGORIES.find((sc) => sc.id === id);
    const baseSource = existingSystemCat || staticDefault;

    if (baseSource) {
      const kind = body.kind ?? baseSource.kind;
      let parentId = body.parentId !== undefined ? body.parentId : baseSource.parentId;
      // Static fallback defaults point at non-UUID parent ids that can't be stored; keep those top level.
      if (body.parentId === undefined && parentId && !UUID_RE.test(parentId)) parentId = null;
      await assertValidParent(authReq.user.id, parentId, kind, id);

      // Fork/create a user-owned category with the user's updated name & subcategory properties!
      const [userCopy] = await db
        .insert(categories)
        .values({
          userId: authReq.user.id,
          parentId,
          kind,
          name: body.name ?? baseSource.name,
          iconKey: body.iconKey ?? baseSource.iconKey,
          colour: body.colour ?? baseSource.colour,
          description: body.name && body.name !== baseSource.name ? null : (baseSource.description ?? null),
          sortOrder: body.sortOrder ?? baseSource.sortOrder ?? 0,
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
      .where(and(eq(categories.id, id), isNull(categories.userId)))
      .limit(1);

    const staticDefault = STATIC_DEFAULT_CATEGORIES.find((sc) => sc.id === id);
    const baseSource = existingSystemCat || staticDefault;

    if (baseSource) {
      await db
        .insert(categories)
        .values({
          userId: authReq.user.id,
          // Static fallback defaults carry non-UUID parent ids that can't be stored.
          parentId: baseSource.parentId && UUID_RE.test(baseSource.parentId) ? baseSource.parentId : null,
          kind: baseSource.kind,
          name: baseSource.name,
          iconKey: baseSource.iconKey,
          colour: baseSource.colour,
          sortOrder: baseSource.sortOrder ?? 0,
          isArchived: true,
        });

      return { success: true };
    }

    return reply.status(404).send({ error: { code: "NOT_FOUND", message: "Category not found." } });
  });
}
