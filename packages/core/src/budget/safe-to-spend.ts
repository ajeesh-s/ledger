// packages/core/src/budget/safe-to-spend.ts

import type { Money } from "../money/money";
import { subtract } from "../money/money";

export type SafeToSpendInput = {
  readonly income: Money;
  readonly debtReserved: Money;
  readonly totalBudgeted: Money;
};

export type SafeToSpendResult = {
  readonly safeToSpend: Money;
  readonly afterDebt: Money;
};

export function computeSafeToSpend(
  input: SafeToSpendInput,
): SafeToSpendResult {
  const afterDebt = subtract(input.income, input.debtReserved);
  const safeToSpend = subtract(afterDebt, input.totalBudgeted);
  return { safeToSpend, afterDebt };
}
