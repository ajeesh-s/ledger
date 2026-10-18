"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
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

  const filteredCategories = useMemo(() => {
    return categories.filter((c) => {
      if (selectedKindTab !== "all" && c.kind !== selectedKindTab) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const parentName = categories.find((p) => p.id === c.parentId)?.name.toLowerCase() || "";
      return (
        c.name.toLowerCase().includes(q) ||
        parentName.includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
      );
    });
  }, [categories, searchQuery, selectedKindTab]);

  const groupedStructure = useMemo(() => {
    const topLevels = filteredCategories.filter((c) => !c.parentId);
    const subCatsMap = new Map<string, CategoryItem[]>();

    for (const c of filteredCategories) {
      if (c.parentId) {
        const list = subCatsMap.get(c.parentId) || [];
        list.push(c);
        subCatsMap.set(c.parentId, list);
      }
    }

    const topLevelIds = new Set(topLevels.map((t) => t.id));
    const orphanSubcats = filteredCategories.filter((c) => c.parentId && !topLevelIds.has(c.parentId));

    return {
      groups: topLevels.map((top) => ({
        parent: top,
        subcategories: subCatsMap.get(top.id) || [],
      })),
      orphans: orphanSubcats,
    };
  }, [filteredCategories]);

  const pick = (catId: string) => {
    onChange(catId);
    setOpen(false);
  };

  const itemClass = (selected: boolean) =>
    cn(
      "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
      selected ? "bg-primary-subtle text-primary-subtle-fg" : "text-fg hover:bg-surface-2"
    );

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
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const first = groupedStructure.groups[0]?.parent ?? groupedStructure.orphans[0];
                    if (first) pick(first.id);
                  }
                }}
                placeholder="Search categories"
                aria-label="Search categories"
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
                    onClick={() => setSelectedKindTab(t.value)}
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

          <div role="listbox" className="space-y-1 overflow-y-auto p-1.5" style={{ maxHeight: listMaxHeight }}>
            {clearLabel && !searchQuery && (
              <button type="button" onClick={() => pick("")} className={itemClass(!value)}>
                <span className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-md bg-surface-2 text-fg-3">
                    <X className="size-3.5" />
                  </span>
                  {clearLabel}
                </span>
                {!value && <Check className="size-4 shrink-0" />}
              </button>
            )}

            {groupedStructure.groups.length === 0 && groupedStructure.orphans.length === 0 ? (
              <div className="py-6 text-center text-[13px] text-fg-3">No matching category</div>
            ) : (
              <>
                {groupedStructure.groups.map(({ parent, subcategories }) => (
                  <div key={parent.id}>
                    <button type="button" onClick={() => pick(parent.id)} className={itemClass(value === parent.id)}>
                      <span className="flex min-w-0 items-center gap-2">
                        <CategoryAvatar iconKey={parent.iconKey} colour={parent.colour} size={24} />
                        <span className="truncate">{parent.name}</span>
                        {kindFilter === "all" && selectedKindTab === "all" && (
                          <span className="shrink-0 text-xs text-fg-3">{parent.kind === "income" ? "Income" : "Expense"}</span>
                        )}
                      </span>
                      {value === parent.id && <Check className="size-4 shrink-0" />}
                    </button>

                    {subcategories.length > 0 && (
                      <div className="ml-[19px] space-y-0.5 border-l border-line pl-2">
                        {subcategories.map((sub) => (
                          <button key={sub.id} type="button" onClick={() => pick(sub.id)} className={itemClass(value === sub.id)}>
                            <span className="flex min-w-0 items-center gap-2">
                              <CategoryAvatar iconKey={sub.iconKey} colour={sub.colour} size={20} />
                              <span className="truncate">{sub.name}</span>
                            </span>
                            {value === sub.id && <Check className="size-4 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {groupedStructure.orphans.length > 0 && (
                  <div className="space-y-0.5 border-t border-line pt-1.5">
                    {groupedStructure.orphans.map((sub) => {
                      const parentCat = categories.find((p) => p.id === sub.parentId);
                      return (
                        <button key={sub.id} type="button" onClick={() => pick(sub.id)} className={itemClass(value === sub.id)}>
                          <span className="flex min-w-0 items-center gap-2">
                            <CategoryAvatar iconKey={sub.iconKey} colour={sub.colour} size={20} />
                            <span className="truncate">{sub.name}</span>
                            {parentCat && <span className="shrink-0 text-xs text-fg-3">in {parentCat.name}</span>}
                          </span>
                          {value === sub.id && <Check className="size-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
