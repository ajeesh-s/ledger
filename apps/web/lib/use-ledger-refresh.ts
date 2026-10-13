"use client";

import { useEffect, useRef } from "react";

/** Fired by QuickLogModal (and anything else that changes ledger data). */
export const LEDGER_CHANGED_EVENT = "ledger:transaction-logged";

/** Re-run `onChange` whenever ledger data changes elsewhere in the app (e.g. Quick Log). */
export function useLedgerRefresh(onChange: () => void) {
  const ref = useRef(onChange);
  useEffect(() => {
    ref.current = onChange;
  });
  useEffect(() => {
    const handler = () => ref.current();
    window.addEventListener(LEDGER_CHANGED_EVENT, handler);
    return () => window.removeEventListener(LEDGER_CHANGED_EVENT, handler);
  }, []);
}
