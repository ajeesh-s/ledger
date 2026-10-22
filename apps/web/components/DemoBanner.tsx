"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FlaskConical, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

/**
 * Slim notice shown to "Try the demo" visitors, with a way out to a real account.
 * `onLeaving` runs just before signing out, so the shell can skip its "signed out → /login" redirect.
 */
export function DemoBanner({ className, onLeaving }: { className?: string; onLeaving?: () => void }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const createAccount = async () => {
    setLeaving(true);
    onLeaving?.();
    try {
      await authClient.signOut();
    } catch {}
    try {
      localStorage.removeItem("ledger_user_email");
    } catch {}
    router.push("/signup");
  };

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-3 rounded-card border border-gold/40 bg-gold-subtle px-4 py-3 text-sm text-fg sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <p className="flex items-start gap-2.5">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-gold-fg" aria-hidden />
        <span>
          You&apos;re exploring a demo with sample data — it&apos;s deleted after 24 hours.
        </span>
      </p>
      <Button size="sm" onClick={createAccount} disabled={leaving} className="shrink-0 self-start sm:self-auto">
        {leaving ? <Loader2 className="animate-spin" /> : null}
        Create my free account
        {!leaving && <ArrowRight />}
      </Button>
    </div>
  );
}
