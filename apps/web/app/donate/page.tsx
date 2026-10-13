import type { Metadata } from "next";
import { Suspense } from "react";
import { DonatePageContent } from "./DonatePageContent";

export const metadata: Metadata = {
  title: "Donate",
  description: "Calm Coins is free forever. If it helps you, buy the developer a coffee — securely via PayPal.",
};

export default function DonatePage() {
  return (
    <Suspense>
      <DonatePageContent />
    </Suspense>
  );
}
