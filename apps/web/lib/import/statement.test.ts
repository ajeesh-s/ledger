import { describe, it, expect } from "vitest";
import { STATIC_DEFAULT_CATEGORIES } from "@ledger/core";
import {
  buildCategoryMemory,
  buildRows,
  detectDateFormat,
  detectDecimalSeparator,
  detectHeaderRow,
  duplicateKey,
  guessMapping,
  markDuplicates,
  parseAmountCell,
  parseDateCell,
  recheckExistingDuplicate,
  rowMinor,
  suggestCategory,
  suggestCategoryByKeywords,
  CATEGORY_KEYWORD_RULES,
  validateRow,
  type Grid,
} from "./statement";

let n = 0;
const id = () => `row-${++n}`;

describe("real-world statement layouts", () => {
  it("Swedish bank export with account info above the table, decimal comma and a balance column", () => {
    const grid: Grid = [
      ["Kontoutdrag", "", "", "", ""],
      ["Konto", "1234-5678", "", "", ""],
      ["", "", "", "", ""],
      ["Bokföringsdag", "Transaktionsdag", "Text", "Belopp", "Saldo"],
      ["2026-10-01", "2026-09-30", "ICA MAXI 1234 STOCKHOLM", "-1 234,56", "12 000,00"],
      ["2026-10-02", "2026-10-02", "Lön", "35 000,00", "47 000,00"],
      ["", "", "Utgående saldo", "", "47 000,00"],
    ];
    expect(detectHeaderRow(grid)).toBe(3);
    const m = guessMapping(grid);
    expect(m.headerRow).toBe(3);
    expect(m.dateCol).toBe(0);
    expect(m.descriptionCols).toEqual([2]);
    expect(m.amountMode).toBe("single");
    expect(m.amountCol).toBe(3);
    expect(m.decimalSeparator).toBe(",");

    const rows = buildRows(grid, m, id);
    expect(rows).toHaveLength(2); // closing balance line skipped
    expect(rows[0]).toMatchObject({ date: "2026-10-01", description: "ICA MAXI 1234 STOCKHOLM", amount: "-1234.56", sourceRow: 5 });
    expect(rows[1]).toMatchObject({ date: "2026-10-02", amount: "35000" });
  });

  it("UK bank with separate money out / money in columns and DD/MM/YYYY dates", () => {
    const grid: Grid = [
      ["Date", "Description", "Money out", "Money in", "Balance"],
      ["13/10/2026", "TESCO STORES 3021", "£12.50", "", "£988.00"],
      ["14/10/2026", "SALARY ACME LTD", "", "£2,500.00", "£3,488.00"],
    ];
    const m = guessMapping(grid);
    expect(m.amountMode).toBe("split");
    expect(m.dateFormat).toBe("DMY");
    expect(m.decimalSeparator).toBe(".");
    const rows = buildRows(grid, m, id);
    expect(rows.map((r) => [r.date, r.amount])).toEqual([
      ["2026-10-13", "-12.5"],
      ["2026-10-14", "2500"],
    ]);
  });

  it("US bank with MM/DD/YYYY dates and a signed amount column", () => {
    const grid: Grid = [
      ["Posting Date", "Description", "Amount", "Type", "Balance"],
      ["10/13/2026", "STARBUCKS #123", "-5.75", "DEBIT", "100.00"],
      ["10/01/2026", "PAYROLL", "2,000.00", "CREDIT", "105.75"],
    ];
    const m = guessMapping(grid);
    expect(m.dateFormat).toBe("MDY");
    const rows = buildRows(grid, m, id);
    expect(rows[0]).toMatchObject({ date: "2026-10-13", amount: "-5.75" });
    expect(rows[1]).toMatchObject({ date: "2026-10-01", amount: "2000" });
  });

  it("German export (Buchungstag / Verwendungszweck / Betrag, DD.MM.YYYY, 1.234,56)", () => {
    const grid: Grid = [
      ["Buchungstag", "Valuta", "Auftraggeber/Empfänger", "Verwendungszweck", "Betrag (EUR)"],
      ["15.10.2026", "15.10.2026", "REWE", "Einkauf", "-1.234,56"],
    ];
    const m = guessMapping(grid);
    expect(m.dateCol).toBe(0);
    expect(m.decimalSeparator).toBe(",");
    expect(m.amountCol).toBe(4);
    const rows = buildRows(grid, m, id);
    expect(rows[0]).toMatchObject({ date: "2026-10-15", amount: "-1234.56" });
  });

  it("Excel file with real date cells and numeric amounts, banks showing spending as positive", () => {
    const grid: Grid = [
      ["Date", "Details", "Amount"],
      [new Date(2026, 9, 3), "Netflix", 10.99],
      [45940, "Spotify", 11.99], // Excel serial date
    ];
    const m = { ...guessMapping(grid), invertSign: true };
    const rows = buildRows(grid, m, id);
    expect(rows[0]).toMatchObject({ date: "2026-10-03", amount: "-10.99" });
    expect(rows[1]!.date).toMatch(/^2025-\d{2}-\d{2}$/);
    expect(rows[1]!.amount).toBe("-11.99");
  });
});

