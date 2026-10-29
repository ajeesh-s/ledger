"use client";

/**
 * Bank statement import: Upload → Match columns → Review & save.
 * The file is read in the browser; only reviewed rows are sent, in one request, saved atomically.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Upload,
} from "lucide-react";
import { format, fromMinorUnits } from "@ledger/core";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { LEDGER_CHANGED_EVENT } from "@/lib/use-ledger-refresh";
import { ACCEPTED_EXTENSIONS, readStatementFile, StatementFileError, type Sheet } from "@/lib/import/read-file";
import { track } from "@/lib/analytics";
import {
  buildCategoryMemory,
  buildRows,
  columnLetter,
  dataRows,
  detectDateFormat,
  duplicateKey,
  guessMapping,
  headerLabels,
  markDuplicates,
  recheckExistingDuplicate,
  rowMinor,
  suggestCategory,
  validateRow,
  DESCRIPTION_MAX,
  type ColumnMapping,
  type DateFormat,
  type ImportRow,
} from "@/lib/import/statement";
import { CategorySelect, dedupeCategories } from "@/components/CategorySelect";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, PageHeader, SegmentedControl, Skeleton } from "@/components/ui/kit";

type Step = "upload" | "map" | "review" | "done";
type Filter = "all" | "issues" | "duplicates" | "excluded";

const PAGE_SIZE = 100;
const MAX_IMPORT_ROWS = 5000;

const STEPS: { id: Exclude<Step, "done">; label: string }[] = [
  { id: "upload", label: "Upload" },
  { id: "map", label: "Match columns" },
  { id: "review", label: "Review & save" },
];

const DATE_FORMAT_LABEL: Record<DateFormat, string> = {
  DMY: "Day / Month / Year (31/12/2026)",
  MDY: "Month / Day / Year (12/31/2026)",
  YMD: "Year-Month-Day (2026-12-31)",
};

export default function ImportStatementPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");

  // Data from the server
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // Step 1
  const [accountId, setAccountId] = useState("");
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [reading, setReading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Step 2
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);

  // Step 3
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [existingKeys, setExistingKeys] = useState<Set<string>>(new Set());
  const [preparing, setPreparing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  // Rows shown in the current filtered view. Captured when the filter is chosen so a row doesn't vanish
  // while you're fixing it; the counts in the filter labels stay live.
  const [viewIds, setViewIds] = useState<Set<string> | null>(null);
  const [page, setPage] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null);

  const account = accounts.find((a) => a.id === accountId);
  const currency: string = account?.currency || "GBP";
  const grid = sheets[sheetIndex]?.grid ?? [];

  useEffect(() => {
    (async () => {
      try {
        const [acc, cats] = await Promise.all([
          fetchApi<{ data: any[] }>("/v1/accounts"),
          fetchApi<{ data: any[] }>("/v1/categories").catch(() => ({ data: [] as any[] })),
        ]);
        const active = (acc.data ?? []).filter((a) => !a.isArchived);
        setAccounts(active);
        setCategories(dedupeCategories(cats.data ?? []));
        if (active[0]) setAccountId((prev) => prev || active[0].id);
      } catch (err: any) {
        toast.error("Couldn't load your accounts", err?.message);
      } finally {
        setLoadingMeta(false);
      }
    })();
  }, []);

  // ── Step 1: read the file ────────────────────────────────────────────────
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setReading(true);
    try {
      const read = await readStatementFile(file);
      setFileName(file.name);
      setSheets(read);
      // Pick the sheet with the most rows (statements are usually the biggest one).
      const biggest = read.reduce((best, s, i) => (s.grid.length > read[best]!.grid.length ? i : best), 0);
      setSheetIndex(biggest);
      setMapping(guessMapping(read[biggest]!.grid));
    } catch (err) {
      setUploadError(err instanceof StatementFileError ? err.message : "We couldn't read that file. Try exporting it again.");
      setSheets([]);
      setFileName("");
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const changeSheet = (i: number) => {
    setSheetIndex(i);
    setMapping(guessMapping(sheets[i]!.grid));
  };

  // ── Step 2: mapping helpers ─────────────────────────────────────────────
  const labels = useMemo(() => (mapping ? headerLabels(grid, mapping.headerRow) : []), [grid, mapping]);
  const previewRows = useMemo(
    () => (mapping ? buildRows(grid, mapping, () => "preview").slice(0, 6) : []),
    [grid, mapping]
  );
  const dateAmbiguous = useMemo(() => {
    if (!mapping || mapping.dateCol === null) return false;
    return detectDateFormat(dataRows(grid, mapping.headerRow).map((r) => r[mapping.dateCol!])).ambiguous;
  }, [grid, mapping]);

  const mappingErrors = useMemo(() => {
    const e: string[] = [];
    if (!mapping) return e;
    if (mapping.dateCol === null) e.push("Choose the column with the date.");
    if (mapping.amountMode === "single" && mapping.amountCol === null) e.push("Choose the column with the amount.");
    if (mapping.amountMode === "split" && (mapping.debitCol === null || mapping.creditCol === null))
      e.push("Choose both the money-out and money-in columns.");
    if (mapping.amountMode === "split" && mapping.debitCol !== null && mapping.debitCol === mapping.creditCol)
      e.push("Money out and money in must be different columns.");
    if (mapping.dateCol !== null && previewRows.length && previewRows.every((r) => !r.date))
      e.push("We can't read any dates in that column — check the column or the date format.");
    return e;
  }, [mapping, previewRows]);

  const update = (patch: Partial<ColumnMapping>) => setMapping((m) => (m ? { ...m, ...patch } : m));

  // ── Step 3: build, validate, find duplicates, suggest categories ────────
  const prepareReview = async () => {
    if (!mapping || !account) return;
    setPreparing(true);
    try {
      const built = buildRows(grid, mapping, () => crypto.randomUUID());
      if (!built.length) {
        toast.error("No transactions found", "Check the header row and columns.");
        return;
      }
      if (built.length > MAX_IMPORT_ROWS) {
        toast.error("That's a lot of rows", `Import at most ${MAX_IMPORT_ROWS} at a time — export a shorter date range.`);
        return;
      }
      const dates = built.map((r) => r.date).filter(Boolean).sort();
      const [existing, history] = await Promise.all([
        dates.length
          ? fetchApi<{ data: any[] }>(
              `/v1/transactions?accountId=${account.id}&startDate=${dates[0]}&endDate=${dates[dates.length - 1]}&limit=5000`
            ).catch(() => ({ data: [] as any[] }))
          : Promise.resolve({ data: [] as any[] }),
        fetchApi<{ data: any[] }>(`/v1/transactions?limit=1000`).catch(() => ({ data: [] as any[] })),
      ]);
      const keys = new Set((existing.data ?? []).map((t) => duplicateKey(t.occurredOn, t.amountMinor, t.note ?? "")));
      setExistingKeys(keys);
      const memory = buildCategoryMemory(history.data ?? []);
      const validCats = new Set(categories.map((c) => c.id));

      const checked = markDuplicates(
        built.map((r) => ({ ...r, errors: validateRow(r, currency) })),
        keys,
        currency
      ).map((r) => {
        const amt = Number(r.amount);
        const suggestion = Number.isFinite(amt) ? suggestCategory(memory, r.description, amt, categories) : null;
        return { ...r, categoryId: suggestion && validCats.has(suggestion) ? suggestion : null };
      });

      setRows(checked);
      chooseFilter(checked.some((r) => r.include && Object.keys(r.errors).length) ? "issues" : "all", checked);
      setStep("review");
    } finally {
      setPreparing(false);
    }
  };

  const editRow = useCallback(
    (id: string, patch: Partial<Pick<ImportRow, "date" | "description" | "amount" | "categoryId" | "include">>) => {
      setRows((prev) =>
        prev.map((r) => {
          if (r.id !== id) return r;
          const next = { ...r, ...patch };
          next.errors = validateRow(next, currency);
          // A fixed row may turn out to be something already saved in this account.
          if (patch.date !== undefined || patch.amount !== undefined || patch.description !== undefined) {
            next.duplicate = recheckExistingDuplicate(next, existingKeys, currency);
          }
          // If the sign flips, a category of the wrong kind no longer fits.
          if (patch.amount !== undefined && next.categoryId) {
            const cat = categories.find((c) => c.id === next.categoryId);
            const isIncome = !/^[−-]/.test(next.amount.trim());
            if (cat && (cat.kind === "income") !== isIncome) next.categoryId = null;
          }
          return next;
        })
      );
    },
    [currency, categories, existingKeys]
  );

  const setAllIncluded = (include: boolean, which: (r: ImportRow) => boolean = () => true) =>
    setRows((prev) => prev.map((r) => (which(r) ? { ...r, include } : r)));

  // ── Summary ─────────────────────────────────────────────────────────────
  const summary = useMemo(() => {
    const included = rows.filter((r) => r.include);
    const invalid = included.filter((r) => Object.keys(r.errors).length > 0);
    let moneyIn = 0n;
    let moneyOut = 0n;
    const dates: string[] = [];
    for (const r of included) {
      const m = rowMinor(r, currency);
      if (m === null) continue;
      if (m > 0n) moneyIn += m;
      else moneyOut += -m;
      if (r.date) dates.push(r.date);
    }
    dates.sort();
    return {
      included: included.length,
      invalid: invalid.length,
      duplicates: rows.filter((r) => r.duplicate).length,
      excluded: rows.length - included.length,
      issues: rows.filter((r) => r.include && Object.keys(r.errors).length > 0).length,
      moneyIn,
      moneyOut,
      from: dates[0],
      to: dates[dates.length - 1],
    };
  }, [rows, currency]);

  const matchesFilter = (r: ImportRow, f: Filter) =>
    f === "issues" ? r.include && Object.keys(r.errors).length > 0 : f === "duplicates" ? !!r.duplicate : f === "excluded" ? !r.include : true;
  const chooseFilter = (f: Filter, from: ImportRow[] = rows) => {
    setFilter(f);
    setPage(0);
    setViewIds(f === "all" ? null : new Set(from.filter((r) => matchesFilter(r, f)).map((r) => r.id)));
  };
  const filtered = useMemo(() => (viewIds ? rows.filter((r) => viewIds.has(r.id)) : rows), [rows, viewIds]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1);
  }, [page, pageCount]);

  const money = (minor: bigint) => format(fromMinorUnits(minor, currency));
  const canSave = summary.included > 0 && summary.invalid === 0;

  const saveAll = async () => {
    if (!canSave || !account) return;
    setSaving(true);
    try {
      const payload = rows
        .filter((r) => r.include)
        .map((r) => ({
          clientId: r.id,
          occurredOn: r.date,
          amountMinor: rowMinor(r, currency)!.toString(),
          note: r.description ? r.description.slice(0, DESCRIPTION_MAX) : null,
          categoryId: r.categoryId,
        }));
      const res = await fetchApi<{ data: { created: number; skipped: number } }>("/v1/transactions/import", {
        method: "POST",
        body: JSON.stringify({ accountId: account.id, rows: payload }),
      });
      setResult(res.data);
      setConfirmOpen(false);
      setStep("done");
      track("statement_imported");
      window.dispatchEvent(new CustomEvent(LEDGER_CHANGED_EVENT));
      toast.success("Statement imported", `${res.data.created} transactions added to ${account.name}.`);
    } catch (err: any) {
      toast.error("Nothing was saved", err?.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setStep("upload");
    setSheets([]);
    setFileName("");
    setMapping(null);
    setRows([]);
    setResult(null);
    setUploadError(null);
  };

  // ── Render ───────────────────────────────────────────────────────────────
  const stepIndex = step === "done" ? 3 : STEPS.findIndex((s) => s.id === step);

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Import a bank statement"
        description="Bring in transactions from any bank's Excel or CSV export. You check every row before anything is saved."
        actions={
          <Button variant="ghost" asChild>
            <Link href="/transactions">
              <ArrowLeft /> Back to transactions
            </Link>
          </Button>
        }
      />

      {/* Stepper */}
      <ol className="flex items-center gap-2 text-[13px]" aria-label="Import steps">
        {STEPS.map((s, i) => {
          const done = i < stepIndex;
          const active = i === stepIndex;
          return (
            <li key={s.id} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full text-xs font-semibold transition-colors",
                  done ? "bg-positive text-white" : active ? "bg-primary text-on-primary" : "bg-surface-2 text-fg-3"
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className={cn("hidden font-medium sm:inline", active ? "text-fg" : "text-fg-3")}>{s.label}</span>
              {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-line sm:w-10" />}
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait" initial={false}>
        {/* ─────────────────── Step 1: Upload ─────────────────── */}
        {step === "upload" && (
          <motion.div key="upload" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            {loadingMeta ? (
              <Skeleton className="h-64" />
            ) : accounts.length === 0 ? (
              <Card>
                <EmptyState
                  icon={FileSpreadsheet}
                  title="Create an account first"
                  description="Imported transactions go into one of your accounts, like Everyday or Savings."
                  action={
                    <Button asChild>
                      <Link href="/accounts">Create an account</Link>
                    </Button>
                  }
                />
              </Card>
            ) : (
              <Card className="space-y-5">
                <Field label="Import into" htmlFor="import-account" hint="The statement's currency should match this account.">
                  <NativeSelect id="import-account" value={accountId} onChange={(e) => setAccountId(e.target.value)} className="sm:max-w-sm">
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {a.currency}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    void handleFile(e.dataTransfer.files?.[0]);
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
                    dragOver ? "border-accent bg-primary-subtle" : "border-line-strong bg-surface-2/40"
                  )}
                >
                  <motion.span
                    animate={reading ? { rotate: 360 } : { rotate: 0 }}
                    transition={reading ? { repeat: Infinity, duration: 1.2, ease: "linear" } : {}}
                    className="grid size-12 place-items-center rounded-2xl bg-surface text-accent shadow-card"
                  >
                    {reading ? <RotateCcw className="size-6" /> : <Upload className="size-6" />}
                  </motion.span>
                  <p className="mt-4 text-[15px] font-medium text-fg">
                    {reading ? "Reading your statement…" : fileName ? fileName : "Drop your statement here"}
                  </p>
                  <p className="mt-1 text-sm text-fg-2">Excel (.xlsx, .xls) or CSV, up to 10 MB, from any bank.</p>
                  <input
                    ref={fileInput}
                    id="import-file"
                    type="file"
                    accept={ACCEPTED_EXTENSIONS.join(",")}
                    className="sr-only"
                    onChange={(e) => void handleFile(e.target.files?.[0])}
                  />
                  <Button variant="outline" className="mt-5" disabled={reading} onClick={() => fileInput.current?.click()}>
                    <FileSpreadsheet /> {fileName ? "Choose a different file" : "Choose file"}
                  </Button>
                  {uploadError && (
                    <p role="alert" className="mt-4 flex items-center gap-1.5 text-sm text-negative">
                      <AlertTriangle className="size-4" /> {uploadError}
                    </p>
                  )}
                </div>

                {sheets.length > 1 && (
                  <Field label="Sheet" htmlFor="import-sheet">
                    <NativeSelect id="import-sheet" value={sheetIndex} onChange={(e) => changeSheet(Number(e.target.value))} className="sm:max-w-sm">
                      {sheets.map((s, i) => (
                        <option key={s.name} value={i}>
                          {s.name} ({s.grid.length} rows)
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                )}

                <div className="flex flex-col-reverse items-start justify-between gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
                  <p className="flex items-center gap-1.5 text-xs text-fg-3">
                    <Lock className="size-3.5" /> Your file is read on this device. Only the rows you approve are saved.
                  </p>
                  <Button disabled={!sheets.length || !accountId} onClick={() => setStep("map")}>
                    Continue <ArrowRight />
                  </Button>
                </div>
              </Card>
            )}
          </motion.div>
        )}

        {/* ─────────────────── Step 2: Match columns ─────────────────── */}
        {step === "map" && mapping && (
          <motion.div key="map" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <Card className="space-y-5">
              <div>
                <h2 className="text-[15px] font-semibold text-fg">Tell us what each column means</h2>
                <p className="mt-0.5 text-[13px] text-fg-2">
                  We&apos;ve made a guess from <span className="font-medium text-fg">{fileName}</span>. Check it against the preview below.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Header row" htmlFor="map-header" hint="The row with the column names.">
                  <NativeSelect
                    id="map-header"
                    value={mapping.headerRow}
                    onChange={(e) => {
                      const headerRow = Number(e.target.value);
                      // Re-guess columns for the chosen header, keeping the user's sign preference.
                      setMapping({ ...guessMapping(grid, headerRow), invertSign: mapping.invertSign });
                    }}
                  >
                    {grid.slice(0, 30).map((r, i) => (
                      <option key={i} value={i}>
                        Row {i + 1}: {r.filter((c) => String(c ?? "").trim()).slice(0, 4).map(String).join(" · ").slice(0, 60) || "(empty)"}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>

                <Field label="Date" htmlFor="map-date">
                  <ColumnSelect id="map-date" labels={labels} value={mapping.dateCol} onChange={(v) => update({ dateCol: v })} />
                </Field>

                <Field label="Date format" htmlFor="map-date-format" hint={dateAmbiguous ? "Your dates could be read either way — please confirm." : undefined}>
                  <NativeSelect
                    id="map-date-format"
                    value={mapping.dateFormat}
                    onChange={(e) => update({ dateFormat: e.target.value as DateFormat })}
                    aria-invalid={dateAmbiguous || undefined}
                  >
                    {(Object.keys(DATE_FORMAT_LABEL) as DateFormat[]).map((f) => (
                      <option key={f} value={f}>
                        {DATE_FORMAT_LABEL[f]}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <span className="block text-[13px] font-medium text-fg">Description</span>
                  <div className="flex flex-wrap gap-1.5">
                    {labels.map((l, i) => {
                      const on = mapping.descriptionCols.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            update({
                              descriptionCols: on ? mapping.descriptionCols.filter((c) => c !== i) : [...mapping.descriptionCols, i].sort((a, b) => a - b),
                            })
                          }
                          className={cn(
                            "h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                            on ? "border-accent/40 bg-primary-subtle text-primary-subtle-fg" : "border-line text-fg-2 hover:border-line-strong hover:text-fg"
                          )}
                        >
                          {on && <Check className="mr-1 inline size-3" />}
                          {l}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-fg-3">Pick one or more columns — they&apos;re joined into the note.</p>
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <span className="block text-[13px] font-medium text-fg">How does your bank show amounts?</span>
                  <SegmentedControl
                    value={mapping.amountMode}
                    onChange={(v) => update({ amountMode: v })}
                    layoutId="import-amount-mode"
                    options={[
                      { value: "single", label: "One amount column" },
                      { value: "split", label: "Money out & money in columns" },
                    ]}
                  />
                </div>

                {mapping.amountMode === "single" ? (
                  <>
                    <Field label="Amount" htmlFor="map-amount">
                      <ColumnSelect id="map-amount" labels={labels} value={mapping.amountCol} onChange={(v) => update({ amountCol: v })} />
                    </Field>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2/60 p-3 sm:col-span-1 lg:col-span-2">
                      <label htmlFor="map-invert" className="text-[13px] text-fg">
                        <span className="font-medium">Spending shows as positive numbers</span>
                        <span className="block text-xs text-fg-3">Turn on if purchases appear without a minus sign.</span>
                      </label>
                      <Switch id="map-invert" checked={mapping.invertSign} onCheckedChange={(v) => update({ invertSign: v })} />
                    </div>
                  </>
                ) : (
                  <>
                    <Field label="Money out (spending)" htmlFor="map-debit">
                      <ColumnSelect id="map-debit" labels={labels} value={mapping.debitCol} onChange={(v) => update({ debitCol: v })} />
                    </Field>
                    <Field label="Money in (income)" htmlFor="map-credit">
                      <ColumnSelect id="map-credit" labels={labels} value={mapping.creditCol} onChange={(v) => update({ creditCol: v })} />
                    </Field>
                  </>
                )}

                <Field label="Number format" htmlFor="map-decimal">
                  <NativeSelect
                    id="map-decimal"
                    value={mapping.decimalSeparator}
                    onChange={(e) => update({ decimalSeparator: e.target.value as "." | "," })}
                  >
                    <option value=".">1,234.56 (dot for decimals)</option>
                    <option value=",">1.234,56 or 1 234,56 (comma for decimals)</option>
                  </NativeSelect>
                </Field>
              </div>

              {/* Live preview */}
              <div className="space-y-2">
                <h3 className="text-[13px] font-medium text-fg">Preview</h3>
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-fg-3">
                        <th className="px-3 py-2 font-medium">Row</th>
                        <th className="px-3 py-2 font-medium">Date</th>
                        <th className="px-3 py-2 font-medium">Description</th>
                        <th className="px-3 py-2 text-right font-medium">Amount ({currency})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {previewRows.map((r) => {
                        const amt = Number(r.amount);
                        return (
                          <tr key={r.sourceRow}>
                            <td className="num px-3 py-2 text-xs text-fg-3">{r.sourceRow}</td>
                            <td className={cn("num px-3 py-2", !r.date && "text-negative")}>{r.date || "Can't read"}</td>
                            <td className="max-w-[280px] truncate px-3 py-2 text-fg">{r.description || <span className="text-fg-3">—</span>}</td>
                            <td
                              className={cn(
                                "num px-3 py-2 text-right",
                                !Number.isFinite(amt) || r.amount === "" ? "text-negative" : amt > 0 ? "text-positive" : "text-fg"
                              )}
                            >
                              {r.amount === "" || !Number.isFinite(amt) ? "Can't read" : `${amt > 0 ? "+" : ""}${r.amount}`}
                            </td>
                          </tr>
                        );
                      })}
                      {previewRows.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-sm text-fg-3">
                            No rows below the header — try another header row.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-fg-3">Income shows in green with +, spending with −. Check that a purchase and your salary look right.</p>
              </div>

              {mappingErrors.length > 0 && (
                <ul role="alert" className="space-y-1 rounded-xl border border-negative/25 bg-negative-subtle p-3 text-sm text-negative">
                  {mappingErrors.map((e) => (
                    <li key={e} className="flex items-center gap-1.5">
                      <AlertTriangle className="size-4 shrink-0" /> {e}
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                <Button variant="ghost" onClick={() => setStep("upload")}>
                  <ArrowLeft /> Back
                </Button>
                <Button disabled={mappingErrors.length > 0 || preparing} onClick={() => void prepareReview()}>
                  {preparing ? "Checking rows…" : "Review transactions"} <ArrowRight />
                </Button>
              </div>
            </Card>
          </motion.div>
        )}

        {/* ─────────────────── Step 3: Review ─────────────────── */}
        {step === "review" && (
          <motion.div key="review" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4 pb-28">
            <Card className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <SegmentedControl
                  value={filter}
                  onChange={(v) => chooseFilter(v)}
                  layoutId="import-filter"
                  size="sm"
                  options={[
                    { value: "all", label: `All · ${rows.length}` },
                    { value: "issues", label: `Needs fixing · ${summary.issues}` },
                    { value: "duplicates", label: `Duplicates · ${summary.duplicates}` },
                    { value: "excluded", label: `Excluded · ${summary.excluded}` },
                  ]}
                />
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setAllIncluded(true, (r) => r.duplicate !== "existing")}>
                    Include all
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setAllIncluded(false, (r) => Object.keys(r.errors).length > 0)} disabled={summary.issues === 0}>
                    Exclude rows with problems
                  </Button>
                </div>
              </div>

              {summary.duplicates > 0 && (
                <p className="flex items-start gap-2 rounded-xl bg-warning-subtle p-3 text-[13px] text-fg">
                  <Copy className="mt-0.5 size-4 shrink-0 text-warning" />
                  <span>
                    {rows.filter((r) => r.duplicate === "existing").length > 0 &&
                      "Rows already in this account were left out. "}
                    Repeats within the file are kept — check they&apos;re real.
                  </span>
                </p>
              )}

              {filtered.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title={filter === "issues" && summary.issues === 0 ? "No problems left" : "Nothing here"}
                  description={filter === "issues" ? "Every included row is valid." : "No rows match this view."}
                  className="py-8"
                />
              ) : (
                <ul className="divide-y divide-line">
                  {visible.map((r) => (
                    <ReviewRow key={r.id} row={r} categories={categories} currency={currency} onEdit={editRow} />
                  ))}
                </ul>
              )}

              {pageCount > 1 && (
                <div className="flex items-center justify-between border-t border-line pt-3 text-[13px] text-fg-2">
                  <span>
                    Rows {page * PAGE_SIZE + 1}–{Math.min(filtered.length, (page + 1) * PAGE_SIZE)} of {filtered.length}
                  </span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>

            {/* Sticky summary + Save all */}
            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-64 lg:px-10">
              <div className="mx-auto flex max-w-6xl flex-col gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-overlay backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                  <span className="font-medium text-fg">{summary.included} to import</span>
                  <span className="num text-positive">+{money(summary.moneyIn)}</span>
                  <span className="num text-fg-2">−{money(summary.moneyOut)}</span>
                  {summary.invalid > 0 && (
                    <button
                      type="button"
                      onClick={() => chooseFilter("issues")}
                      className="inline-flex items-center gap-1 font-medium text-negative underline-offset-4 hover:underline"
                    >
                      <AlertTriangle className="size-3.5" /> {summary.invalid} {summary.invalid === 1 ? "row needs" : "rows need"} fixing
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setStep("map")}>
                    <ArrowLeft /> Columns
                  </Button>
                  <Button disabled={!canSave} onClick={() => setConfirmOpen(true)} className="flex-1 sm:flex-none">
                    <Check /> Save all
                  </Button>
                </div>
              </div>
            </div>

            <Dialog open={confirmOpen} onOpenChange={(o) => !saving && setConfirmOpen(o)}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Save {summary.included} transactions?</DialogTitle>
                  <DialogDescription>
                    They&apos;ll be added to <span className="font-medium text-fg">{account?.name}</span> ({currency}). Everything is saved together — if
                    anything fails, nothing is saved.
                  </DialogDescription>
                </DialogHeader>
                <dl className="grid grid-cols-2 gap-3 rounded-xl bg-surface-2/60 p-4 text-sm">
                  <div>
                    <dt className="text-xs text-fg-3">Money in</dt>
                    <dd className="num font-medium text-positive">+{money(summary.moneyIn)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-fg-3">Money out</dt>
                    <dd className="num font-medium text-fg">−{money(summary.moneyOut)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-fg-3">Dates</dt>
                    <dd className="num text-fg">
                      {summary.from} → {summary.to}
                    </dd>
                  </div>
                  {summary.excluded > 0 && (
                    <div className="col-span-2 text-xs text-fg-2">{summary.excluded} excluded rows won&apos;t be saved.</div>
                  )}
                </dl>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={saving}>
                    Cancel
                  </Button>
                  <Button onClick={() => void saveAll()} disabled={saving}>
                    {saving ? "Saving…" : `Save ${summary.included} transactions`}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </motion.div>
        )}

        {/* ─────────────────── Done ─────────────────── */}
        {step === "done" && result && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
            <Card>
              <EmptyState
                icon={CheckCircle2}
                title={`${result.created} transactions imported`}
                description={
                  result.skipped
                    ? `${result.skipped} were already saved earlier and were skipped. Your dashboard and budget are up to date.`
                    : "Your dashboard and budget are up to date."
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button onClick={() => router.push("/transactions")}>View transactions</Button>
                    <Button variant="outline" onClick={reset}>
                      Import another statement
                    </Button>
                  </div>
                }
              />
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ColumnSelect({
  id,
  labels,
  value,
  onChange,
}: {
  id: string;
  labels: string[];
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <NativeSelect id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} aria-invalid={value === null || undefined}>
      <option value="">Choose a column</option>
      {labels.map((l, i) => (
        <option key={i} value={i}>
          {columnLetter(i)} · {l}
        </option>
      ))}
    </NativeSelect>
  );
}

const cellInput =
  "h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-sm text-fg transition-[border-color,box-shadow] hover:border-line-strong focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-negative disabled:opacity-50";

function ReviewRow({
  row,
  categories,
  currency,
  onEdit,
}: {
  row: ImportRow;
  categories: any[];
  currency: string;
  onEdit: (id: string, patch: Partial<Pick<ImportRow, "date" | "description" | "amount" | "categoryId" | "include">>) => void;
}) {
  const hasErrors = Object.keys(row.errors).length > 0;
  const amt = Number(row.amount);
  const kind = Number.isFinite(amt) && amt > 0 ? "income" : "expense";
  const firstError = row.errors.date ?? row.errors.amount ?? row.errors.description;

  return (
    <li className={cn("grid gap-2 py-3 transition-opacity md:grid-cols-[auto_9.5rem_1fr_9rem_13rem] md:items-start md:gap-3", !row.include && "opacity-50")}>
      <div className="flex items-center gap-2 md:pt-2">
        <input
          type="checkbox"
          aria-label={`Include row ${row.sourceRow}`}
          checked={row.include}
          onChange={(e) => onEdit(row.id, { include: e.target.checked })}
          className="size-4 accent-[var(--primary)]"
        />
        <span className="num text-xs text-fg-3">Row {row.sourceRow}</span>
        {row.duplicate === "existing" && <Badge variant="warning">Already imported</Badge>}
        {row.duplicate === "file" && <Badge variant="warning">Repeated in file</Badge>}
        {row.include && hasErrors && (
          <Badge variant="destructive" className="md:hidden">
            Needs fixing
          </Badge>
        )}
      </div>

      <div>
        <input
          type="date"
          aria-label={`Date, row ${row.sourceRow}`}
          value={row.date}
          aria-invalid={(row.include && !!row.errors.date) || undefined}
          onChange={(e) => onEdit(row.id, { date: e.target.value })}
          className={cellInput}
        />
      </div>

      <div>
        <input
          type="text"
          aria-label={`Description, row ${row.sourceRow}`}
          value={row.description}
          maxLength={DESCRIPTION_MAX + 50}
          aria-invalid={(row.include && !!row.errors.description) || undefined}
          onChange={(e) => onEdit(row.id, { description: e.target.value })}
          placeholder="No description"
          className={cellInput}
        />
      </div>

      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Amount in ${currency}, row ${row.sourceRow}`}
          value={row.amount}
          aria-invalid={(row.include && !!row.errors.amount) || undefined}
          onChange={(e) => onEdit(row.id, { amount: e.target.value })}
          className={cn(cellInput, "num pr-12 text-right", Number.isFinite(amt) && amt > 0 && "text-positive")}
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-fg-3">{currency}</span>
      </div>

      <div className="min-w-0">
        <CategorySelect
          categories={categories.filter((c) => c.kind === kind)}
          kindFilter={kind}
          value={row.categoryId}
          onChange={(v) => onEdit(row.id, { categoryId: v || null })}
          placeholder="No category"
          clearLabel="No category"
        />
      </div>

      {row.include && firstError && (
        <p role="alert" className="flex items-center gap-1.5 text-xs text-negative md:col-span-5 md:pl-[1.5rem]">
          <AlertTriangle className="size-3.5 shrink-0" />
          {[row.errors.date && `Date: ${row.errors.date}`, row.errors.amount && `Amount: ${row.errors.amount}`, row.errors.description && `Description: ${row.errors.description}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </li>
  );
}
