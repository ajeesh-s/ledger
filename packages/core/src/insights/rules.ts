// packages/core/src/insights/rules.ts

import type { Insight, InsightRule } from "./engine";
import type { Money } from "../money/money";
import { toMinorUnits } from "../money/money";

export type CategorySpendInput = {
  readonly categoryId: string;
  readonly categoryName: string;
  readonly budgetedMinor: bigint;
  readonly spentMinor: bigint;
};

export type FinancialSummaryInput = {
  readonly safeToSpendMinor: bigint;
  readonly baselineIncomeMinor: bigint;
  readonly currency: string;
  readonly categorySpends: CategorySpendInput[];
  readonly activeDebtCount: number;
  readonly highestApr: number;
};

export const overbudgetRiskRule: InsightRule<FinancialSummaryInput> = {
  key: "overbudget_risk",
  evaluate(input) {
    const overCategories = input.categorySpends.filter((c) => {
      if (c.budgetedMinor <= 0n) return false;
      // Spending exactly the budget is on target, not over (matches the Budget page).
      return c.spentMinor > c.budgetedMinor;
    });

    if (overCategories.length === 0) return null;

    return {
      ruleKey: "overbudget_risk",
      payload: {
        severity: "warning",
        title: "Budget Allocation Exceeded",
        description: `${overCategories.length} category allocation${overCategories.length > 1 ? "s have" : " has"} exceeded their budgeted amount.`,
        categories: overCategories.map((c) => ({
          id: c.categoryId,
          name: c.categoryName,
          spentMinor: c.spentMinor.toString(),
          budgetedMinor: c.budgetedMinor.toString(),
        })),
      },
    };
  },
};

export const safeToSpendWarningRule: InsightRule<FinancialSummaryInput> = {
  key: "safe_to_spend_warning",
  evaluate(input) {
    if (input.baselineIncomeMinor <= 0n) return null;

    const threshold = (input.baselineIncomeMinor * 10n) / 100n;
    if (input.safeToSpendMinor >= threshold) return null;

    const isNegative = input.safeToSpendMinor < 0n;

    return {
      ruleKey: "safe_to_spend_warning",
      payload: {
        severity: isNegative ? "critical" : "warning",
        title: isNegative ? "Negative Safe-To-Spend Balance" : "Low Safe-To-Spend Reserve",
        description: isNegative
          ? "Your committed expenses and allocations exceed your baseline income for this period."
          : "Your available Safe-To-Spend balance has dropped below 10% of your baseline income.",
        safeToSpendMinor: input.safeToSpendMinor.toString(),
        currency: input.currency,
      },
    };
  },
};

export const debtAvalancheRule: InsightRule<FinancialSummaryInput> = {
  key: "debt_avalanche_opportunity",
  evaluate(input) {
    if (input.activeDebtCount === 0 || input.highestApr < 15) return null;

    return {
      ruleKey: "debt_avalanche_opportunity",
      payload: {
        severity: "info",
        title: "High APR Payoff Opportunity",
        description: `You have active debt with an APR of ${input.highestApr}%. Applying extra funds via the Avalanche strategy will maximize interest savings.`,
        highestApr: input.highestApr,
        debtCount: input.activeDebtCount,
      },
    };
  },
};

export const defaultInsightRules: InsightRule<FinancialSummaryInput>[] = [
  overbudgetRiskRule,
  safeToSpendWarningRule,
  debtAvalancheRule,
];
