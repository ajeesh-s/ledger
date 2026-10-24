"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  Check,
  Heart,
  Palette,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { format, fromMinorUnits, getCurrencyInfo, STATIC_WORLD_CURRENCIES } from "@ledger/core";
import { fetchApi } from "@/lib/api";
import { checkAmount, checkInt, checkName, focusFirstError, toAmountInput } from "@/lib/validation";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/lib/currency-context";
import { cn } from "@/lib/utils";
import { CategoryAvatar, CATEGORY_ICON_LIBRARY } from "@/components/CategoryAvatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PROFILE_UPDATED_EVENT } from "@/components/AppShellNavigation";
import { DonateButton } from "@/components/Support";
import { InstallAppSettingsCard } from "@/components/InstallAppPrompt";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, PageHeader, SegmentedControl, Skeleton } from "@/components/ui/kit";

/* ── Constants ────────────────────────────────────────────────────────── */

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "money", label: "Money & payday", icon: Wallet },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "support", label: "Support", icon: Heart },
] as const;

const POPULAR_CURRENCIES = ["GBP", "EUR", "USD", "SEK", "NOK", "DKK", "CHF", "CAD", "AUD", "INR", "JPY"];

const SORTED_CURRENCIES = [...STATIC_WORLD_CURRENCIES].sort((a, b) => a.code.localeCompare(b.code));

const COLOUR_PRESETS = [
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#06B6D4",
  "#3B82F6",
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#64748B",
  "#8A3044",
];

const CURRENCY_CODES = new Set(SORTED_CURRENCIES.map((c) => c.code));

const ICON_KEYS = new Set(CATEGORY_ICON_LIBRARY.map((i) => i.key));

const HEX_COLOUR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

type Errors = Record<string, string | undefined>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/**
 * /v1/categories can return the same category up to three times: the user's own
 * copy, a system row (UUID id) and a static fallback ("cat_exp_groceries").
 * Keep one per kind + name + parent name, preferring the user's copy, then any UUID row.
 */
function dedupeCategories(list: any[]): any[] {
  const byId = new Map(list.map((c) => [c.id, c]));
  const rank = (c: any) => (c.userId ? 0 : UUID_RE.test(String(c.id)) ? 1 : 2);
  const keep = new Map<string, any>();
  for (const c of list) {
    const parentName = c.parentId ? (byId.get(c.parentId)?.name ?? "").toLowerCase() : "";
    const key = `${c.kind}:${String(c.name).toLowerCase()}:${parentName}`;
    const existing = keep.get(key);
    if (!existing || rank(c) < rank(existing)) keep.set(key, c);
  }
  const kept = [...keep.values()];
  // Re-point children at the kept copy of their parent.
  const keptByKey = new Map(kept.filter((c) => !c.parentId).map((c) => [`${c.kind}:${String(c.name).toLowerCase()}`, c]));
  return kept.map((c) => {
    if (!c.parentId) return c;
    const parent = byId.get(c.parentId);
    const keptParent = parent ? keptByKey.get(`${parent.kind}:${String(parent.name).toLowerCase()}`) : undefined;
    return keptParent && keptParent.id !== c.parentId ? { ...c, parentId: keptParent.id } : c;
  });
}

/* ── Page ─────────────────────────────────────────────────────────────── */

