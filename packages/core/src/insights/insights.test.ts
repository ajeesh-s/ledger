// packages/core/src/insights/insights.test.ts

import { describe, expect, it } from "vitest";
import { runInsightRules } from "./engine.js";
import { defaultInsightRules, type FinancialSummaryInput } from "./rules.js";

describe("Insights Engine & Rules Unit Tests", () => {
  it("evaluates overbudgetRiskRule when a category budget is exceeded", () => {
    const input: FinancialSummaryInput = {
      safeToSpendMinor: 50000n,
      baselineIncomeMinor: 200000n,
      currency: "GBP",
      categorySpends: [
        {
          categoryId: "cat1",
          categoryName: "Supermarket",
          budgetedMinor: 10000n,
          spentMinor: 15000n,
        },
      ],
      activeDebtCount: 0,
      highestApr: 0,
    };

    const insights = runInsightRules(defaultInsightRules, input);
    expect(insights.length).toBeGreaterThan(0);
    const overbudgetInsight = insights.find((i) => i.ruleKey === "overbudget_risk");
    expect(overbudgetInsight).toBeDefined();
    expect((overbudgetInsight?.payload as any)?.title).toBe("Budget Allocation Exceeded");
  });

  it("does not flag a category spent exactly to its budget as over", () => {
    const input: FinancialSummaryInput = {
      safeToSpendMinor: 50000n,
      baselineIncomeMinor: 200000n,
      currency: "GBP",
      categorySpends: [{ categoryId: "rent", categoryName: "Rent", budgetedMinor: 120000n, spentMinor: 120000n }],
      activeDebtCount: 0,
      highestApr: 0,
    };
    const insights = runInsightRules(defaultInsightRules, input);
    expect(insights.find((i) => i.ruleKey === "overbudget_risk")).toBeUndefined();
  });

  it("evaluates safeToSpendWarningRule on negative safe to spend balance", () => {
    const input: FinancialSummaryInput = {
      safeToSpendMinor: -5000n,
      baselineIncomeMinor: 200000n,
      currency: "GBP",
      categorySpends: [],
      activeDebtCount: 0,
      highestApr: 0,
    };

    const insights = runInsightRules(defaultInsightRules, input);
    const stsInsight = insights.find((i) => i.ruleKey === "safe_to_spend_warning");
    expect(stsInsight).toBeDefined();
    expect((stsInsight?.payload as any)?.severity).toBe("critical");
  });

  it("evaluates debtAvalancheRule when high APR debt is present", () => {
    const input: FinancialSummaryInput = {
      safeToSpendMinor: 50000n,
      baselineIncomeMinor: 200000n,
      currency: "GBP",
      categorySpends: [],
      activeDebtCount: 2,
      highestApr: 24.5,
    };

    const insights = runInsightRules(defaultInsightRules, input);
    const debtInsight = insights.find((i) => i.ruleKey === "debt_avalanche_opportunity");
    expect(debtInsight).toBeDefined();
    expect((debtInsight?.payload as any)?.title).toBe("High APR Payoff Opportunity");
  });
});
