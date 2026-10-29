// Bank statement import — pure parsing, mapping and validation (no React, no network).
// Works with any bank's Excel/CSV export: the user confirms which columns hold the date,
// description and amount(s); everything else (header row, date format, decimal separator,
// sign convention) is detected and can be overridden.

import { checkAmount, checkDate } from "@/lib/validation";

export type Cell = string | number | boolean | Date | null | undefined;
export type Grid = Cell[][];

export type DateFormat = "YMD" | "DMY" | "MDY";
export type DecimalSeparator = "." | ",";
export type AmountMode = "single" | "split";

export interface ColumnMapping {
  /** 0-based index of the header row in the sheet. */
  headerRow: number;
  dateCol: number | null;
  /** One or more columns joined into the description (e.g. "Text" + "Reference"). */
  descriptionCols: number[];
  amountMode: AmountMode;
  /** "single" mode: one signed amount column. */
  amountCol: number | null;
  /** "split" mode: money out / money in columns. */
  debitCol: number | null;
  creditCol: number | null;
  dateFormat: DateFormat;
  decimalSeparator: DecimalSeparator;
  /** Flip signs when the bank shows spending as positive numbers (single-column mode). */
  invertSign: boolean;
}

export interface ImportRow {
  /** Stable id; also sent to the API as clientId so retries never duplicate. */
  id: string;
  /** 1-based row number in the original sheet, so users can find it. */
  sourceRow: number;
  include: boolean;
  date: string; // YYYY-MM-DD or "" when it couldn't be read
  description: string;
  /** Signed amount as text in major units (editable). Negative = money out. */
  amount: string;
  categoryId: string | null;
  /** What the file contained in the date cell, to explain a date we couldn't read. */
  rawDate?: string | undefined;
  /** "existing": already in this account. "file": repeated earlier in this statement. */
  duplicate: "existing" | "file" | null;
  errors: RowErrors;
}

export interface RowErrors {
  date?: string | undefined;
  amount?: string | undefined;
  description?: string | undefined;
}

export const DESCRIPTION_MAX = 500;

// ─── Text helpers ─────────────────────────────────────────────────────────────

export const normalise = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const isBlank = (c: Cell) => c === null || c === undefined || (typeof c === "string" && c.trim() === "");

// ─── Header & column detection ───────────────────────────────────────────────

// Common header words across banks and languages (EN, SV, NO, DA, FI, DE, NL, FR, ES, IT, PT).
const KEYWORDS = {
  date: ["date", "transaction date", "booking date", "posting date", "value date", "posted", "datum", "bokforingsdag", "bokforingsdatum", "transaktionsdatum", "transaktionsdag", "valutadag", "dato", "bokforingsdato", "paivamaara", "kirjauspaiva", "buchungstag", "buchungsdatum", "valuta", "datum boeking", "date operation", "date de l operation", "fecha", "fecha operacion", "data", "data operazione", "data movimento"],
  description: ["description", "details", "narrative", "payee", "merchant", "memo", "reference", "transaction details", "particulars", "text", "beskrivning", "rubrik", "meddelande", "transaktion", "specifikation", "mottagare", "beskrivelse", "tekst", "forklaring", "selite", "saaja", "verwendungszweck", "buchungstext", "beguenstigter", "empfanger", "omschrijving", "naam tegenpartij", "mededelingen", "libelle", "libelle operation", "concepto", "descripcion", "descrizione", "causale", "descricao"],
  amount: ["amount", "value", "transaction amount", "net amount", "belopp", "summa", "belop", "belob", "maara", "betrag", "umsatz", "bedrag", "montant", "importe", "importo", "valor", "montante"],
  debit: ["debit", "debits", "withdrawal", "withdrawals", "paid out", "money out", "out", "outflow", "spent", "uttag", "utgaende", "ut", "debet", "soll", "lastschrift", "af", "debit amount", "cargo", "cargos", "addebito", "uscite"],
  credit: ["credit", "credits", "deposit", "deposits", "paid in", "money in", "in", "inflow", "received", "insattning", "inkommande", "inn", "kredit", "haben", "gutschrift", "bij", "credit amount", "abono", "abonos", "accredito", "entrate"],
  balance: ["balance", "running balance", "saldo", "behallning", "kontostand", "solde", "disponible"],
} as const;

type Field = keyof typeof KEYWORDS;

function keywordScore(header: string, field: Field): number {
  const h = normalise(header);
  if (!h) return 0;
  let best = 0;
  for (const kw of KEYWORDS[field]) {
    if (h === kw) best = Math.max(best, 3);
    else if (kw.length > 2 && (h.startsWith(`${kw} `) || h.endsWith(` ${kw}`) || h.includes(` ${kw} `))) best = Math.max(best, 2);
    else if (kw.length > 3 && h.includes(kw)) best = Math.max(best, 1);
  }
  return best;
}

/** Picks the most header-like row among the first rows (banks often put account info above the table). */
export function detectHeaderRow(grid: Grid): number {
  let bestRow = 0;
  let bestScore = -1;
  const limit = Math.min(grid.length, 40);
  for (let i = 0; i < limit; i++) {
    const row = grid[i] ?? [];
    const texts = row.filter((c) => typeof c === "string" && c.trim() !== "" && !looksLikeNumber(c));
    if (texts.length < 2) continue;
    let score = texts.length;
    for (const c of texts) {
      for (const f of ["date", "description", "amount", "debit", "credit", "balance"] as Field[]) {
        score += keywordScore(String(c), f) * 2;
      }
    }
    // A header is followed by data rows that contain dates/numbers.
    const next = grid[i + 1] ?? [];
    if (next.some((c) => c instanceof Date || typeof c === "number" || looksLikeNumber(c) || looksLikeDate(c))) score += 4;
    if (score > bestScore) {
      bestScore = score;
      bestRow = i;
    }
  }
  return bestRow;
}

