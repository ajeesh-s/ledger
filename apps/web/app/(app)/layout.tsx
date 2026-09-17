// apps/web/app/(app)/layout.tsx
import type { Metadata } from "next";
import { AppShellNavigation } from "@/components/AppShellNavigation";
import { CurrencyProvider } from "@/lib/currency-context";

export const metadata: Metadata = {
  title: { template: "%s | Ledger", default: "Ledger" },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <CurrencyProvider>
      <AppShellNavigation>{children}</AppShellNavigation>
    </CurrencyProvider>
  );
}
