// packages/core/src/shared/currency.ts
// ISO 4217 Currency Definitions & Static Table of World Currencies

export interface WorldCurrency {
  code: string;
  name: string;
  symbol: string;
  minorUnits: number;
  locale: string;
}

export const STATIC_WORLD_CURRENCIES: WorldCurrency[] = [
  { code: "USD", name: "United States Dollar", symbol: "$", minorUnits: 2, locale: "en-US" },
  { code: "EUR", name: "Euro", symbol: "€", minorUnits: 2, locale: "de-DE" },
  { code: "GBP", name: "British Pound Sterling", symbol: "£", minorUnits: 2, locale: "en-GB" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", minorUnits: 0, locale: "ja-JP" },
  { code: "INR", name: "Indian Rupee", symbol: "₹", minorUnits: 2, locale: "en-IN" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", minorUnits: 2, locale: "en-CA" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", minorUnits: 2, locale: "en-AU" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF", minorUnits: 2, locale: "de-CH" },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥", minorUnits: 2, locale: "zh-CN" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", minorUnits: 2, locale: "pt-BR" },
  { code: "AED", name: "United Arab Emirates Dirham", symbol: "د.إ", minorUnits: 2, locale: "ar-AE" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", minorUnits: 2, locale: "en-SG" },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", minorUnits: 2, locale: "en-NZ" },
  { code: "MXN", name: "Mexican Peso", symbol: "Mex$", minorUnits: 2, locale: "es-MX" },
  { code: "SAR", name: "Saudi Riyal", symbol: "﷼", minorUnits: 2, locale: "ar-SA" },
  { code: "ZAR", name: "South African Rand", symbol: "R", minorUnits: 2, locale: "en-ZA" },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", minorUnits: 2, locale: "zh-HK" },
  { code: "KRW", name: "South Korean Won", symbol: "₩", minorUnits: 0, locale: "ko-KR" },
  { code: "SEK", name: "Swedish Krona", symbol: "kr", minorUnits: 2, locale: "sv-SE" },
  { code: "NOK", name: "Norwegian Krone", symbol: "kr", minorUnits: 2, locale: "no-NO" },
  { code: "DKK", name: "Danish Krone", symbol: "kr", minorUnits: 2, locale: "da-DK" },
  { code: "PLN", name: "Polish Zloty", symbol: "zł", minorUnits: 2, locale: "pl-PL" },
  { code: "CZK", name: "Czech Koruna", symbol: "Kč", minorUnits: 2, locale: "cs-CZ" },
  { code: "THB", name: "Thai Baht", symbol: "฿", minorUnits: 2, locale: "th-TH" },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp", minorUnits: 0, locale: "id-ID" },
  { code: "VND", name: "Vietnamese Dong", symbol: "₫", minorUnits: 0, locale: "vi-VN" },
  { code: "PHP", name: "Philippine Peso", symbol: "₱", minorUnits: 2, locale: "en-PH" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM", minorUnits: 2, locale: "ms-MY" },
  { code: "TRY", name: "Turkish Lira", symbol: "₺", minorUnits: 2, locale: "tr-TR" },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", minorUnits: 2, locale: "en-NG" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh", minorUnits: 2, locale: "sw-KE" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵", minorUnits: 2, locale: "en-GH" },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£", minorUnits: 2, locale: "ar-EG" },
  { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$", minorUnits: 2, locale: "zh-TW" },
  { code: "HUF", name: "Hungarian Forint", symbol: "Ft", minorUnits: 0, locale: "hu-HU" },
];

const MINOR_UNITS: Record<string, number> = Object.fromEntries(
  STATIC_WORLD_CURRENCIES.map((c) => [c.code, c.minorUnits])
);

/** Returns the number of decimal places for the given ISO 4217 currency code.
 *  Defaults to 2 for unknown currencies. */
export function minorUnitExponent(currency: string): number {
  return MINOR_UNITS[currency.toUpperCase()] ?? 2;
}

/** Multiplier to convert to minor units: 100 for GBP/USD, 1 for JPY, etc. */
export function minorUnitMultiplier(currency: string): bigint {
  return 10n ** BigInt(minorUnitExponent(currency));
}

/** All known currency codes in this system. */
export const KNOWN_CURRENCIES = STATIC_WORLD_CURRENCIES.map((c) => c.code);

/** Symbol → ISO code map for quick-entry parser. */
export const CURRENCY_SYMBOL_MAP: Record<string, string> = Object.fromEntries(
  STATIC_WORLD_CURRENCIES.map((c) => [c.symbol, c.code])
);

export function getCurrencyInfo(code: string): WorldCurrency {
  const upper = code ? code.trim().toUpperCase() : "GBP";
  return (
    STATIC_WORLD_CURRENCIES.find((c) => c.code === upper) ?? {
      code: upper,
      name: `${upper} Currency`,
      symbol: upper,
      minorUnits: 2,
      locale: "en-US",
    }
  );
}

export function formatCurrency(amountMinor: number | bigint | string, currencyCode: string = "GBP"): string {
  const info = getCurrencyInfo(currencyCode);
  const numeric = typeof amountMinor === "bigint" ? Number(amountMinor) : Number(amountMinor || 0);
  const value = numeric / (10 ** info.minorUnits);
  return new Intl.NumberFormat(info.locale, {
    style: "currency",
    currency: info.code,
    minimumFractionDigits: info.minorUnits,
    maximumFractionDigits: info.minorUnits,
  }).format(value);
}