export function headerLabels(grid: Grid, headerRow: number): string[] {
  const header = grid[headerRow] ?? [];
  const width = Math.max(header.length, ...grid.slice(headerRow + 1, headerRow + 30).map((r) => r.length), 0);
  return Array.from({ length: width }, (_, i) => {
    const v = header[i];
    const text = v instanceof Date ? "" : String(v ?? "").trim();
    return text || `Column ${columnLetter(i)}`;
  });
}

export const columnLetter = (i: number) => {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

/** Guesses the full mapping from headers and the data below them (optionally for a header row the user chose). */
export function guessMapping(grid: Grid, forcedHeaderRow?: number): ColumnMapping {
  const headerRow = forcedHeaderRow ?? detectHeaderRow(grid);
  const labels = headerLabels(grid, headerRow);
  const data = dataRows(grid, headerRow).slice(0, 200);

  const pick = (field: Field, exclude: Set<number>) => {
    let best: number | null = null;
    let bestScore = 0;
    labels.forEach((l, i) => {
      if (exclude.has(i)) return;
      const s = keywordScore(l, field);
      if (s > bestScore) {
        bestScore = s;
        best = i;
      }
    });
    return best as number | null;
  };

  const used = new Set<number>();
  const take = (n: number | null) => {
    if (n !== null) used.add(n);
    return n;
  };

  const balanceCol = pick("balance", used);
  if (balanceCol !== null) used.add(balanceCol);

  // Date: header keyword, else the column where most values look like dates.
  let dateCol = take(pick("date", used));
  if (dateCol === null) {
    dateCol = take(bestColumnBy(labels.length, used, (i) => ratio(data, i, (c) => c instanceof Date || looksLikeDate(c))));
  }

  const debitCol = pick("debit", used);
  const creditCol = pick("credit", debitCol === null ? used : new Set([...used, debitCol]));
  let amountCol = pick("amount", used);

  let amountMode: AmountMode = "single";
  if (debitCol !== null && creditCol !== null && (amountCol === null || keywordScore(labels[amountCol] ?? "", "amount") < 3)) {
    amountMode = "split";
    amountCol = null;
    used.add(debitCol);
    used.add(creditCol);
  } else {
    if (amountCol === null) {
      amountCol = bestColumnBy(labels.length, used, (i) => ratio(data, i, (c) => typeof c === "number" || looksLikeNumber(c)));
    }
    take(amountCol);
  }

  // Description: header keyword(s), else the column with the longest text.
  const descriptionCols: number[] = [];
  const firstDesc = pick("description", used);
  if (firstDesc !== null) {
    descriptionCols.push(firstDesc);
    used.add(firstDesc);
  } else {
    const longest = bestColumnBy(labels.length, used, (i) => avgTextLength(data, i));
    if (longest !== null) descriptionCols.push(longest);
  }

  const dateSamples = dateCol === null ? [] : data.map((r) => r[dateCol!]);
  const amountSamples =
    amountMode === "single"
      ? data.map((r) => (amountCol === null ? null : r[amountCol]))
      : data.flatMap((r) => [r[debitCol!], r[creditCol!]]);

  const mapping: ColumnMapping = {
    headerRow,
    dateCol,
    descriptionCols,
    amountMode,
    amountCol,
    debitCol: amountMode === "split" ? debitCol : null,
    creditCol: amountMode === "split" ? creditCol : null,
    dateFormat: detectDateFormat(dateSamples).format,
    decimalSeparator: detectDecimalSeparator(amountSamples),
    invertSign: false,
  };
  return mapping;
}

function bestColumnBy(width: number, exclude: Set<number>, score: (i: number) => number): number | null {
  let best: number | null = null;
  let bestScore = 0;
  for (let i = 0; i < width; i++) {
    if (exclude.has(i)) continue;
    const s = score(i);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  return bestScore > 0.3 ? best : null;
}

function ratio(rows: Grid, col: number, test: (c: Cell) => boolean): number {
  const vals = rows.map((r) => r[col]).filter((c) => !isBlank(c));
  if (!vals.length) return 0;
  return vals.filter(test).length / vals.length;
}

function avgTextLength(rows: Grid, col: number): number {
  const vals = rows.map((r) => r[col]).filter((c) => typeof c === "string" && c.trim() && !looksLikeNumber(c) && !looksLikeDate(c));
  if (!vals.length) return 0;
  return vals.reduce((s: number, c) => s + String(c).length, 0) / vals.length;
}

export function dataRows(grid: Grid, headerRow: number): Grid {
  return grid.slice(headerRow + 1);
}

// ─── Amounts ──────────────────────────────────────────────────────────────────

export function looksLikeNumber(c: Cell): boolean {
  if (typeof c === "number") return Number.isFinite(c);
  if (typeof c !== "string") return false;
  const t = c.trim();
  // Amount cells are short; the length cap also keeps the pattern below cheap on odd input.
  if (t.length === 0 || t.length > 40) return false;
  return /^[(+\-−]?\s*[^\d\s(]{0,4}\s*[\d\s'.,  ]*\d[\d\s'.,  ]*\s*[^\d\s)]{0,4}\s*\)?\s*(-|cr|dr|db)?$/i.test(t) && /\d/.test(t);
}

/** Decides whether "," or "." is the decimal separator from sample values ("1.234,56" vs "1,234.56"). */
export function detectDecimalSeparator(samples: Cell[]): DecimalSeparator {
  let comma = 0;
  let dot = 0;
  for (const s of samples) {
    if (typeof s !== "string") continue;
    const t = s.replace(/[^\d.,]/g, "");
    const lastComma = t.lastIndexOf(",");
    const lastDot = t.lastIndexOf(".");
    if (lastComma > -1 && lastDot > -1) {
      if (lastComma > lastDot) comma++;
      else dot++;
    } else if (lastComma > -1) {
      // "12,50" → decimal comma; "1,234" (exactly 3 digits after) → probably thousands
      if (t.length - lastComma - 1 === 3) dot += 0.5;
      else comma++;
    } else if (lastDot > -1) {
      if (t.length - lastDot - 1 === 3 && /^\d{1,3}(\.\d{3})+$/.test(t)) comma += 0.5;
      else dot++;
    }
  }
  return comma > dot ? "," : ".";
}

/**
 * Parses a bank amount cell to a number in major units.
 * Handles currency symbols/codes, thousands separators, (brackets), trailing minus, CR/DR markers.
 */
export function parseAmountCell(c: Cell, decimal: DecimalSeparator): number | null {
  if (typeof c === "number") return Number.isFinite(c) ? c : null;
  if (typeof c !== "string") return null;
  let t = c.trim();
  if (!t) return null;
  let negative = false;
  if (/^\(.*\)$/.test(t)) {
    negative = true;
    t = t.slice(1, -1);
  }
  if (/(^|\s)(dr|db|debit)\.?$/i.test(t)) {
    negative = true;
    t = t.replace(/(dr|db|debit)\.?$/i, "");
  } else if (/(^|\s)(cr|credit)\.?$/i.test(t)) {
    t = t.replace(/(cr|credit)\.?$/i, "");
  }
  t = t.trim();
  if (/-$/.test(t)) {
    negative = !negative;
    t = t.slice(0, -1);
  }
  if (/^[−-]/.test(t.replace(/^[^\d−-]+/, ""))) {
    negative = !negative;
  }
  // Keep digits and separators only.
  t = t.replace(/[^\d.,]/g, "");
  if (!t || !/\d/.test(t)) return null;
  if (decimal === ",") t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  if ((t.match(/\./g) ?? []).length > 1) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

// ─── Dates ───────────────────────────────────────────────────────────────────

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, januari: 1, januar: 1, janvier: 1, enero: 1, gennaio: 1, janeiro: 1, tammikuu: 1,
  feb: 2, february: 2, februari: 2, februar: 2, fevrier: 2, febrero: 2, febbraio: 2, fevereiro: 2, helmikuu: 2,
  mar: 3, march: 3, mars: 3, marz: 3, marzo: 3, marco: 3, maart: 3, maaliskuu: 3,
  apr: 4, april: 4, avril: 4, abril: 4, aprile: 4, huhtikuu: 4,
  may: 5, maj: 5, mai: 5, mayo: 5, maggio: 5, maio: 5, mei: 5, toukokuu: 5,
  jun: 6, june: 6, juni: 6, juin: 6, junio: 6, giugno: 6, junho: 6, kesakuu: 6,
  jul: 7, july: 7, juli: 7, juillet: 7, julio: 7, luglio: 7, julho: 7, heinakuu: 7,
  aug: 8, august: 8, augusti: 8, aout: 8, agosto: 8, augustus: 8, elokuu: 8,
  sep: 9, sept: 9, september: 9, septembre: 9, septiembre: 9, settembre: 9, setembro: 9, syyskuu: 9,
  oct: 10, october: 10, okt: 10, oktober: 10, octobre: 10, octubre: 10, ottobre: 10, outubro: 10, lokakuu: 10,
  nov: 11, november: 11, novembre: 11, noviembre: 11, novembro: 11, marraskuu: 11,
  dec: 12, december: 12, dez: 12, dezember: 12, decembre: 12, diciembre: 12, dicembre: 12, dezembro: 12, joulukuu: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

function validYmd(y: number, m: number, d: number): string | null {
  if (y < 100) y += y < 70 ? 2000 : 1900;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return ymd(y, m, d);
}

export function looksLikeDate(c: Cell): boolean {
  if (c instanceof Date) return true;
  if (typeof c !== "string") return false;
  const t = c.trim();
  if (t.length > 40) return false;
  return /^\d{1,4}[./\-\s]\d{1,2}[./\-\s]\d{1,4}/.test(t) || /^\d{1,2}[\s.-]+[a-z]{3,}/i.test(normaliseMonthText(t)) || /^[a-z]{3,}[\s.-]+\d{1,2}/i.test(normaliseMonthText(t)) || /^\d{8}$/.test(t);
}

const normaliseMonthText = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Parses a date cell into YYYY-MM-DD. Excel dates arrive as Date objects or serial numbers. */
export function parseDateCell(c: Cell, format: DateFormat): string | null {
  if (c instanceof Date) {
    if (Number.isNaN(c.getTime())) return null;
    // SheetJS creates dates in local time at midnight; read local parts.
    return validYmd(c.getFullYear(), c.getMonth() + 1, c.getDate());
  }
  if (typeof c === "number") {
    // Excel serial date (days since 1899-12-30), sensible range ~1982–2118.
    if (c > 30000 && c < 80000) {
      const ms = Math.round((c - 25569) * 86400 * 1000);
      const d = new Date(ms);
      return validYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    if (c >= 19000101 && c <= 21001231) {
      const s = String(c);
      return validYmd(+s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8));
    }
    return null;
  }
  if (typeof c !== "string") return null;
  const t = normaliseMonthText(c.trim()).replace(/\s+/g, " ");
  if (!t) return null;

  // ISO-like first: 2026-10-13, 2026/10/13, 2026.10.13 (optionally with time)
  let m = t.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  if (m) return validYmd(+m[1]!, +m[2]!, +m[3]!);
  // Compact 20261013
  m = t.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return validYmd(+m[1]!, +m[2]!, +m[3]!);
  // Numeric with day/month ambiguity: 13/10/2026, 10-13-26, 13.10.2026
  m = t.match(/^(\d{1,2})[./\- ](\d{1,2})[./\- ](\d{2,4})/);
  if (m) {
    const a = +m[1]!;
    const b = +m[2]!;
    const y = +m[3]!;
    if (format === "MDY") return validYmd(y, a, b);
    if (format === "YMD") return null;
    return validYmd(y, b, a);
  }
  // Month names: "13 Oct 2026", "13-okt-2026", "Oct 13, 2026", "13. Oktober 2026"
  m = t.match(/^(\d{1,2})\.?[\s-]+([a-z]+)\.?[\s,-]+(\d{2,4})/i);
  if (m && MONTHS[m[2]!.toLowerCase()]) return validYmd(+m[3]!, MONTHS[m[2]!.toLowerCase()]!, +m[1]!);
  m = t.match(/^([a-z]+)\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?,?[\s-]+(\d{2,4})/i);
  if (m && MONTHS[m[1]!.toLowerCase()]) return validYmd(+m[3]!, MONTHS[m[1]!.toLowerCase()]!, +m[2]!);
  return null;
}

/**
 * Works out the date order from sample values. Unambiguous samples (a day > 12) decide it;
 * if every sample could be either, `ambiguous` is true and DMY is assumed.
 */
export function detectDateFormat(samples: Cell[]): { format: DateFormat; ambiguous: boolean } {
  let dmy = 0;
  let mdy = 0;
  let numericAmbiguous = 0;
  for (const s of samples) {
    if (typeof s !== "string") continue;
    const m = s.trim().match(/^(\d{1,2})[./\- ](\d{1,2})[./\- ](\d{2,4})/);
    if (!m) continue;
    const a = +m[1]!;
    const b = +m[2]!;
    if (a > 12 && b <= 12) dmy++;
    else if (b > 12 && a <= 12) mdy++;
    else numericAmbiguous++;
  }
  if (dmy === 0 && mdy === 0) return { format: "DMY", ambiguous: numericAmbiguous > 0 };
  return { format: mdy > dmy ? "MDY" : "DMY", ambiguous: false };
}

// ─── Building rows ───────────────────────────────────────────────────────────

const SUMMARY_ROW = /\b(opening|closing|brought forward|carried forward|ingaende|utgaende|anfangssaldo|endsaldo|solde|saldo inicial|saldo final|total|summa|totaal|sum)\b/;

export function buildRows(grid: Grid, mapping: ColumnMapping, makeId: () => string): ImportRow[] {
  const rows: ImportRow[] = [];
  const data = dataRows(grid, mapping.headerRow);
  data.forEach((r, i) => {
    if (!r || r.every(isBlank)) return;
    const rawDate = mapping.dateCol === null ? null : r[mapping.dateCol];
    const description = mapping.descriptionCols
      .map((c) => r[c])
      .filter((c) => !isBlank(c))
      .map((c) => (c instanceof Date ? "" : String(c).trim()))
      .filter(Boolean)
      .join(" · ")
      .replace(/\s+/g, " ")
      .trim();

    let amount: number | null = null;
    if (mapping.amountMode === "single") {
      amount = mapping.amountCol === null ? null : parseAmountCell(r[mapping.amountCol], mapping.decimalSeparator);
      if (amount !== null && mapping.invertSign) amount = -amount;
    } else {
      const out = mapping.debitCol === null ? null : parseAmountCell(r[mapping.debitCol], mapping.decimalSeparator);
      const inn = mapping.creditCol === null ? null : parseAmountCell(r[mapping.creditCol], mapping.decimalSeparator);
      // Money out is spending (negative) whatever sign the bank uses for it.
      if ((out ?? 0) !== 0 || (inn ?? 0) !== 0) amount = Math.abs(inn ?? 0) - Math.abs(out ?? 0);
      else if (out !== null || inn !== null) amount = 0;
    }

    const date = rawDate === null || rawDate === undefined ? null : parseDateCell(rawDate, mapping.dateFormat);
    // Skip footer/summary lines ("Closing balance", "Total") that have no date.
    if (!date && SUMMARY_ROW.test(normalise(description))) return;
    // Skip rows that carry no transaction data at all (e.g. section titles).
    if (!date && amount === null && !description) return;
    if (!date && amount === null && isBlank(rawDate)) return;

    rows.push({
      id: makeId(),
      sourceRow: mapping.headerRow + 2 + i,
      include: true,
      date: date ?? "",
      rawDate: rawDate instanceof Date || rawDate === null || rawDate === undefined ? undefined : String(rawDate).trim(),
      description,
      amount: amount === null ? (mapping.amountMode === "single" && mapping.amountCol !== null ? String(r[mapping.amountCol] ?? "").trim() : "") : formatAmountText(amount),
      categoryId: null,
      duplicate: null,
      errors: {},
    });
  });
  return rows;
}

/** Plain text like "-1234.5" (no grouping) for the editable amount field. */
export const formatAmountText = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 1e6) / 1e6));

