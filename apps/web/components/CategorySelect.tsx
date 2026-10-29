"use client";

import React, { useState, useMemo, useRef, useEffect, useId } from "react";
import { CategoryAvatar } from "./CategoryAvatar";
import { Search, ChevronDown, Check, Tag, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CategoryItem {
  id: string;
  name: string;
  kind: "income" | "expense";
  parentId?: string | null;
  iconKey?: string | null;
  colour?: string | null;
  description?: string | null;
  isSystemDefault?: boolean;
  sortOrder?: number | null;
}

/** Display order everywhere: the taxonomy's sortOrder (essentials first), then name. */
export function compareCategories(
  a: { sortOrder?: number | null; name: string },
  b: { sortOrder?: number | null; name: string }
): number {
  const sa = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
  const sb = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
  return sa - sb || a.name.localeCompare(b.name);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * /v1/categories currently returns system categories twice: once with UUID ids and once
 * with legacy ids like "cat_exp_groceries". The transactions API only accepts UUIDs, so
 * drop any non-UUID category that has a UUID twin with the same name and kind.
 */
export function dedupeCategories<T extends { id: string; name: string; kind: string }>(categories: T[]): T[] {
  const key = (c: T) => `${c.kind}::${c.name.trim().toLowerCase()}`;
  const withUuid = new Set(categories.filter((c) => UUID_RE.test(c.id)).map(key));
  return categories.filter((c) => UUID_RE.test(c.id) || !withUuid.has(key(c)));
}

interface CategoryOption {
  id: string;
  name: string;
  depth: 0 | 1;
  cat?: CategoryItem;
  clear?: boolean;
  /** Parent shown only for context because a child matched the search. */
  dim?: boolean;
  childCount?: number;
}

/** Bolds the part of `text` that matches the search query. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-transparent font-semibold text-inherit underline decoration-accent/50 decoration-2 underline-offset-2">
        {text.slice(i, i + q.length)}
      </mark>
      {text.slice(i + q.length)}
    </>
  );
}

interface CategorySelectProps {
  categories: CategoryItem[];
  value?: string | null | undefined;
  onChange: (categoryId: string) => void;
  placeholder?: string | undefined;
  kindFilter?: "all" | "expense" | "income" | undefined;
  className?: string | undefined;
  id?: string | undefined;
  /** Show a "clear" option that calls onChange(""), e.g. for filters. */
  clearLabel?: string | undefined;
  /** Marks the control invalid (red border + aria-invalid) when its form field has an error. */
  invalid?: boolean | undefined;
}

export function CategorySelect({
  categories: rawCategories,
  value,
  onChange,
  placeholder = "Choose a category",
  kindFilter = "all",
  className = "",
  id,
  clearLabel,
  invalid = false,
}: CategorySelectProps) {
  const [open, setOpen] = useState(false);
  // Open upwards when there isn't room for the panel below (short dialogs, bottom of the screen).
  const [openUp, setOpenUp] = useState(false);
  const [listMaxHeight, setListMaxHeight] = useState(256);
  const toggleOpen = () => {
    if (!open && dropdownRef.current) {
      // Measure against the surrounding dialog (which clips its content) or the viewport.
      const r = dropdownRef.current.getBoundingClientRect();
      const box = dropdownRef.current.closest('[role="dialog"]')?.getBoundingClientRect();
      const top = Math.max(box?.top ?? 0, 0);
      const bottom = Math.min(box?.bottom ?? window.innerHeight, window.innerHeight);
      const below = bottom - r.bottom - 12;
      const above = r.top - top - 12;
      const chrome = 110; // search + tabs + padding above the list
      const up = below < 256 + chrome && above > below;
      setOpenUp(up);
      setListMaxHeight(Math.max(140, Math.min(256, (up ? above : below) - chrome)));
    }
    setActiveChoice(-1);
    setOpen((prev) => !prev);
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKindTab, setSelectedKindTab] = useState<"all" | "expense" | "income">(kindFilter);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(() => dedupeCategories(rawCategories), [rawCategories]);

  // Keep the internal kind tab in sync with the prop.
  useEffect(() => {
    setSelectedKindTab(kindFilter);
  }, [kindFilter]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    // Window capture runs before a surrounding Radix dialog sees Escape, so only the dropdown closes.
    window.addEventListener("keydown", handleKey, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKey, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setSearchQuery("");
  }, [open]);

  const selectedCategory = useMemo(() => rawCategories.find((c) => c.id === value), [rawCategories, value]);

  const selectedParent = useMemo(() => {
    if (!selectedCategory?.parentId) return null;
    return rawCategories.find((c) => c.id === selectedCategory.parentId);
  }, [rawCategories, selectedCategory]);

  // Flat, ordered option list: each parent followed by its (indented) subcategories. When searching, a
  // parent stays visible if any child matches, and a matching parent shows all of its children.
  const options = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const ofKind = categories
      .filter((c) => selectedKindTab === "all" || c.kind === selectedKindTab)
      .sort(compareCategories);
    const ids = new Set(ofKind.map((c) => c.id));
    const children = new Map<string, CategoryItem[]>();
    for (const c of ofKind) {
      if (c.parentId && ids.has(c.parentId)) {
        const list = children.get(c.parentId) ?? [];
        list.push(c);
        children.set(c.parentId, list);
      }
    }
    const matches = (c: CategoryItem) =>
      !q || c.name.toLowerCase().includes(q) || (!!c.description && c.description.toLowerCase().includes(q));
    const out: CategoryOption[] = [];
    if (clearLabel && !q) out.push({ id: "", name: clearLabel, depth: 0, clear: true });
    for (const top of ofKind) {
      if (top.parentId && ids.has(top.parentId)) continue;
      const kids = children.get(top.id) ?? [];
      const topHit = matches(top);
      const kidHits = topHit ? kids : kids.filter(matches);
      if (!topHit && !kidHits.length) continue;
      out.push({ id: top.id, name: top.name, depth: 0, cat: top, dim: !topHit, childCount: kids.length });
      for (const k of kidHits) out.push({ id: k.id, name: k.name, depth: 1, cat: k });
    }
    return out;
  }, [categories, searchQuery, selectedKindTab, clearLabel]);

  // -1 = "automatic": the selected option, or the first real match while searching.
  const [activeChoice, setActiveChoice] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const autoIndex = useMemo(() => {
    if (searchQuery.trim()) return Math.max(0, options.findIndex((o) => !o.dim));
    return Math.max(0, options.findIndex((o) => o.id === (value ?? "")));
  }, [options, searchQuery, value]);
  const activeIndex = activeChoice >= 0 && activeChoice < options.length ? activeChoice : autoIndex;
  const setActiveIndex = (next: number | ((i: number) => number)) =>
    setActiveChoice(typeof next === "function" ? next(activeIndex) : next);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const pick = (catId: string) => {
    onChange(catId);
    setOpen(false);
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!options.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((i) => (i + step + options.length) % options.length);
    } else if (e.key === "Home" && e.ctrlKey) {
      setActiveIndex(0);
    } else if (e.key === "End" && e.ctrlKey) {
      setActiveIndex(options.length - 1);
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      const step = e.key === "PageDown" ? 8 : -8;
      setActiveIndex((i) => Math.min(options.length - 1, Math.max(0, i + step)));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = options[activeIndex];
      if (opt) pick(opt.id);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const kindTabs: { value: "all" | "expense" | "income"; label: string }[] = [
    { value: "all", label: "All" },
    { value: "expense", label: "Expense" },
    { value: "income", label: "Income" },
  ];

  return (
    <div className={cn("relative w-full", className)} ref={dropdownRef}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            toggleOpen();
          }
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 text-left text-sm shadow-card transition-[border-color,box-shadow] hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15",
          open && "border-accent ring-4 ring-accent/15",
          invalid && !open && "border-negative focus:ring-negative/15"
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selectedCategory ? (
            <>
              <CategoryAvatar iconKey={selectedCategory.iconKey} colour={selectedCategory.colour} size={24} />
              <span className="truncate text-fg">{selectedCategory.name}</span>
              {selectedParent && <span className="hidden truncate text-xs text-fg-3 sm:inline">in {selectedParent.name}</span>}
            </>
          ) : (
            <>
              <Tag className="size-4 shrink-0 text-fg-3" />
              <span className="truncate text-fg-3">{clearLabel ?? placeholder}</span>
            </>
          )}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-fg-3 transition-transform duration-200", open && "rotate-180")} />
      </button>

      {open && (
        <div
          className={cn(
            "absolute left-0 right-0 z-50 min-w-[260px] overflow-hidden",
            openUp ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top"
          )}
        >
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-overlay animate-in fade-in-0 zoom-in-95 duration-150">
          <div className="space-y-2 border-b border-line p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveChoice(-1);
                }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search categories"
                aria-label="Search categories"
                role="combobox"
                aria-expanded
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={options[activeIndex] ? `${listId}-${activeIndex}` : undefined}
                className="h-9 w-full rounded-lg border border-line bg-surface-2/60 pl-8 pr-3 text-sm text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none"
                autoFocus
              />
            </div>

            {kindFilter === "all" && (
              <div className="flex items-center gap-0.5 rounded-lg bg-surface-2 p-0.5">
                {kindTabs.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setSelectedKindTab(t.value);
                      setActiveChoice(-1);
                    }}
                    className={cn(
                      "h-7 flex-1 rounded-md text-xs font-medium transition-colors",
                      selectedKindTab === t.value ? "bg-surface text-fg shadow-card" : "text-fg-2 hover:text-fg"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Categories"
            className="overflow-y-auto overscroll-contain p-1.5"
            style={{ maxHeight: listMaxHeight }}
          >
            {options.length === 0 ? (
              <div className="py-6 text-center text-[13px] text-fg-3">No matching category</div>
            ) : (
              options.map((opt, index) => {
                const selected = (value ?? "") === opt.id;
                const active = index === activeIndex;
                return (
                  <div
                    key={opt.id || "__clear"}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={selected}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseMove={() => activeIndex !== index && setActiveIndex(index)}
                    onClick={() => pick(opt.id)}
                    className={cn(
                      "relative flex cursor-pointer items-center gap-2.5 rounded-lg pr-2 text-sm transition-colors",
                      opt.depth === 1 ? "ml-[22px] py-1 pl-3" : "py-1.5 pl-1.5",
                      opt.depth === 0 && index > 0 && !options[index - 1]?.clear && "mt-1",
                      selected ? "bg-primary-subtle text-primary-subtle-fg" : active ? "bg-surface-2 text-fg" : "text-fg"
                    )}
                  >
                    {opt.depth === 1 && (
                      <span aria-hidden className="absolute -left-px bottom-0 top-0 w-px bg-line" />
                    )}
                    {opt.clear ? (
                      <span className="grid size-7 shrink-0 place-items-center rounded-[9px] bg-surface-2 text-fg-3">
                        <X className="size-3.5" />
                      </span>
                    ) : (
                      <CategoryAvatar
                        iconKey={opt.cat?.iconKey}
                        colour={opt.cat?.colour}
                        size={opt.depth === 1 ? 22 : 28}
                        variant={opt.depth === 1 ? "soft" : "tile"}
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate", opt.depth === 0 && !opt.clear && "font-medium", opt.dim && "text-fg-2")}>
                        <Highlight text={opt.name} query={searchQuery} />
                      </span>
                      {searchQuery.trim() && !opt.dim && opt.cat?.description && (
                        <span className="block truncate text-[11px] leading-4 text-fg-3">
                          <Highlight text={opt.cat.description} query={searchQuery} />
                        </span>
                      )}
                    </span>
                    {opt.depth === 0 && opt.cat && kindFilter === "all" && selectedKindTab === "all" && (
                      <span className="shrink-0 text-[11px] text-fg-3">{opt.cat.kind === "income" ? "Income" : "Expense"}</span>
                    )}
                    {selected && <Check className="size-4 shrink-0" />}
                  </div>
                );
              })
            )}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
