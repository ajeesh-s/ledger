"use client";

import { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { CategoryAvatar, CATEGORY_ICON_LIBRARY } from "@/components/CategoryAvatar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Settings, Lock, Globe, Layers, Trash2, Pencil, Search, CheckCircle2, AlertCircle, ShieldCheck, Tag, Sun, Moon } from "lucide-react";
import { motion } from "framer-motion";
import { STATIC_WORLD_CURRENCIES, STATIC_DEFAULT_CATEGORIES, getCurrencyInfo, type WorldCurrency, type StaticCategory } from "@ledger/core";
import { useCurrency } from "@/lib/currency-context";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>({});
  const [categories, setCategories] = useState<any[]>([]);

  // Form State
  const [paydayStartDay, setPaydayStartDay] = useState(1);
  const [currency, setCurrency] = useState("GBP");
  const [currencySearch, setCurrencySearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");

  // Category Modal State
  const [modalOpened, setModalOpened] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<"expense" | "income">("expense");
  const [catIconKey, setCatIconKey] = useState("IconTag");
  const [catColour, setCatColour] = useState("#10B981");
  const [catParentId, setCatParentId] = useState<string>("none");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [settRes, catRes] = await Promise.all([
        fetchApi<{ data: any }>("/v1/settings"),
        fetchApi<{ data: any[] }>("/v1/categories"),
      ]);
      setSettings(settRes.data ?? {});
      setPaydayStartDay(settRes.data?.paydayStartDay ?? 1);
      setCurrency(settRes.data?.currency ?? settRes.data?.baseCurrency ?? "GBP");
      setCategories(catRes.data ?? []);
    } catch (err: any) {
      console.error("Failed to load settings:", err);
      toast.show({ title: "Error Loading Settings", message: err.message || "Failed to load preferences", color: "red" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const { refreshCurrency } = useCurrency();

  const handleSaveSettings = async () => {
    try {
      await fetchApi("/v1/settings", {
        method: "PATCH",
        body: JSON.stringify({
          paydayStartDay: Number(paydayStartDay),
          currency,
          baseCurrency: currency,
        }),
      });
      toast.show({ title: "Settings Updated!", message: `Primary currency set to ${currency}, payday anchor set to day ${paydayStartDay}`, color: "teal" });
      await refreshCurrency();
      loadAll();
    } catch (err: any) {
      toast.show({ title: "Currency Update Error", message: err.message || "Failed to update currency settings", color: "red" });
    }
  };

  const openCreateCategory = () => {
    setEditingCategory(null);
    setCatName("");
    setCatKind("expense");
    setCatIconKey("IconTag");
    setCatColour("#10B981");
    setCatParentId("none");
    setModalOpened(true);
  };

  const openEditCategory = (cat: any) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatKind(cat.kind);
    setCatIconKey(cat.iconKey || "IconTag");
    setCatColour(cat.colour || "#10B981");
    setCatParentId(cat.parentId || "none");
    setModalOpened(true);
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) return;

    try {
      if (editingCategory) {
        await fetchApi(`/v1/categories/${editingCategory.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: catName,
            kind: catKind,
            iconKey: catIconKey,
            colour: catColour,
            parentId: catParentId === "none" ? null : catParentId,
          }),
        });
        toast.show({ title: "Category Updated", message: `Updated category "${catName}"`, color: "teal" });
      } else {
        await fetchApi("/v1/categories", {
          method: "POST",
          body: JSON.stringify({
            name: catName,
            kind: catKind,
            iconKey: catIconKey,
            colour: catColour,
            parentId: catParentId === "none" ? null : catParentId,
          }),
        });
        toast.show({ title: "Category Created", message: `Created "${catName}"`, color: "teal" });
      }
      setModalOpened(false);
      loadAll();
    } catch (err: any) {
      toast.show({ title: "Category Error", message: err.message || "Failed to save category", color: "red" });
    }
  };

  const handleDeleteCategory = async (cat: any) => {
    if (!confirm(`Are you sure you want to delete category "${cat.name}"?`)) return;

    try {
      await fetchApi(`/v1/categories/${cat.id}`, { method: "DELETE" });
      toast.show({ title: "Deleted Category", message: `Removed ${cat.name}`, color: "gray" });
      loadAll();
    } catch (err: any) {
      toast.show({ title: "Delete Error", message: err.message || "Failed to delete category", color: "red" });
    }
  };

  const filteredCurrencies = STATIC_WORLD_CURRENCIES.filter(
    (c) =>
      c.code.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.name.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.symbol.includes(currencySearch)
  );

  const parentCategories = categories.filter((c) => !c.parentId && c.kind === catKind);

  const filteredCategories = categories.filter((cat) =>
    cat.name.toLowerCase().includes(categorySearch.toLowerCase())
  );

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
          <Settings className="w-8 h-8 text-teal-600" />
          <span>System Settings & Category Management</span>
        </h1>
        <p className="text-sm font-medium text-slate-500 mt-1">
          Configure currencies, payday cycles, and customize all expense & income categories and subcategories
        </p>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid grid-cols-3 max-w-lg mb-6">
          <TabsTrigger value="general" className="text-xs font-bold">General Preferences</TabsTrigger>
          <TabsTrigger value="categories" className="text-xs font-bold">Categories & Subcategories</TabsTrigger>
          <TabsTrigger value="currencies_table" className="text-xs font-bold">Static World Currencies</TabsTrigger>
        </TabsList>

        {/* ─── GENERAL PREFERENCES ──────────────────────────────────────────────── */}
        <TabsContent value="general" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 p-6 shadow-sm border-slate-200">
              <CardHeader className="p-0 pb-5">
                <CardTitle className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-teal-600" />
                  <span>Currency & Payday Anchoring</span>
                </CardTitle>
                <CardDescription>Configure baseline financial parameters and display currency</CardDescription>
              </CardHeader>

              <CardContent className="p-0 space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>Primary Currency</span>
                    <span className="text-[10px] text-teal-600 font-semibold">{STATIC_WORLD_CURRENCIES.length} World Currencies Available</span>
                  </label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger className="h-11 text-sm font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {STATIC_WORLD_CURRENCIES.map((c) => (
                        <SelectItem key={c.code} value={c.code} className="text-xs py-2.5">
                          <span className="font-bold text-slate-900 w-12 inline-block">{c.code}</span>
                          <span className="text-teal-700 font-bold mr-2">({c.symbol})</span>
                          <span className="text-slate-500 font-medium">{c.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700">Monthly Payday Anchor Day (1 – 28)</label>
                  <Input
                    type="number"
                    min={1}
                    max={28}
                    className="h-11 text-sm font-semibold"
                    value={paydayStartDay}
                    onChange={(e) => setPaydayStartDay(Number(e.target.value))}
                  />
                  <p className="text-[11px] text-slate-500">
                    Payday-anchored budget periods run from Day {paydayStartDay} of each month to Day {paydayStartDay - 1 === 0 ? 28 : paydayStartDay - 1} of the next month.
                  </p>
                </div>

                <Button onClick={handleSaveSettings} className="bg-teal-600 hover:bg-teal-700 text-white font-bold h-11 px-6 mt-2">
                  Save General Preferences
                </Button>
              </CardContent>
            </Card>

            {/* Quick Currency Highlight Card */}
            <Card className="p-6 shadow-sm border-teal-100 bg-gradient-to-br from-teal-50/50 to-emerald-50/30">
              <CardHeader className="p-0 pb-4">
                <CardTitle className="text-base font-bold text-teal-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-600" />
                  <span>Selected Currency Spec</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 space-y-3">
                {(() => {
                  const activeCurr = getCurrencyInfo(currency);
                  return (
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1.5 border-b border-teal-100">
                        <span className="text-slate-500">Currency Code:</span>
                        <span className="font-extrabold text-slate-900">{activeCurr.code}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-teal-100">
                        <span className="text-slate-500">Symbol:</span>
                        <span className="font-extrabold text-teal-700 text-sm">{activeCurr.symbol}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-teal-100">
                        <span className="text-slate-500">Full Name:</span>
                        <span className="font-bold text-slate-800">{activeCurr.name}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-teal-100">
                        <span className="text-slate-500">Decimal Places:</span>
                        <span className="font-bold text-slate-800">{activeCurr.minorUnits} minor units</span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-slate-500">Default Locale:</span>
                        <span className="font-bold text-slate-800">{activeCurr.locale}</span>
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </div>

          {/* Appearance & Visual Theme Card */}
          <Card className="p-6 shadow-sm border-slate-200">
            <CardHeader className="p-0 pb-4">
              <CardTitle className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Sun className="w-5 h-5 text-amber-500" />
                <span>Appearance & Visual Theme</span>
              </CardTitle>
              <CardDescription>Customize your workspace theme mode with high contrast accessibility</CardDescription>
            </CardHeader>
            <CardContent className="p-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-800">Interface Display Mode</p>
                <p className="text-xs text-slate-500 mt-0.5">Choose Light, Dark, or sync automatically with your system preference.</p>
              </div>
              <ThemeToggle />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── CATEGORIES & SUBCATEGORIES ────────────────────────────────────────────── */}
        <TabsContent value="categories" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Category & Subcategory Taxonomy</h2>
              <p className="text-xs text-slate-500">Admin system default baseline categories — click any category to edit name, icon, color or subcategories</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <Input
                  placeholder="Search categories..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  className="pl-9 h-10 text-xs w-48"
                />
              </div>
              <Button onClick={openCreateCategory} className="bg-teal-600 hover:bg-teal-700 text-white font-bold h-10">
                <Plus className="w-4 h-4 mr-1.5" />
                <span>Add Category</span>
              </Button>
            </div>
          </div>

          {/* Grid of Categories */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCategories.map((cat) => {
              const isDefaultBase = cat.isSystemDefault || cat.isImmutable;
              const parentCat = categories.find((p) => p.id === cat.parentId);

              return (
                <motion.div key={cat.id} whileHover={{ y: -2 }}>
                  <Card className="p-4 bg-white border border-slate-200 shadow-sm hover:shadow transition-all">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={40} radius="md" />
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900">{cat.name}</h3>
                            <Badge variant={cat.kind === "expense" ? "destructive" : "default"} className="text-[10px] px-1.5 py-0">
                              {cat.kind}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {parentCat && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                                ↳ Subcategory of {parentCat.name}
                              </span>
                            )}
                            {isDefaultBase ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                                <Tag className="w-2.5 h-2.5" /> Static Base Seed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                Custom Category
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons: Edit and Delete available for EVERY category & subcategory */}
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:text-teal-600 hover:bg-teal-50" onClick={() => openEditCategory(cat)} title="Edit category name & details">
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50" onClick={() => handleDeleteCategory(cat)} title="Delete category">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </TabsContent>

        {/* ─── STATIC WORLD CURRENCIES TABLE ────────────────────────────────────── */}
        <TabsContent value="currencies_table" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Static World Currencies Catalog</h2>
              <p className="text-xs text-slate-500">Immutable ISO 4217 currency table with minor unit exponents & symbols</p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <Input
                placeholder="Filter by code, name, symbol..."
                value={currencySearch}
                onChange={(e) => setCurrencySearch(e.target.value)}
                className="pl-9 h-10 text-xs w-64"
              />
            </div>
          </div>

          <Card className="p-0 border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-4">Currency Name</th>
                    <th className="py-3 px-4">Minor Units</th>
                    <th className="py-3 px-4">Locale</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCurrencies.map((c) => (
                    <tr key={c.code} className={`hover:bg-slate-50/80 transition-colors ${c.code === currency ? "bg-teal-50/40" : ""}`}>
                      <td className="py-3 px-4 font-black text-slate-900">{c.code}</td>
                      <td className="py-3 px-4 font-extrabold text-teal-700 text-sm">{c.symbol}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{c.name}</td>
                      <td className="py-3 px-4 font-semibold text-slate-600">{c.minorUnits} decimals</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{c.locale}</td>
                      <td className="py-3 px-4 text-right">
                        {c.code === currency ? (
                          <Badge className="bg-teal-600 text-white font-bold text-[10px]">Active</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] font-bold text-teal-700 hover:bg-teal-50 border-teal-200"
                            onClick={() => {
                              setCurrency(c.code);
                              toast.show({ title: "Currency Selected", message: `Selected ${c.code} (${c.symbol}). Click 'Save General Preferences' to persist.`, color: "teal" });
                            }}
                          >
                            Select {c.code}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Category Modal */}
      <Dialog open={modalOpened} onOpenChange={setModalOpened}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCategory ? `Edit Category: ${editingCategory.name}` : "Add Category"}</DialogTitle>
            <DialogDescription>Assign category name, avatar icon, color, and subcategory parent relationship</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Category Name *</label>
              <Input
                placeholder="e.g. Organic Groceries, Consulting, Gaming"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Kind *</label>
              <Select value={catKind} onValueChange={(val: any) => setCatKind(val)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Parent Category (Optional - for Subcategories)</label>
              <Select value={catParentId} onValueChange={setCatParentId}>
                <SelectTrigger>
                  <SelectValue placeholder="None (Top Level)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (Top Level Category)</SelectItem>
                  {parentCategories.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Icon Avatar</label>
              <Select value={catIconKey} onValueChange={setCatIconKey}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {CATEGORY_ICON_LIBRARY.map((item) => (
                    <SelectItem key={item.key} value={item.key}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Color Hex</label>
              <Input
                type="color"
                value={catColour}
                onChange={(e) => setCatColour(e.target.value)}
                className="h-10 cursor-pointer p-1"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setModalOpened(false)}>Cancel</Button>
              <Button onClick={handleSaveCategory} className="bg-teal-600 hover:bg-teal-700 text-white font-bold">
                Save Category
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