// ─── Validation & duplicates ────────────────────────────────────────────────

export function validateRow(
  row: Pick<ImportRow, "date" | "amount" | "description"> & { rawDate?: string | undefined },
  currency: string
): RowErrors {
  const errors: RowErrors = {};
  const d = checkDate(row.date, { label: "a date" });
  if (!d.ok) {
    errors.date = row.date ? d.error : row.rawDate ? `Couldn't read "${row.rawDate.slice(0, 30)}". Pick the date.` : "Pick a date.";
  }
  const raw = row.amount.trim();
  const unsigned = raw.replace(/^[+−-]/, "");
  const a = checkAmount(unsigned, currency);
  if (!a.ok) errors.amount = a.error;
  if (row.description.length > DESCRIPTION_MAX) errors.description = `Keep it under ${DESCRIPTION_MAX} characters.`;
  return errors;
}

/** Signed minor units for a valid row. */
export function rowMinor(row: Pick<ImportRow, "amount">, currency: string): bigint | null {
  const raw = row.amount.trim();
  const negative = /^[−-]/.test(raw);
  const a = checkAmount(raw.replace(/^[+−-]/, ""), currency);
  if (!a.ok) return null;
  return negative ? -a.value.minor : a.value.minor;
}

export const duplicateKey = (date: string, minor: bigint | string | number, description: string) =>
  `${date}|${String(minor)}|${normalise(description).slice(0, 60)}`;