describe("amount parsing", () => {
  it("handles symbols, codes, brackets, trailing minus and DR/CR", () => {
    expect(parseAmountCell("$1,234.50", ".")).toBe(1234.5);
    expect(parseAmountCell("SEK -45,00", ",")).toBe(-45);
    expect(parseAmountCell("(12.00)", ".")).toBe(-12);
    expect(parseAmountCell("12.00-", ".")).toBe(-12);
    expect(parseAmountCell("50.00 DR", ".")).toBe(-50);
    expect(parseAmountCell("50.00 CR", ".")).toBe(50);
    expect(parseAmountCell("−7,50 €", ",")).toBe(-7.5);
    expect(parseAmountCell("", ".")).toBeNull();
    expect(parseAmountCell("n/a", ".")).toBeNull();
  });

  it("detects the decimal separator", () => {
    expect(detectDecimalSeparator(["1.234,56", "-45,00"])).toBe(",");
    expect(detectDecimalSeparator(["1,234.56", "-45.00"])).toBe(".");
    expect(detectDecimalSeparator(["12,50"])).toBe(",");
  });
});

describe("date parsing", () => {
  it("reads many formats", () => {
    expect(parseDateCell("2026-10-13 14:22", "DMY")).toBe("2026-10-13");
    expect(parseDateCell("20261013", "DMY")).toBe("2026-10-13");
    expect(parseDateCell("13 Oct 2026", "DMY")).toBe("2026-10-13");
    expect(parseDateCell("Oct 13, 2026", "DMY")).toBe("2026-10-13");
    expect(parseDateCell("13. Oktober 2026", "DMY")).toBe("2026-10-13");
    expect(parseDateCell("13-okt-26", "DMY")).toBe("2026-10-13");
    expect(parseDateCell("31/02/2026", "DMY")).toBeNull();
    expect(parseDateCell("hello", "DMY")).toBeNull();
  });

  it("detects day-first vs month-first, flagging ambiguity", () => {
    expect(detectDateFormat(["13/10/2026", "01/10/2026"])).toEqual({ format: "DMY", ambiguous: false });
    expect(detectDateFormat(["10/13/2026"])).toEqual({ format: "MDY", ambiguous: false });
    expect(detectDateFormat(["01/02/2026", "03/04/2026"])).toEqual({ format: "DMY", ambiguous: true });
  });
});

