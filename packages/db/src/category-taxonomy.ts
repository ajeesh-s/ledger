// packages/db/src/category-taxonomy.ts
// Upgrades an existing database from the v1 default categories to the v2 taxonomy
// (STATIC_DEFAULT_CATEGORIES in @ledger/core). Runs once at startup via seed.ts, but is idempotent on
// its own: running it again changes nothing.
//
// Safety rules:
//  - Never deletes a row and never changes which category a transaction/subscription/budget points at.
//  - System defaults (user_id NULL): rows still carrying a v1 default name are renamed in place (same id,
//    so references keep working); icon/colour only change if they are still the v1 default; missing
//    defaults are inserted.
//  - Per user: only copies the user did NOT customise are touched (exact v1 name + same kind). Icon/colour
//    change only if still the v1 default. Missing defaults are added as user-owned copies — never when
//    the user already has (or archived) a category with that kind + name, so nothing is duplicated or
//    resurrected. Subcategories of a group the user archived are added archived (stays hidden).
//  - Users that never received their own copies (older accounts, demo users) keep using the system
//    defaults; only their archived/forked rows are renamed so hiding a default keeps working.

import { randomUUID } from "crypto";
import { STATIC_DEFAULT_CATEGORIES, LEGACY_V1_DEFAULT_CATEGORIES, type StaticCategory } from "@ledger/core";
import { categories } from "./schema/index";
import { eq, isNull, sql } from "drizzle-orm";

type Row = {
  id: string;
  userId: string | null;
  parentId: string | null;
  kind: string;
  name: string;
  iconKey: string;
  colour: string;
  description: string | null;
  sortOrder: number;
  isArchived: boolean;
};

type Legacy = (typeof LEGACY_V1_DEFAULT_CATEGORIES)[number];

const DEFAULTS = STATIC_DEFAULT_CATEGORIES;
const LEGACY = new Map<string, Legacy>(LEGACY_V1_DEFAULT_CATEGORIES.map((c) => [c.id, c]));
const TOPS = DEFAULTS.filter((d) => !d.parentId);
const SUBS = DEFAULTS.filter((d) => d.parentId);

const norm = (s: string) => s.trim().toLowerCase();
const key = (kind: string, name: string) => `${kind}:${norm(name)}`;
/** Names (normalised, kind-prefixed) that identify a default: its v2 name and its v1 name. */
function defaultKeys(d: StaticCategory): string[] {
  const legacy = LEGACY.get(d.id);
  const keys = [key(d.kind, d.name)];
  if (legacy && norm(legacy.name) !== norm(d.name)) keys.push(key(d.kind, legacy.name));
  return keys;
}
const ALL_DEFAULT_KEYS = new Set(DEFAULTS.flatMap(defaultKeys));
/** A user owning at least this many distinct default names got their own copies at sign-up. */
const COPY_BASED_THRESHOLD = 12;

const selectCols = {
  id: categories.id,
  userId: categories.userId,
  parentId: categories.parentId,
  kind: categories.kind,
  name: categories.name,
  iconKey: categories.iconKey,
  colour: categories.colour,
  description: categories.description,
  sortOrder: categories.sortOrder,
  isArchived: categories.isArchived,
};

/** Applies all row changes in a single UPDATE … FROM (VALUES …). */
async function applyUpdates(tx: any, changed: Row[]) {
  if (changed.length === 0) return;
  for (let i = 0; i < changed.length; i += 200) {
    const values = sql.join(
      changed
        .slice(i, i + 200)
        .map(
          (r) =>
            sql`(${r.id}::uuid, ${r.name}::text, ${r.iconKey}::text, ${r.colour}::text, ${r.description}::text, ${r.sortOrder}::int, ${r.parentId}::uuid)`
        ),
      sql`, `
    );
    await tx.execute(sql`UPDATE categories AS c
      SET name = v.name, icon_key = v.icon_key, colour = v.colour, description = v.description,
          sort_order = v.sort_order, parent_id = v.parent_id, updated_at = now()
      FROM (VALUES ${values}) AS v(id, name, icon_key, colour, description, sort_order, parent_id)
      WHERE c.id = v.id`);
  }
}

async function insertRows(tx: any, rows: Row[]) {
  for (let i = 0; i < rows.length; i += 200) {
    await tx.insert(categories).values(rows.slice(i, i + 200));
  }
}

/**
 * Brings one owner's rows (a user's, or the system defaults when userId is null) up to v2.
 * `copyBased`: also add missing defaults and move subcategories to their new parent.
 */
