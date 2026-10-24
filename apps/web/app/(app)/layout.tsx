// apps/web/app/(app)/layout.tsx
import type { Metadata } from "next";
import { AppShellNavigation } from "@/components/AppShellNavigation";
import { InstallAppPrompt } from "@/components/InstallAppPrompt";
import { CurrencyProvider } from "@/lib/currency-context";

export const metadata: Metadata = {
  title: { template: "%s · Calm Coins", default: "Calm Coins" },
  // Private, signed-in pages — never in search results.
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <CurrencyProvider>
      <AppShellNavigation>{children}</AppShellNavigation>
      <InstallAppPrompt />
    </CurrencyProvider>
  );
}