describe("validation, duplicates and categories", () => {
  it("validates every row with the account currency", () => {
    expect(validateRow({ date: "2026-10-01", amount: "-12.50", description: "x" }, "GBP")).toEqual({});
    expect(validateRow({ date: "", amount: "abc", description: "x" }, "GBP")).toMatchObject({
      date: "Pick a date.",
      amount: expect.stringMatching(/Enter a number/),
    });
    expect(validateRow({ date: "2026-10-01", amount: "0", description: "" }, "GBP").amount).toMatch(/above zero/);
    expect(validateRow({ date: "2026-10-01", amount: "100.5", description: "" }, "JPY").amount).toMatch(/whole numbers/);
    expect(rowMinor({ amount: "-12.50" }, "GBP")).toBe(-1250n);
    expect(rowMinor({ amount: "1000" }, "JPY")).toBe(1000n);
  });

  it("flags rows already in the account and repeats within the file", () => {
    const base = { sourceRow: 1, include: true, categoryId: null, duplicate: null, errors: {} };
    const rows = [
      { ...base, id: "a", date: "2026-10-01", description: "Coffee", amount: "-3.50" },
      { ...base, id: "b", date: "2026-10-01", description: "Coffee", amount: "-3.50" },
      { ...base, id: "c", date: "2026-10-02", description: "Rent", amount: "-1000" },
    ];
    const existing = new Set([duplicateKey("2026-10-02", -100000n, "RENT")]);
    const out = markDuplicates(rows, existing, "GBP");
    expect(out.map((r) => [r.duplicate, r.include])).toEqual([
      [null, true],
      ["file", true],
      ["existing", false],
    ]);
  });

  it("suggests categories from past transactions with the same merchant and direction", () => {
    const memory = buildCategoryMemory([
      { note: "ICA MAXI 1234 STOCKHOLM", categoryId: "groceries", amountMinor: "-5000" },
      { note: "Salary ACME", categoryId: "salary", amountMinor: "100000" },
    ]);
    expect(suggestCategory(memory, "ICA MAXI 9876 STOCKHOLM", -12)).toBe("groceries");
    expect(suggestCategory(memory, "ICA MAXI 9876 STOCKHOLM", 12)).toBeNull(); // refund ≠ spending
    expect(suggestCategory(memory, "Salary ACME", 2000)).toBe("salary");
  });
});

