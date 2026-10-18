// Reads a bank statement file in the browser (nothing is uploaded until the user saves).
// SheetJS is loaded on demand so it doesn't weigh down the rest of the app.

import type { Grid } from "./statement";

export const ACCEPTED_EXTENSIONS = [".xlsx", ".xls", ".xlsm", ".csv", ".tsv", ".txt", ".ods"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20_000;

export interface Sheet {
  name: string;
  grid: Grid;
}

export class StatementFileError extends Error {}

export async function readStatementFile(file: File): Promise<Sheet[]> {
  const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  if (!ACCEPTED_EXTENSIONS.includes(ext)) {
    throw new StatementFileError("Choose an Excel (.xlsx, .xls) or CSV file exported from your bank.");
  }
  if (file.size === 0) throw new StatementFileError("That file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new StatementFileError("That file is larger than 10 MB. Export a shorter date range.");

  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  let wb: import("xlsx").WorkBook;
  try {
    // cellDates: Excel date cells become Date objects. raw: CSV/TXT values stay as text so we parse
    // dates and amounts ourselves (SheetJS would otherwise guess, e.g. read 01/02 as US dates).
    wb = XLSX.read(buffer, { type: "array", cellDates: true, raw: true, dense: true });
  } catch {
    throw new StatementFileError("We couldn't read that file. Try exporting it again as .xlsx or .csv.");
  }

  const sheets: Sheet[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    // Keep blank rows so "Row N" in the review matches the row number the user sees in Excel.
    const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "", blankrows: true }) as Grid;
    const trimmed = grid
      .slice(0, MAX_ROWS)
      .map((row) => row.map((c) => (typeof c === "string" ? c.replace(/^﻿/, "").trim() : c)));
    if (trimmed.some((r) => r.some((c) => c !== "" && c !== null && c !== undefined))) {
      sheets.push({ name, grid: trimmed });
    }
  }
  if (!sheets.length) throw new StatementFileError("We couldn't find any rows in that file.");
  return sheets;
}
