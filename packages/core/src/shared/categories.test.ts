import { describe, it, expect } from "vitest";
import { STATIC_DEFAULT_CATEGORIES as DEFAULTS, LEGACY_V1_DEFAULT_CATEGORIES as LEGACY } from "./categories";

describe("default category taxonomy", () => {
  it("has unique ids and unique names per kind", () => {
    expect(new Set(DEFAULTS.map((c) => c.id)).size).toBe(DEFAULTS.length);
    const keys = DEFAULTS.map((c) => `${c.kind}:${c.name.toLowerCase()}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("follows the id, icon, colour and naming conventions", () => {
    for (const c of DEFAULTS) {
      expect(c.id).toMatch(c.kind === "expense" ? /^cat_exp_[a-z0-9_]+$/ : /^cat_inc_[a-z0-9_]+$/);
      expect(c.iconKey).toMatch(/^Icon[A-Za-z0-9]{1,48}$/);
      expect(c.colour).toMatch(/^#[0-9A-F]{6}$/);
      expect(c.name.length).toBeLessThanOrEqual(28);
      expect(c.description.length).toBeGreaterThan(0);
    }
  });

  it("nests subcategories one level deep under a parent of the same kind, listed after it", () => {
    const byId = new Map(DEFAULTS.map((c, i) => [c.id, { c, i }]));
    for (const [i, c] of DEFAULTS.entries()) {
      if (!c.parentId) continue;
      const parent = byId.get(c.parentId);
      expect(parent, c.id).toBeDefined();
      expect(parent!.c.parentId).toBeNull();
      expect(parent!.c.kind).toBe(c.kind);
      expect(parent!.i).toBeLessThan(i);
    }
  });

  it("is sorted essentials first, Miscellaneous last, income after expenses", () => {
    const orders = DEFAULTS.map((c) => c.sortOrder);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
    const expenseTops = DEFAULTS.filter((c) => c.kind === "expense" && !c.parentId).map((c) => c.name);
    expect(expenseTops.slice(0, 3)).toEqual(["Housing", "Utilities & Bills", "Groceries"]);
    expect(expenseTops.at(-1)).toBe("Miscellaneous");
    expect(expenseTops.length).toBeGreaterThanOrEqual(18);
    expect(DEFAULTS.filter((c) => c.kind === "income" && !c.parentId).length).toBeGreaterThanOrEqual(6);
  });

  it("keeps every v1 default id, so existing data maps onto the new taxonomy", () => {
    for (const old of LEGACY) {
      const now = DEFAULTS.find((c) => c.id === old.id);
      expect(now, old.id).toBeDefined();
      expect(now!.kind).toBe(old.kind);
      expect(!!now!.parentId).toBe(!!old.parentId);
    }
  });
});