/**
 * Marks rows that already exist in the account (same date, amount and description) or repeat
 * earlier in the file. Existing duplicates start excluded; repeats within the file stay included
 * (two identical coffees on one day are real) but are flagged for a look.
 */
/** Re-checks one edited row against what's already in the account (repeats within the file are left as they were). */
export function recheckExistingDuplicate(row: ImportRow, existingKeys: Set<string>, currency: string): ImportRow["duplicate"] {
  const minor = rowMinor(row, currency);
  if (minor === null || !row.date) return row.duplicate === "file" ? "file" : null;
  if (existingKeys.has(duplicateKey(row.date, minor, row.description))) return "existing";
  return row.duplicate === "file" ? "file" : null;
}

export function markDuplicates(rows: ImportRow[], existingKeys: Set<string>, currency: string): ImportRow[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const minor = rowMinor(r, currency);
    if (minor === null || !r.date) return { ...r, duplicate: null };
    const key = duplicateKey(r.date, minor, r.description);
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (existingKeys.has(key)) return { ...r, duplicate: "existing", include: false };
    if (count > 0) return { ...r, duplicate: "file" };
    return { ...r, duplicate: null };
  });
}

// ─── Category suggestions ───────────────────────────────────────────────────

/** First few words of a description, numbers removed — "ICA SUPERMARKET 1234 STOCKHOLM" → "ica supermarket stockholm". */
export const merchantKey = (description: string) =>
  normalise(description)
    .replace(/\b\d+\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 3)
    .join(" ");

