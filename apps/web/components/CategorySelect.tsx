"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { CategoryAvatar } from "./CategoryAvatar";
import { Search, ChevronDown, Check, Tag, FolderTree, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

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

interface CategorySelectProps {
  categories: CategoryItem[];
  value?: string | null | undefined;
  onChange: (categoryId: string) => void;
  placeholder?: string;
  kindFilter?: "all" | "expense" | "income";
  className?: string;
}

export function CategorySelect({
  categories,
  value,
  onChange,
  placeholder = "Select Category or Subcategory",
  kindFilter = "all",
  className = "",
}: CategorySelectProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKindTab, setSelectedKindTab] = useState<"all" | "expense" | "income">(kindFilter);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync internal kind tab with prop if changed
  useEffect(() => {
    if (kindFilter !== "all") {
      setSelectedKindTab(kindFilter);
    }
  }, [kindFilter]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Currently selected category object
  const selectedCategory = useMemo(() => {
    return categories.find((c) => c.id === value);
  }, [categories, value]);

  // Parent of selected category if it's a subcategory
  const selectedParent = useMemo(() => {
    if (!selectedCategory?.parentId) return null;
    return categories.find((c) => c.id === selectedCategory.parentId);
  }, [categories, selectedCategory]);

  // Filter categories based on search query and kind tab
  const filteredCategories = useMemo(() => {
    return categories.filter((c) => {
      if (selectedKindTab !== "all" && c.kind !== selectedKindTab) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const parentName = categories.find((p) => p.id === c.parentId)?.name.toLowerCase() || "";
      return c.name.toLowerCase().includes(q) || parentName.includes(q) || (c.description && c.description.toLowerCase().includes(q));
    });
  }, [categories, searchQuery, selectedKindTab]);

  // Group top-level categories with their subcategories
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

    // Also collect subcategories whose parent might be filtered out or not in topLevels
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

  return (
    <div className={`relative inline-block w-full ${className}`} ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl shadow-sm hover:shadow transition-all text-left focus:outline-none focus:ring-2 focus:ring-teal-500/20 h-11"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {selectedCategory ? (
            <>
              <CategoryAvatar iconKey={selectedCategory.iconKey} colour={selectedCategory.colour} size={28} />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                    {selectedCategory.name}
                  </span>
                  <span className={`text-[9px] font-black uppercase px-1 py-0.2 rounded ${selectedCategory.kind === "expense" ? "bg-rose-50 text-rose-600 border border-rose-200" : "bg-emerald-50 text-emerald-600 border border-emerald-200"}`}>
                    {selectedCategory.kind}
                  </span>
                </div>
                {selectedParent && (
                  <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
                    ↳ {selectedParent.name}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 text-xs font-medium">
              <FolderTree className="w-4 h-4 text-slate-400" />
              <span>{placeholder}</span>
            </div>
          )}
        </div>

        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${open ? "rotate-180 text-teal-600" : ""}`} />
      </button>

      {/* Popover Dropdown Panel */}
      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150 min-w-[280px]">
          {/* Header Search & Filter */}
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50/50 dark:bg-slate-900/50">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search categories or subcategories..."
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                autoFocus
              />
            </div>

            {/* Kind Filter Tabs if not restricted by prop */}
            {kindFilter === "all" && (
              <div className="flex items-center gap-1 bg-slate-200/60 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSelectedKindTab("all")}
                  className={`flex-1 py-1 rounded-md transition-colors ${selectedKindTab === "all" ? "bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-400 shadow-xs" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"}`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedKindTab("expense")}
                  className={`flex-1 py-1 rounded-md transition-colors ${selectedKindTab === "expense" ? "bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"}`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedKindTab("income")}
                  className={`flex-1 py-1 rounded-md transition-colors ${selectedKindTab === "income" ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"}`}
                >
                  Income
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Category & Subcategory Hierarchy List */}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-3 custom-scrollbar">
            {groupedStructure.groups.length === 0 && groupedStructure.orphans.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                <Tag className="w-5 h-5 mx-auto mb-1 opacity-50" />
                No matching category found
              </div>
            ) : (
              <>
                {groupedStructure.groups.map(({ parent, subcategories }) => {
                  const isParentSelected = value === parent.id;

                  return (
                    <div key={parent.id} className="space-y-1">
                      {/* Top Level Category Header / Item */}
                      <button
                        type="button"
                        onClick={() => {
                          onChange(parent.id);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-all text-left ${isParentSelected ? "bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 border border-teal-200 dark:border-teal-800 font-extrabold" : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100"}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CategoryAvatar iconKey={parent.iconKey} colour={parent.colour} size={26} />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold truncate">{parent.name}</span>
                              <span className={`text-[8px] font-black uppercase px-1 rounded ${parent.kind === "expense" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
                                {parent.kind}
                              </span>
                            </div>
                            {parent.description && (
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                                {parent.description}
                              </span>
                            )}
                          </div>
                        </div>

                        {isParentSelected && <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />}
                      </button>

                      {/* Nested Subcategories List */}
                      {subcategories.length > 0 && (
                        <div className="pl-6 space-y-0.5 border-l-2 border-slate-100 dark:border-slate-800 ml-3.5">
                          {subcategories.map((sub) => {
                            const isSubSelected = value === sub.id;

                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onChange(sub.id);
                                  setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all text-left text-xs ${isSubSelected ? "bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200 font-bold border border-teal-200 dark:border-teal-800" : "hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300"}`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-slate-300 dark:text-slate-600 font-mono text-[10px] shrink-0">└─</span>
                                  <CategoryAvatar iconKey={sub.iconKey} colour={sub.colour} size={22} />
                                  <span className="truncate">{sub.name}</span>
                                </div>

                                {isSubSelected && <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Orphan Subcategories if parent was filtered out by query */}
                {groupedStructure.orphans.length > 0 && (
                  <div className="space-y-0.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">Subcategories</span>
                    {groupedStructure.orphans.map((sub) => {
                      const isSelected = value === sub.id;
                      const parentCat = categories.find((p) => p.id === sub.parentId);

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onChange(sub.id);
                            setOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all text-left text-xs ${isSelected ? "bg-teal-50 dark:bg-teal-950/50 text-teal-900 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700"}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CategoryAvatar iconKey={sub.iconKey} colour={sub.colour} size={22} />
                            <div className="flex flex-col min-w-0">
                              <span className="truncate">{sub.name}</span>
                              {parentCat && <span className="text-[9px] text-slate-400">↳ {parentCat.name}</span>}
                            </div>
                          </div>

                          {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
