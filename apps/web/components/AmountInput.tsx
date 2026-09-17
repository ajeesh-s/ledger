"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/lib/currency-context";

export interface AmountInputProps {
  value: number | string;
  onChange: (val: number | string) => void;
  currencySymbol?: string;
  quickPills?: boolean;
  placeholder?: string;
  label?: string;
  size?: "sm" | "md" | "lg" | "xs";
  className?: string;
  required?: boolean;
  min?: number;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  "aria-label"?: string;
}

export function AmountInput({
  value,
  onChange,
  currencySymbol,
  quickPills = false,
  placeholder = "0.00",
  label,
  size = "md",
  className,
  required,
  min = 0,
  onKeyDown,
  "aria-label": ariaLabel,
}: AmountInputProps) {
  const { symbol: contextSymbol } = useCurrency();
  const activeSymbol = currencySymbol || contextSymbol || "$";

  const handleQuickAdd = (addAmount: number) => {
    const current = Number(value) || 0;
    const nextVal = Math.round((current + addAmount) * 100) / 100;
    onChange(nextVal);
  };

  const formattedDisplay = value === "" || value === null || value === undefined ? "" : value.toString();

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
          <span>{label}</span>
          {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <span className="absolute left-3.5 font-extrabold text-emerald-600 select-none text-sm">
          {activeSymbol}
        </span>
        <input
          type="number"
          step="0.01"
          min={min}
          value={formattedDisplay}
          placeholder={placeholder}
          onChange={(e) => {
            const val = e.target.value;
            onChange(val === "" ? "" : Number(val));
          }}
          onFocus={(e) => e.target.select()}
          onKeyDown={onKeyDown}
          aria-label={ariaLabel || label}
          className={cn(
            "flex w-full rounded-xl border border-slate-200 bg-white/95 pl-8 pr-3.5 py-2 font-bold text-slate-900 shadow-xs transition-all placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50",
            size === "xs" && "h-8 text-xs pl-7 pr-2 py-1",
            size === "sm" && "h-9 text-sm pl-7",
            size === "md" && "h-11 text-base pl-8",
            size === "lg" && "h-13 text-lg pl-9",
            className
          )}
        />
      </div>

      {quickPills && (
        <div className="flex items-center gap-1.5 pt-1 wrap flex-wrap">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
            Quick Add:
          </span>
          {[5, 10, 20, 50, 100].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleQuickAdd(amt)}
              className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 transition-all active:scale-95 cursor-pointer"
            >
              +{activeSymbol}{amt}
            </button>
          ))}
          {Number(value) > 0 && (
            <button
              type="button"
              onClick={() => onChange(0)}
              className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all active:scale-95 cursor-pointer ml-auto"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}