/**
 * Suggests a category from the user's history: the most recent category used for the same merchant
 * and direction (money in vs out).
 */
export function buildCategoryMemory(history: { note?: string | null; categoryId?: string | null; amountMinor: string | number | bigint }[]) {
  const memory = new Map<string, string>();
  for (const t of history) {
    if (!t.categoryId || !t.note) continue;
    const key = `${Number(t.amountMinor) < 0 ? "out" : "in"}|${merchantKey(t.note)}`;
    if (!memory.has(key)) memory.set(key, t.categoryId); // history is newest first
  }
  return memory;
}

/**
 * The user's own history wins; when it has nothing for this merchant and `categories` is given, falls
 * back to keyword matching against the default category names (suggestCategoryByKeywords).
 */
export function suggestCategory(
  memory: Map<string, string>,
  description: string,
  amount: number,
  categories?: readonly CategoryOption[]
): string | null {
  if (!description) return null;
  const remembered = memory.get(`${amount < 0 ? "out" : "in"}|${merchantKey(description)}`);
  if (remembered) return remembered;
  return categories ? suggestCategoryByKeywords(description, amount, categories) : null;
}

// ─── Keyword categorisation ─────────────────────────────────────────────────
//
// When the user's own history has nothing for a merchant, guess from well-known merchant names and
// words (Sweden, India, UK and global). Rules map to the default category names (see
// STATIC_DEFAULT_CATEGORIES in @ledger/core) and only fire when the user still has an active category
// with that name and kind — renamed or hidden categories are simply skipped.
//
// Keywords are matched against the normalised description as whole words/phrases; a trailing "*"
// matches any word starting with it ("mcdonald*" → "mcdonalds"). Order matters: the first match wins,
// so specific rules (food delivery, grocery delivery) come before broad ones (taxi, supermarket).

type KeywordRule = readonly [kind: "expense" | "income", category: string, keywords: readonly string[]];

