// packages/core/src/shared/index.ts
export { Ok, Err, isOk, isErr, unwrap } from "./result";
export type { Result } from "./result";
export {
  minorUnitExponent,
  minorUnitMultiplier,
  KNOWN_CURRENCIES,
  CURRENCY_SYMBOL_MAP,
  STATIC_WORLD_CURRENCIES,
  getCurrencyInfo,
  formatCurrency,
  type WorldCurrency,
} from "./currency";
export {
  STATIC_DEFAULT_CATEGORIES,
  LEGACY_V1_DEFAULT_CATEGORIES,
  type StaticCategory,
} from "./categories";