async function upgradeOwner(tx: any, userId: string | null, rows: Row[], copyBased: boolean) {
  const original = new Map(rows.map((r) => [r.id, JSON.stringify(r)]));
  const live = rows.map((r) => ({ ...r }));
  const isSystem = userId === null;

  // 1. Rename un-customised copies (exact v1 name, same kind) and refresh their untouched icon/colour.
  const copiesOf = new Map<string, Row[]>(); // default id -> rows recognised as that default
  for (const d of DEFAULTS) {
    const legacy = LEGACY.get(d.id);
    // A user's row only counts as a copy of a default if it still has the exact v1 name: a row that
    // already has a brand-new default name was created by the user and is never touched. System rows
    // are also matched by their v2 name, so re-running is a no-op.
    const names = [...(legacy ? [legacy.name] : []), ...(isSystem ? [d.name] : [])];
    const matches = live.filter((r) => r.kind === d.kind && names.includes(r.name));
    for (const r of matches) {
      copiesOf.set(d.id, [...(copiesOf.get(d.id) ?? []), r]);
      if (r.name !== d.name) {
        // Another row already has the new name: leave this one as it is rather than create a duplicate.
        if (live.some((o) => o !== r && o.kind === d.kind && norm(o.name) === norm(d.name))) continue;
        r.name = d.name;
      }
      if (legacy && r.iconKey === legacy.iconKey) r.iconKey = d.iconKey;
      if (legacy && r.colour === legacy.colour) r.colour = d.colour;
      if (!r.description) r.description = d.description;
      if (r.sortOrder === 0) r.sortOrder = d.sortOrder;
    }
  }

  const toInsert: Row[] = [];
  if (copyBased) {
    /** The row standing for default `d`: a recognised copy first, else any row with its (old or new) name. */
    const find = (d: StaticCategory): Row | undefined => {
      const keys = new Set(defaultKeys(d));
      const hits = [...(copiesOf.get(d.id) ?? []), ...live.filter((r) => keys.has(key(r.kind, r.name)))];
      const level = (r: Row) => !r.parentId === !d.parentId;
      return hits.find((r) => !r.isArchived && level(r)) ?? hits.find((r) => level(r)) ?? hits.find((r) => !r.isArchived) ?? hits[0];
    };
    const newRow = (d: StaticCategory, parentId: string | null, isArchived = false): Row => {
      const r: Row = {
        id: randomUUID(), userId, parentId, kind: d.kind, name: d.name, iconKey: d.iconKey, colour: d.colour,
        description: d.description, sortOrder: d.sortOrder, isArchived,
      };
      live.push(r);
      toInsert.push(r);
      return r;
    };

    // 2. Make sure every top-level default exists (or is recognisably present under a custom name).
    const parentRow = new Map<string, Row>();
    for (const d of TOPS) {
      let row = find(d);
      if (!row) {
        // The user may have renamed the group: find it through the copies of its v1 subcategories.
        const siblingParentIds = LEGACY_V1_DEFAULT_CATEGORIES.filter((s) => s.parentId === d.id)
          .flatMap((s) => copiesOf.get(s.id) ?? [])
          .filter((s) => !s.isArchived && !!s.parentId)
          .map((s) => s.parentId!);
        row = live.find((r) => siblingParentIds.includes(r.id) && !r.parentId && r.kind === d.kind);
      }
      parentRow.set(d.id, row ?? newRow(d, null));
    }

    // 3. Move un-customised subcategories whose default moved to another group (e.g. Restaurants → Food & Drinks Out).
    for (const d of SUBS) {
      const legacy = LEGACY.get(d.id);
      if (!legacy?.parentId || legacy.parentId === d.parentId) continue;
      const oldParent = parentRow.get(legacy.parentId);
      const newParent = parentRow.get(d.parentId!);
      if (!oldParent || !newParent || newParent.isArchived || newParent.parentId) continue;
      for (const r of copiesOf.get(d.id) ?? []) {
        if (r.parentId === oldParent.id) r.parentId = newParent.id;
      }
    }

    // 4. Add missing subcategories under the right parent (hidden if the user archived that group).
    for (const d of SUBS) {
      if (find(d)) continue;
      const parent = parentRow.get(d.parentId!)!;
      // The group's name is used by one of the user's subcategories: don't nest two levels deep.
      if (parent.parentId) continue;
      newRow(d, parent.id, parent.isArchived);
    }
  }

  const changed = live.filter((r) => original.has(r.id) && original.get(r.id) !== JSON.stringify(r));
  await applyUpdates(tx, changed);
  // Parents first: subcategories reference them.
  await insertRows(tx, [...toInsert.filter((r) => !r.parentId), ...toInsert.filter((r) => r.parentId)]);
  return { updated: changed.length, inserted: toInsert.length };
}

export interface TaxonomyUpgradeResult {
  system: { updated: number; inserted: number };
  usersUpgraded: number;
  usersRenamedOnly: number;
  userRowsUpdated: number;
  userRowsInserted: number;
}

export async function upgradeCategoryTaxonomyV2(db: any): Promise<TaxonomyUpgradeResult> {
  const result: TaxonomyUpgradeResult = {
    system: { updated: 0, inserted: 0 },
    usersUpgraded: 0,
    usersRenamedOnly: 0,
    userRowsUpdated: 0,
    userRowsInserted: 0,
  };

  // a) System defaults.
  await db.transaction(async (tx: any) => {
    const rows: Row[] = await tx.select(selectCols).from(categories).where(isNull(categories.userId));
    result.system = await upgradeOwner(tx, null, rows, true);
  });

  // b) Every user that owns category rows, one short transaction each.
  const owners: { userId: string }[] = await db
    .selectDistinct({ userId: categories.userId })
    .from(categories)
    .where(sql`${categories.userId} IS NOT NULL`);

  for (const { userId } of owners) {
    try {
      await db.transaction(async (tx: any) => {
        const rows: Row[] = await tx.select(selectCols).from(categories).where(eq(categories.userId, userId));
        const ownedDefaults = new Set(rows.map((r) => key(r.kind, r.name)).filter((k) => ALL_DEFAULT_KEYS.has(k)));
        const copyBased = ownedDefaults.size >= COPY_BASED_THRESHOLD;
        const r = await upgradeOwner(tx, userId, rows, copyBased);
        if (copyBased) result.usersUpgraded++;
        else result.usersRenamedOnly++;
        result.userRowsUpdated += r.updated;
        result.userRowsInserted += r.inserted;
      });
    } catch (err: any) {
      // One user's odd data must not block the release; their categories simply stay as they were.
      console.error(`Category taxonomy upgrade failed for user ${userId}:`, err?.message ?? err);
    }
  }
  return result;
}
