// packages/core/src/index.ts — main barrel export

export {
  fromMinorUnits,
  toMinorUnits,
  zero,
  add,
  subtract,
  safeSub,
  multiply,
  negate,
  abs,
  sum,
  isZero,
  isPositive,
  isNegative,
  eq,
  gt,
  gte,
  lt,
  lte,
  format,
  currencyExponent,
  majorToMinor,
  minorToMajor,
  type Money,
} from "./money/money";

export * from "./budget/index";
export * from "./debt/index";
export * from "./shared/index";
export { runInsightRules } from "./insights/engine";
export type { Insight, InsightRule, InsightPayload } from "./insights/engine";
export {
  defaultInsightRules,
  overbudgetRiskRule,
  safeToSpendWarningRule,
  debtAvalancheRule,
  type FinancialSummaryInput,
  type CategorySpendInput,
} from "./insights/rules";
export {
  computeMoneyLeaks,
  analyseMoneyLeaks,
  moneyLeakRules,
  creepingCategoryRule,
  smallPurchasesRule,
  feesInterestRule,
  subscriptionsRule,
  leakSummaryRule,
  leakThresholds,
  leakGroupForName,
  feeKindForName,
  normaliseCategoryName,
  formatLeakAmount,
  roundYearly,
  usdEquivalentMinor,
  type MoneyLeaksInput,
  type MoneyLeaksReport,
  type LeakTransaction,
  type LeakCategory,
  type LeakSubscription,
  type LeakPayload,
  type LeakItem,
  type LeakKind,
  type LeakGroup,
  type FeeKind,
  type LeakThresholds,
} from "./insights/leaks";
