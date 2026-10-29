// apps/web/components/CategoryAvatar.test.ts

import { describe, expect, it } from "vitest";
import * as Lucide from "lucide-react";
import { STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import {
  LEGACY_ICON_ALIASES,
  canonicalAvatarKey,
  isValidAvatarKey,
  firstGrapheme,
  iconNameFromKey,
  parseAvatarKey,
} from "@/lib/category-icon-keys";
import { ICON_CATALOGUE, ICON_CATALOGUE_BY_NAME, ICON_GROUPS } from "@/lib/category-icon-catalogue";
import { CATALOGUE_ICON_COMPONENTS } from "@/lib/category-icon-components";
import { STATIC_CATEGORY_ICONS } from "@/lib/category-icons-static";
import { EMOJI_CATALOGUE, EMOJI_GROUPS } from "@/lib/category-emoji";
import { searchEntries, suggestEntries } from "@/lib/category-avatar-search";
import { CATEGORY_COLOURS } from "@/lib/category-colours";

const lucide = Lucide as unknown as Record<string, unknown>;
const isLucide = (name: string) => typeof lucide[name] === "object" || typeof lucide[name] === "function";

// Every Tabler-style key the app has ever stored (current defaults, git history, old 32-icon picker).
const LEGACY_KEYS = [
  "IconActivity", "IconApple", "IconAward", "IconBarbell", "IconBasket", "IconBolt", "IconBook", "IconBook2",
  "IconBriefcase", "IconBuildingBank", "IconBurger", "IconBus", "IconCar", "IconCash", "IconCertificate",
  "IconChalkboard", "IconCode", "IconCoffee", "IconCreditCard", "IconDeviceDesktop", "IconDeviceGamepad2",
  "IconDeviceTv", "IconDog", "IconDroplet", "IconEye", "IconFlame", "IconFlower", "IconGamepad", "IconGasStation",
  "IconGift", "IconHanger", "IconHeart", "IconHeartHandshake", "IconHome", "IconHomeCheck", "IconKey", "IconLaptop",
  "IconLifebuoy", "IconMotorbike", "IconMovie", "IconPackage", "IconPalette", "IconParking", "IconPhone",
  "IconPigMoney", "IconPill", "IconPlane", "IconPlus", "IconReceipt", "IconRefresh", "IconSchool", "IconScissors",
  "IconShield", "IconShoppingBag", "IconShoppingCart", "IconSparkles", "IconStethoscope", "IconTag", "IconTools",
  "IconToolsKitchen2", "IconToothbrush", "IconTrain", "IconTrendingUp", "IconUser", "IconWifi", "IconWrench",
];

describe("avatar key parsing", () => {
  it("parses Icon<LucideName> keys", () => {
    expect(parseAvatarKey("IconShoppingCart")).toEqual({ kind: "icon", name: "ShoppingCart" });
    expect(parseAvatarKey("IconUtensilsCrossed")).toEqual({ kind: "icon", name: "UtensilsCrossed" });
  });

  it("parses emoji keys, keeping multi-codepoint emoji whole", () => {
    expect(parseAvatarKey("emoji:🍕")).toEqual({ kind: "emoji", emoji: "🍕" });
    expect(parseAvatarKey("emoji:👨‍👩‍👧")).toEqual({ kind: "emoji", emoji: "👨‍👩‍👧" });
    expect(parseAvatarKey("emoji:🇬🇧")).toEqual({ kind: "emoji", emoji: "🇬🇧" });
    expect(parseAvatarKey("emoji: ☕ extra")).toEqual({ kind: "emoji", emoji: "☕" });
    expect(firstGrapheme("🏳️‍🌈x")).toBe("🏳️‍🌈");
  });

  it("falls back to Tag for empty, junk and non-emoji emoji keys", () => {
    for (const k of [undefined, null, "", "   ", "emoji:", "emoji:abc", "not a key", "Icon-lower", "icon"]) {
      expect(parseAvatarKey(k)).toEqual({ kind: "icon", name: "Tag" });
    }
  });

  it("resolves every legacy key to a real lucide icon", () => {
    for (const key of [...LEGACY_KEYS, ...Object.keys(LEGACY_ICON_ALIASES)]) {
      const name = iconNameFromKey(key)!;
      expect(isLucide(name), `${key} → ${name}`).toBe(true);
    }
  });

  it("keeps the old picker's look for legacy keys", () => {
    expect(iconNameFromKey("IconBurger")).toBe("Utensils");
    expect(iconNameFromKey("IconPigMoney")).toBe("PiggyBank");
    expect(iconNameFromKey("IconHanger")).toBe("Shirt");
    expect(iconNameFromKey("IconTools")).toBe("Wrench");
    expect(iconNameFromKey("IconHome")).toBe("House");
    expect(iconNameFromKey("IconBolt")).toBe("Zap");
  });

  it("every legacy key resolves to a catalogue icon (no full-lucide fallback needed)", () => {
    for (const key of LEGACY_KEYS) expect(ICON_CATALOGUE_BY_NAME.has(iconNameFromKey(key)!), key).toBe(true);
  });

  it("the keys the old 32-icon picker stored render without lazy loading", () => {
    const OLD_PICKER = ["IconTag", "IconShoppingCart", "IconHome", "IconBurger", "IconCoffee", "IconCar", "IconGasStation", "IconBus", "IconPlane", "IconHeart", "IconStethoscope", "IconDeviceTv", "IconMovie", "IconWifi", "IconPhone", "IconSchool", "IconBriefcase", "IconBuildingBank", "IconCreditCard", "IconPigMoney", "IconGift", "IconSparkles", "IconScissors", "IconHanger", "IconApple", "IconDog", "IconKey", "IconShield", "IconReceipt", "IconFlame", "IconTools", "IconPackage"];
    for (const key of OLD_PICKER) expect(STATIC_CATEGORY_ICONS[iconNameFromKey(key)!], key).toBeDefined();
  });

  it("no legacy alias hides a catalogue icon (picking it must render it)", () => {
    for (const e of ICON_CATALOGUE) expect(iconNameFromKey(e.key), e.key).toBe(e.name);
  });

  it("canonicalises keys", () => {
    expect(canonicalAvatarKey("IconBurger")).toBe("IconUtensils");
    expect(canonicalAvatarKey("emoji:🍕")).toBe("emoji:🍕");
    expect(canonicalAvatarKey("")).toBe("IconTag");
  });
});

describe("icon catalogue", () => {
  it("every catalogue key is accepted by the API rule", () => {
    for (const e of ICON_CATALOGUE) expect(isValidAvatarKey(e.key), e.key).toBe(true);
  });

  it("has hundreds of unique, grouped icons", () => {
    expect(ICON_CATALOGUE.length).toBeGreaterThanOrEqual(300);
    expect(ICON_CATALOGUE.length).toBeLessThanOrEqual(520);
    expect(new Set(ICON_CATALOGUE.map((e) => e.key)).size).toBe(ICON_CATALOGUE.length);
    for (const e of ICON_CATALOGUE) {
      expect(e.key).toBe(`Icon${e.name}`);
      expect(e.label.length).toBeGreaterThan(0);
      expect(e.keywords.length, e.name).toBeGreaterThan(0);
      expect(ICON_GROUPS).toContain(e.group);
    }
  });

  it("only uses icons that exist in the installed lucide-react", () => {
    const missing = ICON_CATALOGUE.filter((e) => !isLucide(e.name)).map((e) => e.name);
    expect(missing).toEqual([]);
  });

  it("the lazy component map matches the catalogue exactly", () => {
    expect(Object.keys(CATALOGUE_ICON_COMPONENTS).sort()).toEqual(ICON_CATALOGUE.map((e) => e.name).sort());
    for (const e of ICON_CATALOGUE) expect(CATALOGUE_ICON_COMPONENTS[e.name]).toBe(lucide[e.name]);
  });

  it("the eager (static) set is a subset of the catalogue", () => {
    for (const name of Object.keys(STATIC_CATEGORY_ICONS)) expect(ICON_CATALOGUE_BY_NAME.has(name), name).toBe(true);
  });
});

describe("default categories", () => {
  const keys = [...new Set(STATIC_DEFAULT_CATEGORIES.map((c) => c.iconKey))];

  it("every default iconKey resolves to a catalogue icon", () => {
    const unresolved = keys.filter((k) => {
      const name = iconNameFromKey(k);
      return !name || !ICON_CATALOGUE_BY_NAME.has(name);
    });
    expect(unresolved).toEqual([]);
  });

  it("every default iconKey is bundled eagerly, so default lists never flash", () => {
    const lazy = keys.filter((k) => !STATIC_CATEGORY_ICONS[iconNameFromKey(k) ?? ""]);
    expect(lazy).toEqual([]);
  });
});

describe("emoji catalogue", () => {
  it("has hundreds of unique, grouped emoji with keywords", () => {
    expect(EMOJI_CATALOGUE.length).toBeGreaterThanOrEqual(300);
    expect(EMOJI_CATALOGUE.length).toBeLessThanOrEqual(600);
    expect(new Set(EMOJI_CATALOGUE.map((e) => e.emoji)).size).toBe(EMOJI_CATALOGUE.length);
    for (const e of EMOJI_CATALOGUE) {
      expect(EMOJI_GROUPS).toContain(e.group);
      expect(e.keywords.length).toBeGreaterThan(0);
      // Each entry is exactly one emoji and round-trips through the key parser.
      expect(parseAvatarKey(e.key), e.emoji).toEqual({ kind: "emoji", emoji: e.emoji });
      // …and the API accepts it (same rule as apps/api iconKeyField).
      expect(isValidAvatarKey(e.key), e.key).toBe(true);
    }
  });
});

describe("search and suggestions", () => {
  it("finds coffee for 'Coffee' in both libraries", () => {
    expect(suggestEntries(ICON_CATALOGUE, "Coffee").map((e) => e.name)).toContain("Coffee");
    expect(suggestEntries(EMOJI_CATALOGUE, "Coffee shops").map((e) => e.emoji)).toContain("☕");
  });

  it("suggests sensible icons for common category names", () => {
    const top = (name: string) => suggestEntries(ICON_CATALOGUE, name, 6).map((e) => e.name);
    expect(top("Groceries")).toContain("ShoppingCart");
    expect(top("Rent")).toContain("Key");
    expect(top("Gym membership")).toContain("Dumbbell");
    expect(top("Pets")).toContain("PawPrint");
  });

  it("search needs every word to match and ranks labels first", () => {
    const res = searchEntries(ICON_CATALOGUE, "shopping cart");
    expect(res[0]?.name).toBe("ShoppingCart");
    expect(searchEntries(ICON_CATALOGUE, "zzzzqqq")).toEqual([]);
    expect(searchEntries(EMOJI_CATALOGUE, "pizza")[0]?.emoji).toBe("🍕");
  });

  it("an empty query returns everything", () => {
    expect(searchEntries(ICON_CATALOGUE, "  ").length).toBe(ICON_CATALOGUE.length);
  });
});

describe("colour palette", () => {
  it("has 16–24 unique hex colours", () => {
    expect(CATEGORY_COLOURS.length).toBeGreaterThanOrEqual(16);
    expect(CATEGORY_COLOURS.length).toBeLessThanOrEqual(24);
    expect(new Set(CATEGORY_COLOURS.map((c) => c.hex.toLowerCase())).size).toBe(CATEGORY_COLOURS.length);
    for (const c of CATEGORY_COLOURS) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
  });
});
