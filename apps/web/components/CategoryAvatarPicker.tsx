"use client";

import React, { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Pipette, Search, Smile, Shapes, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CategoryAvatar, EMOJI_FONT_STACK } from "@/components/CategoryAvatar";
import { CATEGORY_COLOURS, HEX_COLOUR_RE, colourName } from "@/lib/category-colours";
import { canonicalAvatarKey, parseAvatarKey } from "@/lib/category-icon-keys";
import { preloadCatalogueIcons } from "@/lib/category-icon-loader";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Library = typeof import("@/lib/category-avatar-library") & {
  /** Icon components for the catalogue (shared with CategoryAvatar's lazy loader — one chunk). */
  CATALOGUE_ICON_COMPONENTS: Readonly<Record<string, LucideIcon>>;
};

let libraryPromise: Promise<Library> | null = null;
/** Loads catalogue data + icon components once (own chunks). Safe to call early, e.g. when a form opens. */
export function preloadAvatarLibrary(): Promise<Library> {
  if (!libraryPromise) {
    libraryPromise = Promise.all([import("@/lib/category-avatar-library"), preloadCatalogueIcons()]).then(
      ([lib, components]) => ({ ...lib, CATALOGUE_ICON_COMPONENTS: components })
    );
    libraryPromise.catch(() => {
      libraryPromise = null;
    });
  }
  return libraryPromise;
}

function useAvatarLibrary(enabled = true): Library | null {
  const [lib, setLib] = useState<Library | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void preloadAvatarLibrary().then((l) => alive && setLib(l));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return lib;
}

/* ── Colour swatches ─────────────────────────────────────────────────── */

