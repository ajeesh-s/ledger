"use client";

import { useMemo, useRef, useSyncExternalStore } from "react";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { track } from "@/lib/analytics";
import { CURRENCY_LABELS, TOOL_CURRENCIES, type ToolCurrency } from "../_lib/money";

/** Amount input with a currency symbol prefix (same look as the Debts page). */
export function MoneyInput({
  id,
  symbol,
  value,
  onChange,
  placeholder = "0",
  invalid = false,
  describedBy,
}: {
  id: string;
  symbol: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string | undefined;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-fg-3" aria-hidden>
        {symbol}
      </span>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        className={symbol.length > 1 ? "num pl-11" : "num pl-8"}
      />
    </div>
  );
}

export function CurrencySelect({ value, onChange, id }: { value: ToolCurrency; onChange: (c: ToolCurrency) => void; id: string }) {
  return (
    <Field label="Currency" htmlFor={id} hint="Only changes formatting.">
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value as ToolCurrency)}>
        {TOOL_CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {CURRENCY_LABELS[c]}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

/** Sends one "tool_used" event (tool name only — never any numbers) the first time it's called. */
export function useTrackToolOnce(tool: string) {
  const sent = useRef(false);
  return () => {
    if (sent.current) return;
    sent.current = true;
    track("tool_used", tool);
  };
}

const noopSubscribe = () => () => {};
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Today's local date, or null during server render / hydration (dates depend on the visitor's clock). */
export function useToday(): Date | null {
  const key = useSyncExternalStore(noopSubscribe, todayKey, () => null);
  return useMemo(() => {
    if (!key) return null;
    const [y, m, d] = key.split("-").map(Number) as [number, number, number];
    return new Date(y, m, d);
  }, [key]);
}
