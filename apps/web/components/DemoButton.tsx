"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PlayCircle } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { startDemo } from "@/lib/demo";
import { toast } from "@/lib/toast";

/** "Try the demo" — signs the visitor into a throwaway account with sample data and opens the dashboard. */
export function DemoButton({ children = "Try the demo", ...props }: Omit<ButtonProps, "onClick" | "asChild">) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const onClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await startDemo();
      router.push("/dashboard");
      // Keep the loading state until the dashboard replaces this page.
    } catch (err) {
      setLoading(false);
      const message = err instanceof Error && err.message && !/^HTTP \d/.test(err.message) ? err.message : "Please try again in a moment.";
      toast.error("We couldn't start the demo", message);
    }
  };

  return (
    <Button type="button" {...props} onClick={onClick} disabled={loading || props.disabled} aria-busy={loading}>
      {loading ? <Loader2 className="animate-spin" /> : <PlayCircle />}
      {loading ? "Setting up your demo…" : children}
    </Button>
  );
}