export function CategoryColourSwatches({
  value,
  onChange,
  id,
  className,
}: {
  value: string;
  onChange: (hex: string) => void;
  id?: string | undefined;
  className?: string | undefined;
}) {
  const isPreset = CATEGORY_COLOURS.some((c) => c.hex.toLowerCase() === value.toLowerCase());
  const custom = !isPreset && HEX_COLOUR_RE.test(value) ? value : null;
  const swatches = custom ? [{ hex: custom, name: colourName(custom) }, ...CATEGORY_COLOURS] : CATEGORY_COLOURS;
  const groupRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const items = Array.from(groupRef.current?.querySelectorAll<HTMLButtonElement>("[data-swatch]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
    items[next]?.click();
  };

  return (
    <div
      id={id}
      ref={groupRef}
      role="radiogroup"
      aria-label="Colour"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={cn("flex flex-wrap items-center gap-2 rounded-lg outline-none", className)}
    >
      {swatches.map(({ hex, name }) => {
        const active = hex.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            role="radio"
            data-swatch
            aria-checked={active}
            aria-label={name}
            title={name}
            tabIndex={active || (!swatches.some((s) => s.hex.toLowerCase() === value.toLowerCase()) && hex === swatches[0]?.hex) ? 0 : -1}
            onClick={() => onChange(hex)}
            className={cn(
              "relative grid size-8 shrink-0 place-items-center rounded-full outline-none transition-transform duration-150 sm:size-7 motion-reduce:transition-none",
              "ring-offset-2 ring-offset-surface focus-visible:ring-2 focus-visible:ring-accent",
              active ? "scale-105 ring-2 ring-fg/80" : "hover:scale-110"
            )}
            style={{
              backgroundImage: `linear-gradient(145deg, color-mix(in oklab, ${hex} 78%, #fff), ${hex})`,
              boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.08), inset 0 1px 0 rgb(255 255 255 / 0.3)",
            }}
          >
            {active && <Check className="size-4 text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.35)]" strokeWidth={2.75} />}
          </button>
        );
      })}
      <label
        className="relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-dashed sm:size-7 border-line-strong text-fg-3 transition-colors focus-within:ring-2 focus-within:ring-accent hover:border-fg-3 hover:text-fg"
        title="Custom colour"
      >
        <Pipette className="size-3.5" />
        <span className="sr-only">Custom colour</span>
        <input
          type="color"
          value={HEX_COLOUR_RE.test(value) && value.length === 7 ? value : "#10b981"}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

/* ── Picker grid ─────────────────────────────────────────────────────── */

interface PickItem {
  key: string;
  label: string;
}

interface Section {
  id: string;
  title: string;
  items: PickItem[];
}

/** Moves focus between grid items with the arrow keys (by geometry, so it works across sections). */
function moveFocus(container: HTMLElement, key: string): HTMLButtonElement | null {
  const items = Array.from(container.querySelectorAll<HTMLButtonElement>("[data-pick]"));
  const current = document.activeElement as HTMLButtonElement;
  const i = items.indexOf(current);
  if (i < 0) return items[0] ?? null;
  if (key === "ArrowRight") return items[Math.min(i + 1, items.length - 1)] ?? null;
  if (key === "ArrowLeft") return items[Math.max(i - 1, 0)] ?? null;
  if (key === "Home") return items[0] ?? null;
  if (key === "End") return items[items.length - 1] ?? null;
  const cur = current.getBoundingClientRect();
  const cx = cur.left + cur.width / 2;
  const down = key === "ArrowDown";
  // Walk away from the current item until we reach the next row, then pick the closest column.
  let rowTop: number | null = null;
  let best: HTMLButtonElement | null = null;
  let bestDx = Infinity;
  for (let j = down ? i + 1 : i - 1; down ? j < items.length : j >= 0; j += down ? 1 : -1) {
    const r = items[j]!.getBoundingClientRect();
    const sameRow = Math.abs(r.top - cur.top) < cur.height / 2;
    if (sameRow) continue;
    if (rowTop === null) rowTop = r.top;
    if (Math.abs(r.top - rowTop) >= cur.height / 2) break;
    const dx = Math.abs(r.left + r.width / 2 - cx);
    if (dx < bestDx) {
      bestDx = dx;
      best = items[j]!;
    }
  }
  return best ?? current;
}

function PickerGrid({
  sections,
  selectedKey,
  onPick,
  renderItem,
  label,
  emptyText,
}: {
  sections: Section[];
  selectedKey: string;
  onPick: (key: string) => void;
  renderItem: (item: PickItem, selected: boolean) => React.ReactNode;
  label: string;
  emptyText: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const firstKey = sections[0]?.items[0]?.key;
  const hasSelected = sections.some((s) => s.items.some((i) => i.key === selectedKey));
  const tabStop = hasSelected ? selectedKey : firstKey;
  const seenTabStop = { done: false };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key) || !ref.current) return;
    e.preventDefault();
    const next = moveFocus(ref.current, e.key);
    if (next) {
      next.focus();
      next.scrollIntoView({ block: "nearest" });
    }
  };

  if (!sections.length) {
    return <p className="px-2 py-10 text-center text-sm text-fg-3">{emptyText}</p>;
  }

  return (
    <div ref={ref} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="pb-2">
      {sections.map((section) => (
        <section
          key={section.id}
          aria-label={section.title}
          className="[content-visibility:auto]"
          style={{ containIntrinsicSize: `auto ${Math.ceil(section.items.length / 7) * 52 + 36}px` }}
        >
          <h3 className="sticky top-0 z-[1] -mx-1 bg-surface/95 px-1 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-fg-3 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
            {section.title}
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
            {section.items.map((item) => {
              const selected = item.key === selectedKey;
              let isTabStop = false;
              if (!seenTabStop.done && item.key === tabStop) {
                isTabStop = true;
                seenTabStop.done = true;
              }
              return (
                <button
                  key={`${section.id}:${item.key}`}
                  type="button"
                  role="radio"
                  data-pick
                  aria-checked={selected}
                  aria-label={item.label}
                  title={item.label}
                  tabIndex={isTabStop ? 0 : -1}
                  onClick={() => onPick(item.key)}
                  className={cn(
                    "group grid aspect-square min-h-11 place-items-center rounded-xl outline-none transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                    selected ? "bg-surface-2" : "hover:bg-surface-2"
                  )}
                >
                  {renderItem(item, selected)}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ── Picker panel ────────────────────────────────────────────────────── */

export interface CategoryAvatarPickerProps {
  iconKey: string;
  colour: string;
  /** Category name: drives the preview and the "Suggested" row. */
  name?: string | undefined;
  /** Small line under the name in the preview (e.g. "Expense · in Food"). */
  subtitle?: string | undefined;
  onIconKeyChange: (key: string) => void;
  onColourChange: (hex: string) => void;
  className?: string | undefined;
}

export function CategoryAvatarPicker({
  iconKey,
  colour,
  name = "",
  subtitle,
  onIconKeyChange,
  onColourChange,
  className,
}: CategoryAvatarPickerProps) {
  const lib = useAvatarLibrary();
  const parsed = parseAvatarKey(iconKey);
  const selectedKey = canonicalAvatarKey(iconKey);
  const [tab, setTab] = useState<"icons" | "emoji">(parsed.kind === "emoji" ? "emoji" : "icons");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const searchId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);

  const { iconSections, emojiSections, iconCount, emojiCount } = useMemo(() => {
    if (!lib) return { iconSections: [], emojiSections: [], iconCount: 0, emojiCount: 0 };
    const q = deferredQuery.trim();
    const toItem = (e: { key: string; label: string }) => ({ key: e.key, label: e.label });
    if (q) {
      const icons = lib.searchEntries(lib.ICON_CATALOGUE, q).map(toItem);
      const emoji = lib.searchEntries(lib.EMOJI_CATALOGUE, q).map(toItem);
      return {
        iconSections: icons.length ? [{ id: "results", title: `Results · ${icons.length}`, items: icons }] : [],
        emojiSections: emoji.length ? [{ id: "results", title: `Results · ${emoji.length}`, items: emoji }] : [],
        iconCount: icons.length,
        emojiCount: emoji.length,
      };
    }
    const group = <T extends { key: string; label: string; group: string }>(entries: readonly T[], groups: readonly string[]) =>
      groups
        .map((g) => ({ id: g, title: g, items: entries.filter((e) => e.group === g).map(toItem) }))
        .filter((s) => s.items.length);
    const suggestedIcons = lib.suggestEntries(lib.ICON_CATALOGUE, name, 14).map(toItem);
    const suggestedEmoji = lib.suggestEntries(lib.EMOJI_CATALOGUE, name, 14).map(toItem);
    const suggestTitle = name.trim() ? `Suggested for “${name.trim()}”` : "Suggested";
    return {
      iconSections: [
        ...(suggestedIcons.length ? [{ id: "suggested", title: suggestTitle, items: suggestedIcons }] : []),
        ...group(lib.ICON_CATALOGUE, lib.ICON_GROUPS),
      ],
      emojiSections: [
        ...(suggestedEmoji.length ? [{ id: "suggested", title: suggestTitle, items: suggestedEmoji }] : []),
        ...group(lib.EMOJI_CATALOGUE, lib.EMOJI_GROUPS),
      ],
      iconCount: lib.ICON_CATALOGUE.length,
      emojiCount: lib.EMOJI_CATALOGUE.length,
    };
  }, [lib, deferredQuery, name]);

  // Searching: if the chosen tab has nothing but the other does, show the other one.
  const shownTab: "icons" | "emoji" = !deferredQuery.trim()
    ? tab
    : tab === "icons" && iconCount === 0 && emojiCount > 0
      ? "emoji"
      : tab === "emoji" && emojiCount === 0 && iconCount > 0
        ? "icons"
        : tab;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [shownTab, deferredQuery]);

  const renderIcon = useCallback(
    (item: PickItem, selected: boolean) => {
      if (selected) return <CategoryAvatar iconKey={item.key} colour={colour} size={38} />;
      const Icon = lib?.CATALOGUE_ICON_COMPONENTS[item.key.slice(4)];
      return Icon ? (
        <Icon className="size-5 text-fg-2 transition-colors group-hover:text-fg" strokeWidth={1.9} aria-hidden />
      ) : null;
    },
    [lib, colour]
  );

  const renderEmoji = useCallback(
    (item: PickItem, selected: boolean) =>
      selected ? (
        <CategoryAvatar iconKey={item.key} colour={colour} size={38} />
      ) : (
        <span
          aria-hidden
          className="block text-[24px] leading-none transition-transform duration-150 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          style={{ fontFamily: EMOJI_FONT_STACK }}
        >
          {item.key.slice(6)}
        </span>
      ),
    [colour]
  );

  const searching = !!query.trim();
  const tabs = [
    { id: "icons" as const, label: "Icons", icon: Shapes, count: iconCount },
    { id: "emoji" as const, label: "Emoji", icon: Smile, count: emojiCount },
  ];

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      {/* Preview */}
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/50 p-3">
        <CategoryAvatar iconKey={iconKey} colour={colour} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-fg">{name.trim() || "New category"}</p>
          {subtitle && <p className="truncate text-xs text-fg-3">{subtitle}</p>}
        </div>
        <div className="hidden items-center gap-1.5 sm:flex" aria-hidden>
          <CategoryAvatar iconKey={iconKey} colour={colour} size={32} variant="soft" />
          <CategoryAvatar iconKey={iconKey} colour={colour} size={24} shape="circle" />
        </div>
      </div>

      {/* Colour */}
      <div className="-mx-1 overflow-x-auto px-1 py-1 scrollbar-none [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:[mask-image:none]">
        <CategoryColourSwatches value={colour} onChange={onColourChange} className="flex-nowrap sm:flex-wrap" />
      </div>

      {/* Search + tabs */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                const first = scrollRef.current?.querySelector<HTMLButtonElement>("[data-pick]");
                first?.focus();
              }
            }}
            placeholder="Search icons and emoji"
            aria-label="Search icons and emoji"
            autoComplete="off"
            className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-9 text-sm text-fg shadow-card placeholder:text-fg-3 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-fg-3 hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div role="tablist" aria-label="Avatar type" className="flex h-10 shrink-0 items-center gap-0.5 rounded-xl bg-surface-2 p-1">
          {tabs.map((t) => {
            const active = shownTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`${searchId}-panel`}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    setTab(shownTab === "icons" ? "emoji" : "icons");
                    (e.currentTarget.parentElement?.querySelector(`[aria-selected="false"]`) as HTMLElement | null)?.focus();
                  }
                }}
                tabIndex={active ? 0 : -1}
                className={cn(
                  "inline-flex h-full flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-medium outline-none transition-all focus-visible:ring-2 focus-visible:ring-accent sm:flex-none",
                  active ? "bg-surface text-fg shadow-card" : "text-fg-2 hover:text-fg"
                )}
              >
                <t.icon className="size-4" aria-hidden />
                {t.label}
                {searching && lib && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[11px] tabular-nums",
                      active ? "bg-primary-subtle text-primary-subtle-fg" : "bg-surface text-fg-3"
                    )}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid */}
      <div
        ref={scrollRef}
        id={`${searchId}-panel`}
        role="tabpanel"
        aria-label={shownTab === "icons" ? "Icons" : "Emoji"}
        className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1"
      >
        {!lib ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1 pt-9" aria-busy>
            {Array.from({ length: 42 }).map((_, i) => (
              <span key={i} className="aspect-square animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
            ))}
          </div>
        ) : shownTab === "icons" ? (
          <PickerGrid
            label="Icons"
            sections={iconSections}
            selectedKey={selectedKey}
            onPick={onIconKeyChange}
            renderItem={renderIcon}
            emptyText="No icons match. Try another word, or look in Emoji."
          />
        ) : (
          <PickerGrid
            label="Emoji"
            sections={emojiSections}
            selectedKey={selectedKey}
            onPick={onIconKeyChange}
            renderItem={renderEmoji}
            emptyText="No emoji match. Try another word, or look in Icons."
          />
        )}
      </div>
    </div>
  );
}