describe("keyword categorisation", () => {
  // The user's categories as the API returns them: here, a copy of every default, ids = names.
  const cats = STATIC_DEFAULT_CATEGORIES.map((c) => ({ id: c.name, name: c.name, kind: c.kind }));
  const guess = (description: string, amount: number) => suggestCategoryByKeywords(description, amount, cats);

  it("only uses category names that exist in the default taxonomy", () => {
    const names = new Set(STATIC_DEFAULT_CATEGORIES.map((c) => `${c.kind}:${c.name}`));
    for (const [kind, name] of CATEGORY_KEYWORD_RULES) expect(names.has(`${kind}:${name}`), name).toBe(true);
  });

  it.each([
    ["ICA SUPERMARKET 1234 STOCKHOLM", "Supermarket"],
    ["TESCO STORES 3021", "Supermarket"],
    ["DMART HYDERABAD", "Supermarket"],
    ["SYSTEMBOLAGET 0123", "Alcohol & Tobacco"],
    ["BLINKIT ORDER 99", "Grocery Delivery"],
    ["UBER *EATS PENDING", "Food Delivery"],
    ["SWIGGY BANGALORE", "Food Delivery"],
    ["UBER *TRIP HELP.UBER.COM", "Taxi & Rideshare"],
    ["ESPRESSO HOUSE ODENPLAN", "Coffee & Snacks"],
    ["McDonalds 4412", "Fast Food"],
    ["Restaurang Pelikan", "Restaurants & Takeaway"],
    ["SL Reskassa", "Public Transport"],
    ["TFL TRAVEL CH", "Public Transport"],
    ["IRCTC E-TICKET", "Train & Coach"],
    ["CIRCLE K 2231", "Fuel & EV Charging"],
    ["EASYPARK AB", "Parking & Tolls"],
    ["NETFLIX.COM", "TV & Video Streaming"],
    ["Spotify P1234", "Music & Audio"],
    ["APPLE.COM/BILL ICLOUD", "Cloud Storage"],
    ["VATTENFALL AB", "Electricity & Heating"],
    ["Telia Sverige", "Mobile & Phone"],
    ["Jio Fiber bill", "Internet & Broadband"],
    ["Council Tax DD", "Council & Property Tax"],
    ["Hyra oktober", "Rent & Mortgage"],
    ["APOTEK HJARTAT", "Pharmacy & Prescriptions"],
    ["Folktandvården", "Dentist"],
    ["SATS ELIXIA", "Gym & Fitness"],
    ["H&M 123", "Clothing & Shoes"],
    ["AMZN Mktp UK", "Online Shopping"],
    ["IKEA KUNGENS KURVA", "Furniture & Decor"],
    ["ELGIGANTEN", "Computers & Accessories"],
    ["Klarna", "EMI & Buy Now Pay Later"],
    ["CSN", "Student Loan"],
    ["Avanza fondsparande", "Investments"],
    ["ATM WITHDRAWAL", "Cash & ATM"],
    ["RYANAIR 99", "Flights"],
    ["Airbnb * HMABC", "Accommodation"],
  ])("money out: %s → %s", (description, expected) => {
    expect(guess(description, -100)).toBe(expected);
  });

  it.each([
    ["LÖN ACME AB", "Salary & Wages"],
    ["NEFT SALARY CREDIT", "Salary & Wages"],
    ["Försäkringskassan barnbidrag", "Child Benefit"],
    ["Skatteverket skatteåterbäring", "Tax Refund"],
    ["Utdelning VOLV B", "Dividends"],
    ["Ränta", "Interest"],
    ["Refund AMAZON", "Purchase Refunds"],
    ["VINTED PAYOUT", "Sold Items"],
  ])("money in: %s → %s", (description, expected) => {
    expect(guess(description, 100)).toBe(expected);
  });

  it("respects direction, unknown merchants and the user's own categories", () => {
    expect(guess("ICA MAXI", 50)).toBeNull(); // a refund from a shop isn't spending
    expect(guess("Some unknown shop", -10)).toBeNull();
    expect(guess("Netflix", 0)).toBeNull();
    // Renamed or hidden categories are skipped.
    expect(suggestCategoryByKeywords("NETFLIX.COM", -10, [{ id: "x", name: "Telly", kind: "expense" }])).toBeNull();
    expect(
      suggestCategoryByKeywords("NETFLIX.COM", -10, [{ id: "x", name: "TV & Video Streaming", kind: "expense", isArchived: true }])
    ).toBeNull();
    // Matches whole words only.
    expect(guess("BARBERSHOP", -10)).toBe("Hair & Barber");
    expect(guess("ELLOS", -10)).toBeNull();
  });

  it("prefers the user's history over keywords", () => {
    const memory = buildCategoryMemory([{ note: "NETFLIX.COM", categoryId: "mine", amountMinor: "-1000" }]);
    expect(suggestCategory(memory, "NETFLIX.COM", -10, cats)).toBe("mine");
    expect(suggestCategory(new Map(), "NETFLIX.COM", -10, cats)).toBe("TV & Video Streaming");
    expect(suggestCategory(new Map(), "NETFLIX.COM", -10)).toBeNull();
  });
});

describe("review edits", () => {
  it("explains a date that couldn't be read", () => {
    expect(validateRow({ date: "", rawDate: "2026-13-45", amount: "-5", description: "" }, "SEK").date).toBe(
      'Couldn\'t read "2026-13-45". Pick the date.'
    );
  });

  it("flags a fixed row that matches a transaction already in the account", () => {
    const row = { id: "x", sourceRow: 8, include: true, categoryId: null, duplicate: null, errors: {}, date: "2026-10-04", description: "SL Reskassa", amount: "-500" };
    const existing = new Set([duplicateKey("2026-10-04", -50000n, "SL Reskassa")]);
    expect(recheckExistingDuplicate(row, existing, "SEK")).toBe("existing");
    expect(recheckExistingDuplicate({ ...row, amount: "-501" }, existing, "SEK")).toBeNull();
  });
});
