// packages/core/src/budget/baseline.ts

import type { Money } from "../money/money";
import { lte, zero } from "../money/money";

export type MonthlyIncome = {
  readonly month: string; // "YYYY-MM"
  readonly income: Money;
};

export function computeBaselineIncome(months: MonthlyIncome[]): Money {
  if (months.length === 0) {
    return zero("GBP");
  }

  const currency = months[0]!.income.currency;

  const sorted = [...months].sort((a, b) =>
    lte(a.income, b.income) ? -1 : 1,
  );

  if (sorted.length >= 3) {
    return sorted[1]!.income;
  }

  return sorted[0]!.income;
}