/* ── Dialog ──────────────────────────────────────────────────────────── */

export function CategoryAvatarPickerDialog({
  open,
  onOpenChange,
  ...rest
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  iconKey: string;
  colour: string;
  name?: string | undefined;
  subtitle?: string | undefined;
  onApply: (value: { iconKey: string; colour: string }) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[88dvh] flex-col gap-4 overflow-hidden sm:h-[min(720px,88dvh)] sm:max-w-xl"
        onOpenAutoFocus={(e) => {
          // Phones: don't pop the keyboard over the grid; desktop: start in search.
          if (window.matchMedia("(max-width: 639px)").matches) {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }
        }}
      >
        {/* Mounted per opening, so the draft starts from the current value each time. */}
        {open && <PickerDialogBody {...rest} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PickerDialogBody({
  iconKey,
  colour,
  name,
  subtitle,
  onApply,
  onClose,
}: {
  iconKey: string;
  colour: string;
  name?: string | undefined;
  subtitle?: string | undefined;
  onApply: (value: { iconKey: string; colour: string }) => void;
  onClose: () => void;
}) {
  const [draftKey, setDraftKey] = useState(iconKey);
  const [draftColour, setDraftColour] = useState(colour);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Icon &amp; colour</DialogTitle>
        <DialogDescription>Pick from hundreds of icons and emoji.</DialogDescription>
      </DialogHeader>
      <CategoryAvatarPicker
        className="flex-1"
        iconKey={draftKey}
        colour={draftColour}
        name={name}
        subtitle={subtitle}
        onIconKeyChange={setDraftKey}
        onColourChange={setDraftColour}
      />
      <DialogFooter className="pt-0">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          onClick={() => {
            onApply({ iconKey: draftKey, colour: draftColour });
            onClose();
          }}
        >
          Use this
        </Button>
      </DialogFooter>
    </>
  );
}

/* ── Form field: suggestions + browse + colours ──────────────────────── */

/**
 * The icon/colour part of a category form: tappable preview, quick suggestions from the name, a
 * "Browse all" button that opens the full picker, and the colour swatches.
 */
export function CategoryAppearanceField({
  iconKey,
  colour,
  name,
  subtitle,
  onIconKeyChange,
  onColourChange,
  iconError,
  colourError,
}: {
  iconKey: string;
  colour: string;
  name: string;
  subtitle?: string | undefined;
  onIconKeyChange: (key: string) => void;
  onColourChange: (hex: string) => void;
  iconError?: string | undefined;
  colourError?: string | undefined;
}) {
  const lib = useAvatarLibrary();
  const [pickerOpen, setPickerOpen] = useState(false);
  const deferredName = useDeferredValue(name);
  const selectedKey = canonicalAvatarKey(iconKey);

  const suggestions = useMemo(() => {
    if (!lib) return [];
    const icons = lib.suggestEntries(lib.ICON_CATALOGUE, deferredName, 5);
    const emoji = lib.suggestEntries(lib.EMOJI_CATALOGUE, deferredName, 2);
    const picks = [...icons, ...emoji].map((e) => ({ key: e.key, label: e.label }));
    if (!picks.length) {
      // Nothing matches the name yet: offer a few friendly all-rounders.
      for (const n of ["ShoppingCart", "House", "UtensilsCrossed", "Car", "Sparkles", "Gift"]) {
        const e = lib.ICON_CATALOGUE_BY_NAME.get(n);
        if (e) picks.push({ key: e.key, label: e.label });
      }
    }
    return picks.filter((p) => p.key !== selectedKey).slice(0, 6);
  }, [lib, deferredName, selectedKey]);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <span id="cat-icon-label" className="text-sm font-medium text-fg">
            Icon
          </span>
          <span className="text-xs text-fg-3">{deferredName.trim() ? "Suggested from the name" : "Type a name for ideas"}</span>
        </div>
        <div id="cat-icon" tabIndex={-1} aria-labelledby="cat-icon-label" aria-invalid={!!iconError} className="flex items-center gap-2 rounded-xl outline-none">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            aria-label="Current icon. Browse all icons and emoji"
            className="relative shrink-0 rounded-[15px] outline-none ring-offset-2 ring-offset-surface focus-visible:ring-2 focus-visible:ring-accent"
          >
            <CategoryAvatar iconKey={iconKey} colour={colour} size={48} />
            <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border border-line bg-surface text-fg-2 shadow-card">
              <ChevronRight className="size-3" strokeWidth={2.5} />
            </span>
          </button>
          <div className="mx-1 h-8 w-px shrink-0 bg-line" aria-hidden />
          <div className="flex w-0 min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1 scrollbar-none">
            {!lib
              ? Array.from({ length: 5 }).map((_, i) => (
                  <span key={i} className="size-10 shrink-0 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
                ))
              : suggestions.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => onIconKeyChange(s.key)}
                    aria-label={`Use ${s.label}`}
                    title={s.label}
                    className="shrink-0 rounded-xl p-0.5 outline-none transition-transform duration-150 hover:scale-105 focus-visible:ring-2 focus-visible:ring-accent motion-reduce:hover:scale-100"
                  >
                    <CategoryAvatar iconKey={s.key} colour={colour} size={36} variant="soft" />
                  </button>
                ))}
          </div>
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setPickerOpen(true)}>
            Browse
          </Button>
        </div>
        {iconError && <p className="text-xs text-negative">{iconError}</p>}
      </div>

      <div className="space-y-2">
        <span className="block text-sm font-medium text-fg">Colour</span>
        <CategoryColourSwatches id="cat-colour" value={colour} onChange={onColourChange} />
        {colourError && <p className="text-xs text-negative">{colourError}</p>}
      </div>

      <CategoryAvatarPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        iconKey={iconKey}
        colour={colour}
        name={name}
        subtitle={subtitle}
        onApply={({ iconKey: k, colour: c }) => {
          onIconKeyChange(k);
          onColourChange(c);
        }}
      />
    </div>
  );
}
