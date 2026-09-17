// packages/core/src/budget/periods.ts
//
// Generates payday-anchored budget periods.
// A period runs from the anchor day of month N to the day before the anchor day
// of month N+1. Anchor days 29-31 are clamped to the last day of the month.
//
// Example: anchor=25, date=2024-03-10
//   → current period: 2024-02-25 to 2024-03-24

/** A budget period with inclusive start and end dates. */
export type BudgetPeriod = {
  readonly start: Date;
  readonly end: Date;
};

/**
 * Returns the number of days in a given month.
 * @param year  Full year, e.g. 2024
 * @param month 1-indexed month (1 = January, 12 = December)
 */
export function daysInMonth(year: number, month: number): number {
  // Day 0 of next month = last day of this month
  return new Date(year, month, 0).getDate();
}

/**
 * Clamp an anchor day to the last real day of a given month.
 * anchor=31, Feb 2024 → 29 (leap year)
 */
export function effectiveAnchorDay(
  anchorDay: number,
  year: number,
  month: number,
): number {
  return Math.min(anchorDay, daysInMonth(year, month));
}

/**
 * Given a payday anchor day (1–31) and a reference date, return the budget
 * period that contains that date.
 *
 * @param anchorDay  Day of month the user is paid (1–31).
 * @param date       Any date within the desired period.
 * @returns          { start, end } — both dates at midnight UTC.
 */
export function generatePeriod(anchorDay: number, date: Date): BudgetPeriod {
  if (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31) {
    throw new RangeError(
      `anchorDay must be an integer 1–31, got ${anchorDay}.`,
    );
  }

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1; // 1-indexed
  const day = date.getUTCDate();

  // The effective anchor day for the current month
  const thisMonthAnchor = effectiveAnchorDay(anchorDay, year, month);

  let startYear: number;
  let startMonth: number;

  if (day >= thisMonthAnchor) {
    // We are on or after the anchor day → period started THIS month
    startYear = year;
    startMonth = month;
  } else {
    // We are before the anchor day → period started LAST month
    if (month === 1) {
      startYear = year - 1;
      startMonth = 12;
    } else {
      startYear = year;
      startMonth = month - 1;
    }
  }

  const startDay = effectiveAnchorDay(anchorDay, startYear, startMonth);
  const start = utcDate(startYear, startMonth, startDay);

  // End date = the day before the anchor of the NEXT period
  let endYear: number;
  let endMonth: number;

  if (startMonth === 12) {
    endYear = startYear + 1;
    endMonth = 1;
  } else {
    endYear = startYear;
    endMonth = startMonth + 1;
  }

  const nextAnchor = effectiveAnchorDay(anchorDay, endYear, endMonth);
  const endDate = utcDate(endYear, endMonth, nextAnchor);
  // End is the day BEFORE that anchor
  endDate.setUTCDate(endDate.getUTCDate() - 1);

  return { start, end: endDate };
}

/**
 * Returns all period start dates between two dates (inclusive).
 * Useful for generating a list of past periods.
 */
export function listPeriodStarts(
  anchorDay: number,
  from: Date,
  to: Date,
): Date[] {
  const starts: Date[] = [];
  let current = generatePeriod(anchorDay, from).start;

  while (current <= to) {
    starts.push(new Date(current));
    // Advance to next period: same anchor day, next month
    const nextMonth = current.getUTCMonth() + 2; // +1 for 0-indexed, +1 for next
    const nextYear =
      nextMonth > 12
        ? current.getUTCFullYear() + 1
        : current.getUTCFullYear();
    const clampedMonth = nextMonth > 12 ? 1 : nextMonth;
    const clampedDay = effectiveAnchorDay(anchorDay, nextYear, clampedMonth);
    current = utcDate(nextYear, clampedMonth, clampedDay);
  }

  return starts;
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}
