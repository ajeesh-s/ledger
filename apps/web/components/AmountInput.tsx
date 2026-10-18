"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/lib/currency-context";
import { currencyExponent } from "@ledger/core";

export interface AmountInputProps {
  value: number | string;
  onChange: (val: number | string) => void;
  currencySymbol?: string | undefined;
  quickPills?: boolean | undefined;
  placeholder?: string | undefined;
  label?: string | undefined;
  /** `xl` is the large, centred amount used at the top of transaction forms. */
  size?: "sm" | "md" | "lg" | "xs" | "xl" | undefined;
  className?: string | undefined;
  /** Shows the "*" marker next to the label (validation is done by the form, not the browser). */
  required?: boolean | undefined;
  /** @deprecated Kept for compatibility; validate with checkAmount instead. */
  min?: number | undefined;
  /** ISO currency the amount is in — drives the placeholder and quick-pill rounding. Defaults to the user's currency. */
  currency?: string | undefined;
  /** Inline error shown under the field (also sets aria-invalid). */
  error?: React.ReactNode | undefined;
  /** Mark the field invalid without rendering a message here (e.g. when the form shows it elsewhere). */
  invalid?: boolean | undefined;
  id?: string | undefined;
  autoFocus?: boolean | undefined;
  /** Text colour for the value (e.g. "text-positive" for income). */
  toneClassName?: string | undefined;
  onKeyDown?: ((e: React.KeyboardEvent<HTMLInputElement>) => void) | undefined;
  "aria-label"?: string | undefined;
}

export const AmountInput = React.forwardRef<HTMLInputElement, AmountInputProps>(function AmountInput(
  {
    value,
    onChange,
    currencySymbol,
    quickPills = false,
    placeholder: placeholderProp,
    label,
    size = "md",
    className,
    required,
    currency: currencyProp,
    error,
    invalid,
    id,
    autoFocus,
    toneClassName,
    onKeyDown,
    "aria-label": ariaLabel,
  },
  ref
) {
  const { symbol: contextSymbol, currency: contextCurrency } = useCurrency();
  const activeSymbol = currencySymbol || contextSymbol || "$";
  const autoId = React.useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const isInvalid = invalid ?? !!error;

  let exponent = 2;
  try {
    exponent = currencyExponent(currencyProp || contextCurrency || "GBP");
  } catch {
    /* unknown code — keep 2 decimals */
  }
  const placeholder = placeholderProp ?? (exponent > 0 ? `0.${"0".repeat(exponent)}` : "0");

  const handleQuickAdd = (addAmount: number) => {
    const current = Number(value) || 0;
    const factor = 10 ** exponent;
    const nextVal = Math.round((current + addAmount) * factor) / factor;
    onChange(nextVal);
  };

  const formattedDisplay = value === "" || value === null || value === undefined ? "" : value.toString();
  const isXl = size === "xl";

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="flex items-center gap-1 text-[13px] font-medium text-fg">
          <span>{label}</span>
          {required && (
            <span aria-hidden className="text-fg-3">
              *
            </span>
          )}
        </label>
      )}

      <div
        className={cn(
          "relative flex items-center",
          isXl &&
            "justify-center rounded-2xl border border-line bg-surface-2/60 px-4 py-4 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15",
          isXl && isInvalid && "border-negative focus-within:border-negative focus-within:ring-negative/15"
        )}
      >
        <span
          className={cn(
            "pointer-events-none select-none font-medium text-fg-3",
            isXl ? "mr-1 text-3xl" : "absolute left-3.5 text-sm",
            size === "xs" && "left-2.5 text-xs"
          )}
        >
          {activeSymbol}
        </span>
        <input
          ref={ref}
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={formattedDisplay}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-invalid={isInvalid}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => e.target.select()}
          onKeyDown={onKeyDown}
          aria-label={ariaLabel || label || "Amount"}
          className={cn(
            "num w-full text-fg placeholder:text-fg-3 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
            isXl
              ? "w-auto min-w-0 max-w-[12ch] bg-transparent text-center text-[40px] font-semibold leading-none tracking-tight"
              : "rounded-xl border border-line bg-surface pr-3.5 font-medium shadow-card transition-[border-color,box-shadow] hover:border-line-strong focus:border-accent focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-negative aria-[invalid=true]:focus:ring-negative/15",
            size === "xs" && "h-8 pl-6 pr-2 text-xs",
            size === "sm" && "h-9 pl-7 text-sm",
            size === "md" && "h-10 pl-8 text-sm",
            size === "lg" && "h-12 pl-9 text-lg",
            toneClassName,
            className
          )}
          style={isXl ? { width: `${Math.max(4, formattedDisplay.length || placeholder.length) + 0.5}ch` } : undefined}
        />
      </div>

      {error ? (
        <p id={errorId} className={cn("text-xs text-negative", isXl && "text-center")}>
          {error}
        </p>
      ) : null}

      {quickPills && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {[5, 10, 20, 50, 100].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleQuickAdd(amt)}
              className="num h-7 rounded-full border border-line bg-surface px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg"
            >
              +{activeSymbol}
              {amt}
            </button>
          ))}
          {Number(value) > 0 && (
            <button
              type="button"
              onClick={() => onChange(0)}
              className="ml-auto h-7 rounded-full px-2.5 text-xs font-medium text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
});
