"use client";

/**
 * Resolves lucide icon names to components with three tiers, so pages only pay for what they show:
 *   1. STATIC_CATEGORY_ICONS — bundled with CategoryAvatar (defaults + legacy targets), render on the server.
 *   2. The curated catalogue (~500 icons) — one lazy chunk, loaded the first time an avatar needs an icon
 *      outside tier 1, or when the picker opens.
 *   3. Any other lucide export — lucide's per-icon dynamic imports, for keys typed into the API directly.
 * Resolved icons are cached at module level, so after the first load they render synchronously.
 */

import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { STATIC_CATEGORY_ICONS } from "./category-icons-static";

const resolved = new Map<string, LucideIcon | null>();
let cataloguePromise: Promise<Readonly<Record<string, LucideIcon>>> | null = null;
let catalogue: Readonly<Record<string, LucideIcon>> | null = null;

/** Loads the full catalogue chunk (idempotent). The picker calls this when it opens. */
export function preloadCatalogueIcons(): Promise<Readonly<Record<string, LucideIcon>>> {
  if (!cataloguePromise) {
    cataloguePromise = import("./category-icon-components").then((m) => {
      catalogue = m.CATALOGUE_ICON_COMPONENTS;
      return catalogue;
    });
    // Let a later call retry after a network hiccup.
    cataloguePromise.catch(() => {
      cataloguePromise = null;
    });
  }
  return cataloguePromise;
}

/** Component for a lucide name if it is available right now; undefined = not loaded yet; null = not an icon. */
export function getIconSync(name: string): LucideIcon | null | undefined {
  const s = STATIC_CATEGORY_ICONS[name];
  if (s) return s;
  const c = catalogue?.[name];
  if (c) return c;
  return resolved.get(name);
}

const normalise = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, "");

async function loadAnyLucide(name: string): Promise<LucideIcon | null> {
  const { default: imports } = await import("lucide-react/dynamicIconImports");
  const wanted = normalise(name);
  const kebab = Object.keys(imports).find((k) => normalise(k) === wanted);
  if (!kebab) return null;
  const mod = (await imports[kebab as keyof typeof imports]()) as unknown as { default?: LucideIcon };
  return mod.default ?? null;
}

/** Loads a lucide icon by export name, caching the result (null when it doesn't exist). */
export async function loadIcon(name: string): Promise<LucideIcon | null> {
  const sync = getIconSync(name);
  if (sync !== undefined) return sync;
  let icon: LucideIcon | null = null;
  try {
    const cat = await preloadCatalogueIcons();
    icon = cat[name] ?? (await loadAnyLucide(name));
  } catch {
    icon = null;
  }
  resolved.set(name, icon);
  return icon;
}

/**
 * The icon component for a lucide name. Returns undefined while it is loading (render a placeholder of
 * the same size) and null if no such icon exists (render the fallback).
 */
export function useLucideIcon(name: string): LucideIcon | null | undefined {
  const sync = getIconSync(name);
  const [loaded, setLoaded] = useState<{ name: string; icon: LucideIcon | null } | null>(null);
  useEffect(() => {
    if (sync !== undefined) return;
    let alive = true;
    void loadIcon(name).then((icon) => {
      if (alive) setLoaded({ name, icon });
    });
    return () => {
      alive = false;
    };
  }, [name, sync]);
  if (sync !== undefined) return sync;
  return loaded?.name === name ? loaded.icon : undefined;
}
