"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { fetchApi } from "@/lib/api";
import { getCurrencyInfo, formatCurrency, fromMinorUnits, format, type WorldCurrency } from "@ledger/core";

interface CurrencyContextType {
  currency: string;
  symbol: string;
  currencyInfo: WorldCurrency;
  formatMoney: (amountMinor: number | bigint | string, customCurrency?: string) => string;
  setCurrency: (code: string) => void;
  refreshCurrency: () => Promise<void>;
  loading: boolean;
}

const defaultInfo = getCurrencyInfo("GBP");

const CurrencyContext = createContext<CurrencyContextType>({
  currency: "GBP",
  symbol: "£",
  currencyInfo: defaultInfo,
  formatMoney: (amt) => formatCurrency(amt, "GBP"),
  setCurrency: () => {},
  refreshCurrency: async () => {},
  loading: false,
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<string>("GBP");
  const [loading, setLoading] = useState(true);

  const refreshCurrency = useCallback(async () => {
    try {
      const res = await fetchApi<{ data: any }>("/v1/settings");
      if (res.data?.currency || res.data?.baseCurrency) {
        setCurrencyState(res.data.currency || res.data.baseCurrency);
      }
    } catch (err) {
      console.error("Failed to load user currency settings:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCurrency();
  }, [refreshCurrency]);

  const currencyInfo = getCurrencyInfo(currency);

  const formatMoney = useCallback(
    (amountMinor: number | bigint | string, customCurrency?: string) => {
      const targetCurr = customCurrency || currency;
      const info = getCurrencyInfo(targetCurr);
      const numeric = typeof amountMinor === "bigint" ? Number(amountMinor) : Number(amountMinor || 0);
      return format(fromMinorUnits(BigInt(numeric), info.code));
    },
    [currency]
  );

  const setCurrency = (code: string) => {
    setCurrencyState(code);
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        symbol: currencyInfo.symbol,
        currencyInfo,
        formatMoney,
        setCurrency,
        refreshCurrency,
        loading,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