export default function SettingsPage() {
  const { refreshCurrency } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>({});
  const [me, setMe] = useState<any>(null);
  const [rawCategories, setRawCategories] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<string>("profile");

  // Profile
  const [name, setName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Errors>({});

  // Money & payday
  const [currency, setCurrency] = useState("GBP");
  const [paydayStartDay, setPaydayStartDay] = useState(1);
  const [baselineIncome, setBaselineIncome] = useState("");
  const [savingMoney, setSavingMoney] = useState(false);
  const [moneyErrors, setMoneyErrors] = useState<Errors>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [settRes, catRes, meRes] = await Promise.all([
        fetchApi<{ data: any }>("/v1/settings"),
        fetchApi<{ data: any[] }>("/v1/categories"),
        fetchApi<{ data: any }>("/v1/users/me").catch(() => ({ data: null })),
      ]);
      const s = settRes.data ?? {};
      const cur = s.currency ?? s.baseCurrency ?? "GBP";
      setSettings(s);
      setCurrency(cur);
      setPaydayStartDay(s.paydayStartDay ?? 1);
      const hasIncome = Number(s.baselineIncomeMinor ?? 0) !== 0;
      setBaselineIncome(hasIncome ? toAmountInput(s.baselineIncomeMinor, cur) : "");
      setProfileErrors({});
      setMoneyErrors({});
      setName(meRes.data?.name ?? s.name ?? "");
      setMe(meRes.data);
      setRawCategories(catRes.data ?? []);
    } catch (err: any) {
      toast.error("Couldn't load settings", err.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Highlight the section currently in view in the desktop nav.
  useEffect(() => {
    if (loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -60% 0px" }
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [loading]);

  const currencyInfo = getCurrencyInfo(currency);
  const savedIncomeMinor = String(settings.baselineIncomeMinor ?? "0");
  // Converted with the *selected* currency's decimals (JPY has none, so ¥1000 is stored as 1000).
  const incomeCheck = checkAmount(baselineIncome, currency, { optional: true, allowZero: true });
  const savedCurrency = settings.currency ?? settings.baseCurrency ?? "GBP";
  const moneyDirty =
    currency !== savedCurrency ||
    Number(paydayStartDay) !== Number(settings.paydayStartDay ?? 1) ||
    // An invalid entry counts as a change so Save stays clickable and shows the message.
    !incomeCheck.ok ||
    incomeCheck.value.minor.toString() !== savedIncomeMinor;
  const savedName = me?.name ?? settings.name ?? "";
  const profileDirty = name.trim().replace(/\s+/g, " ") !== savedName;

  const handleSaveProfile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const nameCheck = checkName(name, { label: "your name" });
    const errs: Errors = { name: nameCheck.ok ? undefined : nameCheck.error };
    setProfileErrors(errs);
    if (!nameCheck.ok) {
      focusFirstError(errs, () => "profile-name");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetchApi<{ data: any }>("/v1/users/me", {
        method: "PATCH",
        body: JSON.stringify({ name: nameCheck.value }),
      });
      const savedName = res.data?.name ?? nameCheck.value;
      setMe((prev: any) => ({ ...(prev ?? {}), name: savedName }));
      setName(savedName);
      // Let the app shell (sidebar / account menu) pick up the new name without a reload.
      window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail: { name: savedName } }));
      toast.success("Profile saved");
    } catch (err: any) {
      toast.error("Couldn't save profile", err.message || "Please try again.");
    } finally {
      setSavingProfile(false);
    }
  };

  const MONEY_FIELD_IDS: Record<string, string> = { currency: "currency", payday: "payday", income: "baseline-income" };

  const handleSaveMoney = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const payday = checkInt(paydayStartDay, 1, 28, "Pick a payday from 1 to 28.");
    const income = checkAmount(baselineIncome, currency, { optional: true, allowZero: true });
    const errs: Errors = {
      currency: CURRENCY_CODES.has(currency) ? undefined : "Pick a currency from the list.",
      payday: payday.ok ? undefined : payday.error,
      income: income.ok ? undefined : income.error,
    };
    setMoneyErrors(errs);
    if (errs.currency || !payday.ok || !income.ok) {
      focusFirstError(errs, (k) => MONEY_FIELD_IDS[k] ?? k);
      return;
    }
    setSavingMoney(true);
    try {
      await fetchApi("/v1/settings", {
        method: "PATCH",
        body: JSON.stringify({
          paydayStartDay: payday.value,
          currency,
          baseCurrency: currency,
          baselineIncomeMinor: income.value.minor.toString(),
        }),
      });
      toast.success("Money settings saved", `${currency} · payday on the ${ordinal(payday.value)}`);
      await refreshCurrency();
      await loadAll();
    } catch (err: any) {
      toast.error("Couldn't save money settings", err.message || "Please try again.");
    } finally {
      setSavingMoney(false);
    }
  };

  const scrollTo = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cycleEnd = paydayStartDay > 1 ? paydayStartDay - 1 : 28;

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader title="Settings" description="Your profile, money preferences and categories." />

      <div className="lg:grid lg:grid-cols-[200px_1fr] lg:gap-10">
        {/* Section nav (desktop) */}
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-10 space-y-0.5">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = activeSection === s.id;
              return (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(s.id);
                    }}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors",
                      active ? "bg-surface-2 text-fg" : "text-fg-2 hover:bg-surface-2/60 hover:text-fg"
                    )}
                  >
                    <Icon className="size-4" />
                    {s.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {/* ── Profile ─────────────────────────────────────────── */}
          <Card id="profile" className="scroll-mt-20 lg:scroll-mt-10">
            <CardHeader>
              <div>
                <CardTitle>Profile</CardTitle>
                <CardDescription>How you appear in Calm Coins.</CardDescription>
              </div>
            </CardHeader>
            <form noValidate onSubmit={handleSaveProfile} className="contents">
              {loading ? (
                <FieldsSkeleton rows={2} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name" htmlFor="profile-name" error={profileErrors.name}>
                    <Input
                      id="profile-name"
                      value={name}
                      maxLength={100}
                      autoComplete="name"
                      aria-invalid={!!profileErrors.name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (profileErrors.name) setProfileErrors({});
                      }}
                    />
                  </Field>
                  <Field label="Email" htmlFor="profile-email" hint="Used to sign in. Can't be changed here.">
                    <Input id="profile-email" value={me?.email ?? settings.email ?? ""} readOnly disabled />
                  </Field>
                </div>
              )}
              <CardFooter className="justify-end">
                <Button type="submit" disabled={loading || savingProfile || !profileDirty}>
                  {savingProfile ? "Saving…" : "Save profile"}
                </Button>
              </CardFooter>
            </form>
          </Card>

          {/* ── Money & payday ──────────────────────────────────── */}
          <Card id="money" data-tour="settings-money" className="scroll-mt-20 lg:scroll-mt-10">
            <CardHeader>
              <div>
                <CardTitle>Money & payday</CardTitle>
                <CardDescription>Your currency, when you get paid and how much you usually earn.</CardDescription>
              </div>
            </CardHeader>
            <form noValidate onSubmit={handleSaveMoney} className="contents">
              {loading ? (
                <FieldsSkeleton rows={3} />
              ) : (
                <div className="space-y-5">
                  <Field
                    label="Base currency"
                    htmlFor="currency"
                    error={moneyErrors.currency}
                    hint={`Amounts show like ${format(fromMinorUnits(123456n * BigInt(10 ** Math.max(0, currencyInfo.minorUnits - 2)), currencyInfo.code))}.`}
                  >
                    <NativeSelect
                      id="currency"
                      value={currency}
                      aria-invalid={!!moneyErrors.currency}
                      onChange={(e) => {
                        setCurrency(e.target.value);
                        // The income's allowed decimals depend on the currency, so re-check it on save.
                        setMoneyErrors((prev) => ({ ...prev, currency: undefined, income: undefined }));
                      }}
                    >
                      <optgroup label="Popular">
                        {POPULAR_CURRENCIES.map((code) => {
                          const c = getCurrencyInfo(code);
                          return (
                            <option key={`p-${code}`} value={code}>
                              {c.code} — {c.name} ({c.symbol})
                            </option>
                          );
                        })}
                      </optgroup>
                      <optgroup label="All currencies">
                        {SORTED_CURRENCIES.filter((c) => !POPULAR_CURRENCIES.includes(c.code)).map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} — {c.name} ({c.symbol})
                          </option>
                        ))}
                      </optgroup>
                    </NativeSelect>
                  </Field>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field
                      label="Payday"
                      htmlFor="payday"
                      error={moneyErrors.payday}
                      hint={`Your budget month runs from the ${ordinal(paydayStartDay)} to the ${ordinal(cycleEnd)} of the next month, so it lines up with your pay.`}
                    >
                      <NativeSelect
                        id="payday"
                        value={paydayStartDay}
                        aria-invalid={!!moneyErrors.payday}
                        onChange={(e) => {
                          setPaydayStartDay(Number(e.target.value));
                          setMoneyErrors((prev) => ({ ...prev, payday: undefined }));
                        }}
                      >
                        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            {d === 1 ? "1st (calendar month)" : `${ordinal(d)} of the month`}
                          </option>
                        ))}
                      </NativeSelect>
                    </Field>

                    <Field
                      label="Usual monthly income"
                      htmlFor="baseline-income"
                      error={moneyErrors.income}
                      hint="Your take-home pay in a normal month. We use it to work out what's safe to spend."
                    >
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3">
                          {currencyInfo.symbol}
                        </span>
                        <Input
                          id="baseline-income"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0"
                          value={baselineIncome}
                          aria-invalid={!!moneyErrors.income}
                          onChange={(e) => {
                            setBaselineIncome(e.target.value);
                            setMoneyErrors((prev) => ({ ...prev, income: undefined }));
                          }}
                          className="num"
                          style={{ paddingLeft: `${Math.max(2, currencyInfo.symbol.length * 0.6 + 1.6)}rem` }}
                        />
                      </div>
                    </Field>
                  </div>
                </div>
              )}
              <CardFooter className="justify-end">
                <Button type="submit" disabled={loading || savingMoney || !moneyDirty}>
                  {savingMoney ? "Saving…" : "Save changes"}
                </Button>
              </CardFooter>
            </form>
          </Card>

          {/* ── Appearance ──────────────────────────────────────── */}
          <Card id="appearance" className="scroll-mt-20 lg:scroll-mt-10">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Light, dark, or follow your device. Saved on this device straight away.</CardDescription>
              </div>
              <ThemeToggle />
            </div>
          </Card>

          {/* ── Install the app ─────────────────────────────────── */}
          <InstallAppSettingsCard id="install" className="scroll-mt-20 lg:scroll-mt-10" />

          {/* ── Categories ──────────────────────────────────────── */}
          <CategoriesSection id="categories" loading={loading} rawCategories={rawCategories} onChanged={loadAll} />

          {/* ── Support ─────────────────────────────────────────── */}
          <Card id="support" className="scroll-mt-20 overflow-hidden lg:scroll-mt-10">
            <CardHeader>
              <div>
                <CardTitle>Support Calm Coins</CardTitle>
                <CardDescription>
                  Every feature is free for everyone — no ads and no data selling. Donations keep it that way.
                </CardDescription>
              </div>
              <Badge variant="positive">Free forever</Badge>
            </CardHeader>
            <CardFooter className="flex-wrap justify-end gap-2 pt-0">
              <Button variant="outline" asChild>
                <Link href="/support">
                  <Heart className="heartbeat fill-heart/25 text-heart" /> Ways to help
                </Link>
              </Button>
              <DonateButton href={"/support#donate" as Route}>Buy me a coffee</DonateButton>
            </CardFooter>
          </Card>
        </div>
      </div>

    </div>
  );
}

function FieldsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-10" />
        </div>
      ))}
    </div>
  );
}

/* ── Categories ───────────────────────────────────────────────────────── */

function CategoriesSection({
  id,
  loading,
  rawCategories,
  onChanged,
}: {
  id: string;
  loading: boolean;
  rawCategories: any[];
  onChanged: () => Promise<void> | void;
}) {
  const [kindFilter, setKindFilter] = useState<"expense" | "income">("expense");
  const [search, setSearch] = useState("");

  // Dialog state
  const [modalOpened, setModalOpened] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<"expense" | "income">("expense");
  const [catIconKey, setCatIconKey] = useState("IconTag");
  const [catColour, setCatColour] = useState("#10B981");
  const [catParentId, setCatParentId] = useState<string>("none");
  const [saving, setSaving] = useState(false);
  const [catErrors, setCatErrors] = useState<Errors>({});
  const clearCatError = (key: string) => setCatErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

  const [deleting, setDeleting] = useState<any | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const categories = useMemo(() => dedupeCategories(rawCategories), [rawCategories]);
  const byId = useMemo(() => new Map(rawCategories.map((c) => [c.id, c])), [rawCategories]);

  const counts = useMemo(
    () => ({
      expense: categories.filter((c) => c.kind === "expense").length,
      income: categories.filter((c) => c.kind === "income").length,
    }),
    [categories]
  );

  // Ordered: each top-level category followed by its subcategories.
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ofKind = categories.filter((c) => c.kind === kindFilter);
    if (q) {
      return ofKind
        .filter((c) => String(c.name).toLowerCase().includes(q))
        .map((c) => ({ cat: c, depth: c.parentId ? 1 : 0 }));
    }
    const ids = new Set(ofKind.map((c) => c.id));
    const tops = ofKind.filter((c) => !c.parentId || !ids.has(c.parentId));
    const out: { cat: any; depth: number }[] = [];
    for (const t of tops) {
      out.push({ cat: t, depth: 0 });
      for (const child of ofKind.filter((c) => c.parentId === t.id)) out.push({ cat: child, depth: 1 });
    }
    return out;
  }, [categories, kindFilter, search]);

  const parentCategories = categories.filter(
    (c) => !c.parentId && c.kind === catKind && c.id !== editingCategory?.id
  );

  const openCreateCategory = () => {
    setEditingCategory(null);
    setCatName("");
    setCatKind(kindFilter);
    setCatIconKey("IconTag");
    setCatColour("#10B981");
    setCatParentId("none");
    setCatErrors({});
    setModalOpened(true);
  };

  const openEditCategory = (cat: any) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatKind(cat.kind);
    setCatIconKey(cat.iconKey || "IconTag");
    setCatColour(cat.colour || "#10B981");
    setCatParentId(cat.parentId || "none");
    setCatErrors({});
    setModalOpened(true);
  };

  const CAT_FIELD_IDS: Record<string, string> = {
    name: "cat-name",
    kind: "cat-kind",
    parent: "cat-parent",
    icon: "cat-icon",
    colour: "cat-colour",
  };

  const validateCategory = (): { errors: Errors; name: string | undefined } => {
    const errors: Errors = {};
    const nameCheck = checkName(catName, { label: "a category name" });
    const parentId = catParentId === "none" ? null : catParentId;
    const parent = parentId ? categories.find((c) => c.id === parentId) : null;
    const hasChildren = !!editingCategory && categories.some((c) => c.parentId === editingCategory.id);

    if (!nameCheck.ok) {
      errors.name = nameCheck.error;
    } else {
      // No two categories with the same name in the same place (kind + parent), ignoring case.
      const lower = nameCheck.value.toLowerCase();
      const clash = categories.find(
        (c) =>
          c.id !== editingCategory?.id &&
          c.kind === catKind &&
          (c.parentId ?? null) === parentId &&
          String(c.name).trim().replace(/\s+/g, " ").toLowerCase() === lower
      );
      if (clash) {
        errors.name = parent
          ? `${parent.name} already has a subcategory called "${clash.name}".`
          : `You already have ${catKind === "income" ? "an income" : "an expense"} category called "${clash.name}".`;
      }
    }

    if (hasChildren && editingCategory && catKind !== editingCategory.kind) {
      errors.kind = "This category has subcategories, so its type can't change.";
    }

    if (parentId) {
      if (!parent || !parentCategories.some((p) => p.id === parentId)) {
        errors.parent = `Pick a top-level ${catKind} category, or Nothing.`;
      } else if (hasChildren) {
        errors.parent = "This category has subcategories, so it can't go inside another one.";
      }
    }

    // Icons outside the picker are only fine if the category already had them (some defaults do).
    if (!ICON_KEYS.has(catIconKey) && catIconKey !== editingCategory?.iconKey) {
      errors.icon = "Pick an icon.";
    }
    if (!HEX_COLOUR_RE.test(catColour)) errors.colour = "Pick a colour.";

    return { errors, name: nameCheck.ok ? nameCheck.value : undefined };
  };

  const handleSaveCategory = async () => {
    const { errors, name } = validateCategory();
    setCatErrors(errors);
    if (Object.values(errors).some(Boolean) || !name) {
      focusFirstError(errors, (k) => CAT_FIELD_IDS[k] ?? k);
      return;
    }
    setSaving(true);
    const payload = {
      name,
      kind: catKind,
      iconKey: catIconKey,
      colour: catColour,
      parentId: catParentId === "none" ? null : catParentId,
    };
    try {
      if (editingCategory) {
        await fetchApi(`/v1/categories/${editingCategory.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast.success("Category updated", payload.name);
      } else {
        await fetchApi("/v1/categories", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Category added", payload.name);
      }
      setModalOpened(false);
      await onChanged();
    } catch (err: any) {
      toast.error("Couldn't save category", err.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await fetchApi(`/v1/categories/${deleting.id}`, { method: "DELETE" });
      toast.success("Category deleted", deleting.name);
      setDeleting(null);
      await onChanged();
    } catch (err: any) {
      toast.error("Couldn't delete category", err.message || "Please try again.");
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <Card id={id} className="scroll-mt-20 lg:scroll-mt-10">
      <CardHeader className="flex-col sm:flex-row">
        <div>
          <CardTitle>Categories</CardTitle>
          <CardDescription>Group your spending and income. Tap one to change its name, icon or colour.</CardDescription>
        </div>
        <Button onClick={openCreateCategory} size="sm" className="shrink-0" disabled={loading}>
          <Plus /> Add category
        </Button>
      </CardHeader>

      <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          value={kindFilter}
          onChange={setKindFilter}
          layoutId="settings-cat-kind"
          options={[
            { value: "expense", label: `Expenses · ${counts.expense}` },
            { value: "income", label: `Income · ${counts.income}` },
          ]}
        />
        <div className="relative sm:w-60">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" />
          <Input
            placeholder="Search categories"
            aria-label="Search categories"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-xl" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Tags}
          title={search ? "No matching categories" : "No categories yet"}
          description={search ? "Try a different search." : "Add a category to start grouping transactions."}
          className="py-8"
        />
      ) : (
        <ul className="-mx-2 divide-y divide-line">
          {rows.map(({ cat, depth }) => {
            const parent = cat.parentId ? byId.get(cat.parentId) : null;
            return (
              <li key={cat.id} className={cn("flex items-center gap-3 px-2 py-2", depth === 1 && !search && "pl-8 sm:pl-12")}>
                <button
                  type="button"
                  onClick={() => openEditCategory(cat)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1 text-left"
                >
                  <CategoryAvatar iconKey={cat.iconKey} colour={cat.colour} size={depth === 1 && !search ? 32 : 36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{cat.name}</span>
                    {search && parent && <span className="block truncate text-xs text-fg-3">in {parent.name}</span>}
                  </span>
                  {cat.isSystemDefault ? (
                    <Badge variant="secondary" className="hidden sm:inline-flex">
                      Default
                    </Badge>
                  ) : null}
                </button>
                <div className="flex shrink-0 items-center">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEditCategory(cat)}
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="hover:bg-negative-subtle hover:text-negative"
                    onClick={() => setDeleting(cat)}
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Add / edit */}
      <Dialog open={modalOpened} onOpenChange={setModalOpened}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCategory ? "Edit category" : "Add category"}</DialogTitle>
            <DialogDescription>Pick a name, icon and colour so it&apos;s easy to spot.</DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveCategory();
            }}
          >
            <div className="flex items-center gap-3 rounded-xl bg-surface-2/60 p-3">
              <CategoryAvatar iconKey={catIconKey} colour={catColour} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{catName.trim() || "New category"}</p>
                <p className="text-xs text-fg-3">
                  {catKind === "expense" ? "Expense" : "Income"}
                  {catParentId !== "none" && ` · in ${byId.get(catParentId)?.name ?? ""}`}
                </p>
              </div>
            </div>

            <Field label="Name" htmlFor="cat-name" error={catErrors.name}>
              <Input
                id="cat-name"
                placeholder="e.g. Groceries"
                value={catName}
                maxLength={100}
                aria-invalid={!!catErrors.name}
                onChange={(e) => {
                  setCatName(e.target.value);
                  clearCatError("name");
                }}
                autoFocus
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type" error={catErrors.kind}>
                <div id="cat-kind" tabIndex={-1} aria-invalid={!!catErrors.kind} className="rounded-xl outline-none">
                  <SegmentedControl
                    value={catKind}
                    onChange={(v) => {
                      setCatKind(v);
                      // Parents must be the same kind, so switching kind resets the parent.
                      setCatParentId("none");
                      setCatErrors((prev) => ({ ...prev, kind: undefined, parent: undefined, name: undefined }));
                    }}
                    layoutId="cat-dialog-kind"
                    className="w-full [&>button]:flex-1 [&>button]:justify-center"
                    options={[
                      { value: "expense", label: "Expense" },
                      { value: "income", label: "Income" },
                    ]}
                  />
                </div>
              </Field>
              <Field label="Inside" htmlFor="cat-parent" error={catErrors.parent}>
                <NativeSelect
                  id="cat-parent"
                  value={catParentId}
                  aria-invalid={!!catErrors.parent}
                  onChange={(e) => {
                    setCatParentId(e.target.value);
                    // The duplicate-name rule depends on the parent too.
                    setCatErrors((prev) => ({ ...prev, parent: undefined, name: undefined }));
                  }}
                >
                  <option value="none">Nothing (top level)</option>
                  {parentCategories.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <Field label="Icon" error={catErrors.icon}>
              <div
                id="cat-icon"
                tabIndex={-1}
                className="grid grid-cols-8 gap-1.5 rounded-lg outline-none"
                role="radiogroup"
                aria-label="Icon"
                aria-invalid={!!catErrors.icon}
              >
                {CATEGORY_ICON_LIBRARY.map((item) => {
                  const Icon = item.icon;
                  const active = item.key === catIconKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={item.label}
                      title={item.label}
                      onClick={() => {
                        setCatIconKey(item.key);
                        clearCatError("icon");
                      }}
                      className={cn(
                        "grid aspect-square place-items-center rounded-lg border transition-colors",
                        active
                          ? "border-accent bg-surface-2 text-fg"
                          : "border-transparent text-fg-2 hover:bg-surface-2 hover:text-fg"
                      )}
                    >
                      <Icon className="size-4" />
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Colour" error={catErrors.colour}>
              <div id="cat-colour" tabIndex={-1} className="flex flex-wrap items-center gap-2 rounded-lg outline-none">
                {COLOUR_PRESETS.map((hex) => {
                  const active = hex.toLowerCase() === catColour.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Colour ${hex}`}
                      aria-pressed={active}
                      onClick={() => {
                        setCatColour(hex);
                        clearCatError("colour");
                      }}
                      className={cn(
                        "grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-surface transition-shadow",
                        active && "ring-2 ring-fg"
                      )}
                      style={{ backgroundColor: hex }}
                    >
                      {active && <Check className="size-4" style={{ color: "#fff" }} />}
                    </button>
                  );
                })}
                <label className="relative grid size-8 cursor-pointer place-items-center overflow-hidden rounded-full border border-dashed border-line-strong text-fg-3 hover:text-fg">
                  <Plus className="size-4" />
                  <span className="sr-only">Custom colour</span>
                  <input
                    type="color"
                    value={catColour}
                    onChange={(e) => {
                      setCatColour(e.target.value);
                      clearCatError("colour");
                    }}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </Field>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpened(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editingCategory ? "Save changes" : "Add category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete category?</DialogTitle>
            <DialogDescription>
              &ldquo;{deleting?.name}&rdquo; will be removed from your list. Existing transactions keep their history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteCategory} disabled={deleteBusy}>
              {deleteBusy ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
