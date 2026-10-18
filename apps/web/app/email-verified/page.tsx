import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailVerifiedContent } from "./EmailVerifiedContent";

export const metadata: Metadata = { title: "Email confirmed" };

export default function EmailVerifiedPage() {
  return (
    <Suspense>
      <EmailVerifiedContent />
    </Suspense>
  );
}