export const CATEGORY_KEYWORD_RULES: readonly KeywordRule[] = [
  // ── Expenses ──
  ["expense", "Grocery Delivery", ["mathem", "ocado", "bigbasket", "blinkit", "zepto", "instamart", "swiggy instamart", "getir", "amazon fresh", "oda"]],
  ["expense", "Food Delivery", ["foodora", "wolt", "uber eats", "ubereats", "deliveroo", "just eat", "justeat", "swiggy", "zomato", "doordash", "grubhub", "bolt food"]],
  ["expense", "Alcohol & Tobacco", ["systembolaget", "off licence", "liquor*", "wine shop", "tobacco*", "tobak*"]],
  ["expense", "Bakery & Deli", ["bakery", "bageri*", "konditori*", "butcher*", "deli", "fishmonger*"]],
  ["expense", "Supermarket", ["ica", "ica maxi", "ica kvantum", "ica supermarket", "coop", "willys", "hemkop", "lidl", "aldi", "tesco*", "sainsbury*", "asda", "morrisons", "waitrose", "netto", "city gross", "dmart", "d mart", "big bazaar", "reliance fresh", "reliance smart", "more retail", "spar", "walmart", "kroger", "carrefour", "co op", "supermarket*", "grocery", "groceries", "livs"]],
  ["expense", "Fresh Produce & Markets", ["farmers market", "greengrocer*", "frukt", "market hall", "saluhall*"]],
  ["expense", "Coffee & Snacks", ["starbucks", "espresso house", "costa coffee", "costa", "pret", "pret a manger", "caffe nero", "cafe coffee day", "chaayos", "third wave coffee", "waynes coffee", "coffee", "kaffe*", "cafe", "fika"]],
  ["expense", "Fast Food", ["mcdonald*", "burger king", "max burgers", "max hamburgare*", "kfc", "subway", "domino*", "pizza hut", "greggs", "five guys", "taco bell", "wendys"]],
  ["expense", "Bars & Nightlife", ["pub", "bar", "brewdog", "wetherspoon*", "nightclub", "nattklubb"]],
  ["expense", "Restaurants & Takeaway", ["restaurant*", "restaurang*", "ristorante", "trattoria", "pizzeria", "sushi", "takeaway", "bistro", "grill", "dhaba", "biryani", "brasserie"]],
  ["expense", "Fuel & EV Charging", ["circle k", "preem", "okq8", "st1", "ingo", "shell", "bp", "esso", "texaco", "indian oil", "iocl", "hpcl", "hp petrol", "bharat petroleum", "bpcl", "petrol", "fuel", "diesel", "supercharger", "ionity", "chargepoint", "ev charging", "laddning"]],
  ["expense", "Parking & Tolls", ["parking", "parkering", "easypark", "ringgo", "apcoa", "q park", "fastag", "toll", "congestion charge", "dart charge", "trangselskatt", "aimo park"]],
  ["expense", "Public Transport", ["sl", "sl reskassa", "storstockholms lokaltrafik", "vasttrafik", "skanetrafiken", "ostgotatrafiken", "ul", "tfl", "transport for london", "oyster", "dmrc", "delhi metro", "namma metro", "bmtc", "best bus", "tunnelbana"]],
  ["expense", "Train & Coach", ["sj", "trainline", "national rail", "lner", "avanti", "gwr", "irctc", "flixbus", "megabus", "national express", "vy", "mtrx", "snalltaget", "redbus"]],
  ["expense", "Bike & E-Scooter", ["voi", "lime", "tier", "santander cycles", "citybikes", "yulu"]],
  ["expense", "Taxi & Rideshare", ["uber", "bolt", "lyft", "taxi", "ola", "olacabs", "rapido", "addison lee", "cabonline", "freenow", "free now", "blue line"]],
  ["expense", "Car Service & Repairs", ["mekonomen", "kwik fit", "halfords", "car service", "bilverkstad", "dackbyte", "tyre*"]],
  ["expense", "Vehicle Tax & Inspection", ["bilprovning*", "besiktning*", "dvla", "vehicle tax", "fordonsskatt", "mot test"]],
  ["expense", "Car Wash & Accessories", ["car wash", "biltvatt"]],
  ["expense", "Rent & Mortgage", ["rent", "hyra", "hyresavi", "mortgage", "bolan", "landlord", "house rent"]],
  ["expense", "Council & Property Tax", ["council tax", "property tax", "fastighetsavgift", "fastighetsskatt"]],
  ["expense", "Internet & Broadband", ["broadband", "bredband*", "fiber", "fibre", "bahnhof", "comhem", "com hem", "virgin media", "jio fiber", "airtel xstream", "act fibernet", "hathway"]],
  ["expense", "Mobile & Phone", ["telia", "tele2", "telenor", "hallon", "comviq", "fello", "vodafone", "giffgaff", "o2", "three", "lebara", "lycamobile", "airtel", "jio", "recharge", "prepaid", "mobile bill", "mobilabonnemang"]],
  ["expense", "Electricity & Heating", ["electricity", "vattenfall", "fortum", "eon", "e on", "ellevio", "tibber", "octopus energy", "british gas", "edf", "ovo", "bescom", "tata power", "adani electricity", "bses", "msedcl", "fjarrvarme", "district heating", "elrakning", "elavtal"]],
  ["expense", "Gas & LPG", ["lpg", "indane", "hp gas", "bharat gas", "gas bill", "calor"]],
  ["expense", "Water & Waste", ["water", "thames water", "severn trent", "anglian water", "united utilities", "sophamtning", "vatten och avlopp", "waste"]],
  ["expense", "TV & Licence Fee", ["tv licence", "tv licensing", "tata play", "dish tv", "sky tv", "boxer"]],
  ["expense", "TV & Video Streaming", ["netflix", "disney*", "hbo", "max com", "viaplay", "prime video", "hotstar", "jiocinema", "jiohotstar", "sonyliv", "zee5", "tv4 play", "apple tv", "now tv", "youtube premium", "skyshowtime"]],
  ["expense", "Music & Audio", ["spotify", "apple music", "audible", "storytel", "bookbeat", "nextory", "deezer", "tidal", "gaana", "jiosaavn"]],
  ["expense", "Cloud Storage", ["icloud", "google one", "dropbox", "onedrive"]],
  ["expense", "Gaming Subscriptions", ["playstation plus", "xbox game pass", "game pass", "nintendo switch online"]],
  ["expense", "Video Games", ["steam*", "playstation store", "playstation network", "nintendo eshop", "epic games", "xbox"]],
  ["expense", "Software & Apps", ["apple com bill", "app store", "google play", "microsoft 365", "microsoft*", "adobe", "openai", "chatgpt", "canva", "notion"]],
  ["expense", "News & Magazines", ["dagens nyheter", "svenska dagbladet", "aftonbladet plus", "expressen premium", "the guardian", "the times", "financial times", "the hindu", "times of india", "economist", "newspaper"]],
  ["expense", "Gym & Fitness", ["gym", "sats", "nordic wellness", "friskis*", "puregym", "the gym group", "david lloyd", "cult fit", "cultfit", "anytime fitness", "fitness*", "actic"]],
  ["expense", "Pharmacy & Prescriptions", ["apotek*", "kronans apotek", "boots", "lloyds pharmacy", "pharmacy", "chemist", "apollo pharmacy", "netmeds", "pharmeasy", "tata 1mg", "medplus"]],
  ["expense", "Dentist", ["dentist", "tandlakar*", "folktandvarden", "tandvard*", "dental"]],
  ["expense", "Optician & Eyewear", ["synsam", "specsavers", "optician*", "lenskart", "glasogon*", "vision express"]],
  ["expense", "Doctor & Specialist", ["vardcentral*", "doctor", "clinic", "kry", "min doktor", "practo", "patientavgift", "lakarbesok"]],
  ["expense", "Hospital & Tests", ["hospital", "sjukhus", "diagnostic*", "pathology", "lab test"]],
  ["expense", "Hair & Barber", ["barber*", "frisor*", "salon", "hairdresser*"]],
  ["expense", "Beauty & Cosmetics", ["kicks", "lyko", "sephora", "nykaa", "superdrug", "the body shop", "rituals"]],
  ["expense", "Laundry & Dry Cleaning", ["laundry", "dry clean*", "tvatteri*", "kemtvatt"]],
  ["expense", "Cleaning & Household Help", ["hemfrid", "stadning", "cleaning service", "urban company", "cleaner"]],
  ["expense", "Moving & Storage", ["removals", "flyttfirma", "shurgard", "big yellow", "packers and movers", "self storage"]],
  ["expense", "Clothing & Shoes", ["h m", "hm", "zara", "uniqlo", "primark", "kappahl", "lindex", "dressmann", "cos", "myntra", "ajio", "zalando", "boozt", "nike", "adidas", "shoes", "skor", "next"]],
  ["expense", "Online Shopping", ["amazon*", "amzn*", "ebay", "flipkart", "meesho", "temu", "aliexpress", "shein", "cdon", "wish"]],
  ["expense", "Books & Stationery", ["adlibris", "bokus", "akademibokhandeln", "waterstones", "crossword", "bookshop", "bokhandel*", "stationery"]],
  ["expense", "Furniture & Decor", ["ikea", "jysk", "mio", "dunelm", "pepperfry", "urban ladder", "home centre", "hemtex"]],
  ["expense", "DIY & Hardware", ["bauhaus", "jula", "byggmax", "hornbach", "b q", "screwfix", "toolstation", "wickes", "homebase", "k rauta", "hardware"]],
  ["expense", "Garden & Plants", ["plantagen", "blomsterlandet", "garden centre", "plantskola"]],
  ["expense", "Department & Variety Stores", ["clas ohlson", "rusta", "biltema", "normal", "dollarstore", "poundland", "b m", "argos", "john lewis", "marks spencer", "target", "costco", "ahlens"]],
  ["expense", "Computers & Accessories", ["elgiganten", "mediamarkt", "media markt", "netonnet", "webhallen", "inet", "komplett", "currys", "croma", "reliance digital", "vijay sales", "apple store"]],
  ["expense", "Childcare & Nursery", ["forskola*", "forskoleavgift", "nursery", "daycare", "creche", "childcare"]],
  ["expense", "Student Loan", ["csn", "student loans company", "slc"]],
  ["expense", "Tuition & School Fees", ["school fee*", "tuition", "university", "college fee*"]],
  ["expense", "Vet", ["vet", "veterinar*", "djursjukhus*", "evidensia", "anicura", "vets4pets"]],
  ["expense", "Pet Supplies", ["pets at home", "zooplus", "arken zoo", "musti", "heads up for tails", "supertails"]],
  ["expense", "Cinema & Theatre", ["cinema", "filmstaden", "sf bio", "odeon", "vue", "cineworld", "pvr", "inox", "theatre", "teater*"]],
  ["expense", "Concerts & Events", ["ticketmaster", "tickster", "bookmyshow", "eventim", "live nation", "axs"]],
  ["expense", "Days Out & Attractions", ["museum", "zoo", "skansen", "grona lund", "liseberg", "theme park"]],
  ["expense", "Flights", ["sas", "norwegian", "ryanair", "easyjet", "british airways", "indigo", "air india", "vistara", "akasa", "spicejet", "lufthansa", "klm", "emirates", "airline*", "flight*", "flyg*"]],
  ["expense", "Accommodation", ["hotel*", "booking com", "airbnb", "expedia", "hotels com", "oyo", "scandic", "premier inn", "travelodge", "hostel*", "hilton", "marriott"]],
  ["expense", "Car Hire & Transfers", ["hertz", "avis", "europcar", "sixt", "car hire", "car rental", "biluthyrning"]],
  ["expense", "Cash & ATM", ["atm", "cash withdrawal", "uttag", "bankomat", "kontantuttag"]],
  ["expense", "Bank Fees", ["bank fee*", "account fee*", "monthly fee", "kontoavgift", "arsavgift", "kortavgift", "card fee"]],
  ["expense", "Interest Charges", ["interest charge*", "overdraft interest", "ranta", "debit interest"]],
  ["expense", "Taxes", ["skatteverket", "restskatt", "hmrc", "income tax", "tax payment", "advance tax"]],
  ["expense", "FX & Transfer Fees", ["wise", "western union", "remitly", "moneygram", "currency exchange", "forex", "fx fee", "valutavaxling"]],
  ["expense", "EMI & Buy Now Pay Later", ["klarna", "afterpay", "clearpay", "paypal pay in 3", "emi", "simpl", "lazypay", "zestmoney", "resurs", "qliro"]],
  ["expense", "Credit Card Payment", ["credit card payment", "card repayment", "kreditkort*", "amex payment", "creditcard"]],
  ["expense", "Personal Loan", ["loan repayment", "privatlan", "lan", "amortering"]],
  ["expense", "Pension Contributions", ["pension*", "ppm", "nps"]],
  ["expense", "Crypto", ["coinbase", "binance", "kraken", "crypto*", "bitcoin", "wazirx", "coindcx", "safello"]],
  ["expense", "Investments", ["avanza", "nordnet", "vanguard", "hargreaves lansdown", "trading 212", "freetrade", "zerodha", "groww", "upstox", "sip", "mutual fund*", "etf", "fondspar*"]],
  ["expense", "Savings Transfer", ["savings", "sparkonto", "transfer to savings", "isa", "buffert"]],
  ["expense", "Income Protection", ["a kassa", "akassa", "inkomstforsakring", "unemployment insurance"]],
  ["expense", "Union & Professional Fees", ["fackavgift", "union dues", "unionen", "medlemsavgift fack*"]],
  ["expense", "Life Insurance", ["life insurance", "lic", "livforsakring"]],
  ["expense", "Vehicle Insurance", ["car insurance", "motor insurance", "bilforsakring", "trafikforsakring"]],
  ["expense", "Health Insurance", ["health insurance", "sjukvardsforsakring", "bupa", "star health"]],
  ["expense", "Home & Contents Insurance", ["home insurance", "contents insurance", "hemforsakring", "villaforsakring"]],
  ["expense", "Charity & Donations", ["charity", "donation", "unicef", "red cross", "rada korset", "radda barnen", "lakare utan granser", "oxfam", "gofundme", "insamling*", "giveindia"]],
  ["expense", "Religious Giving", ["church", "kyrkoavgift", "temple", "mosque", "gurudwara", "zakat", "tithe"]],
  ["expense", "Pocket Money", ["pocket money", "veckopeng", "manadspeng"]],
  ["expense", "Hobbies & Crafts", ["panduro", "hobbycraft", "hobby*"]],
  // ── Income ──
  ["income", "Bonus & Commission", ["bonus", "commission", "provision"]],
  ["income", "Overtime", ["overtime", "overtid*"]],
  ["income", "Child Benefit", ["barnbidrag", "child benefit"]],
  ["income", "Parental Leave Pay", ["foraldrapenning", "parental pay", "maternity", "paternity"]],
  ["income", "Sickness Benefit", ["sjukpenning", "sickness benefit", "sjukersattning"]],
  ["income", "Unemployment Benefit", ["a kassa", "akassa", "jobseeker*", "unemployment", "arbetsloshetsersattning"]],
  ["income", "Housing Benefit", ["bostadsbidrag", "housing benefit"]],
  ["income", "Grants & Scholarships", ["csn", "scholarship", "bursary", "studiebidrag"]],
  ["income", "State Pension", ["pensionsmyndigheten", "state pension", "dwp pension"]],
  ["income", "Workplace Pension", ["pension*", "tjanstepension", "epfo", "provident fund"]],
  ["income", "Tax Refund", ["skatteaterbaring", "tax refund", "hmrc refund", "income tax refund", "skatteverket"]],
  ["income", "Dividends", ["dividend*", "utdelning"]],
  ["income", "Interest", ["interest", "ranta", "int pd", "int cr", "sb int"]],
  ["income", "Cashback & Rewards", ["cashback", "reward*", "bonuspoang"]],
  ["income", "Expense Reimbursements", ["reimburse*", "utlagg", "expense claim", "expenses"]],
  ["income", "Purchase Refunds", ["refund*", "aterbetalning", "return*", "retur"]],
  ["income", "Rental Income", ["rent received", "rental income", "hyresintakt*", "tenant"]],
  ["income", "Freelance Projects", ["invoice*", "faktura", "upwork", "fiverr", "toptal"]],
  ["income", "Sold Items", ["blocket", "vinted", "tradera", "olx", "facebook marketplace", "sold"]],
  ["income", "Salary & Wages", ["salary", "salary credit", "sal cr", "lon", "loneutbetalning", "payroll", "wages", "wage"]],
];

