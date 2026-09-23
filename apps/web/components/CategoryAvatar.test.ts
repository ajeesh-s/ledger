// apps/web/components/CategoryAvatar.test.ts

import { describe, expect, it } from "vitest";
import { CATEGORY_ICON_LIBRARY } from "./CategoryAvatar";

describe("CategoryAvatar Icon Library Unit Tests", () => {
  it("contains fallback IconTag component in icon library", () => {
    const iconTag = CATEGORY_ICON_LIBRARY.find((item) => item.key === "IconTag");
    expect(iconTag).toBeDefined();
    expect(iconTag?.label).toContain("Tag");
  });

  it("contains financial category icons for all taxonomies", () => {
    const keys = CATEGORY_ICON_LIBRARY.map((item) => item.key);
    expect(keys).toContain("IconHome");
    expect(keys).toContain("IconShoppingCart");
    expect(keys).toContain("IconBriefcase");
    expect(keys).toContain("IconPigMoney");
  });

  it("has valid Lucide icon mapping entries", () => {
    expect(CATEGORY_ICON_LIBRARY.length).toBeGreaterThan(20);
    for (const item of CATEGORY_ICON_LIBRARY) {
      expect(item.key).toBeDefined();
      expect(item.label).toBeDefined();
      expect(item.icon).toBeDefined();
    }
  });
});