const COMPILED_RULES = CATEGORY_KEYWORD_RULES.map(([kind, name, keywords]) => {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const alternatives = keywords.map((k) => (k.endsWith("*") ? `${escape(k.slice(0, -1))}[a-z0-9]*` : escape(k)));
  return { kind, name: name.toLowerCase(), re: new RegExp(`(?:^| )(?:${alternatives.join("|")})(?= |$)`) };
});

export type CategoryOption = { id: string; name: string; kind: string; isArchived?: boolean | null };

/**
 * Guesses a category from merchant names and words in the description. Money out only matches expense
 * categories and money in only income ones. Returns null when nothing matches or the user doesn't have
 * a matching (active) category.
 */
export function suggestCategoryByKeywords(description: string, amount: number, categories: readonly CategoryOption[]): string | null {
  if (!description || !amount) return null;
  const text = normalise(description);
  if (!text) return null;
  const kind = amount < 0 ? "expense" : "income";
  const byName = new Map<string, string>();
  for (const c of categories) {
    const k = `${c.kind}:${c.name.trim().toLowerCase()}`;
    if (!c.isArchived && !byName.has(k)) byName.set(k, c.id);
  }
  for (const rule of COMPILED_RULES) {
    if (rule.kind !== kind) continue;
    const id = byName.get(`${kind}:${rule.name}`);
    if (id && rule.re.test(text)) return id;
  }
  return null;
}
