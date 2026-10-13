"use client";

import { useTheme, type Theme } from "@/lib/theme-context";
import { Sun, Moon, Laptop } from "lucide-react";
import { SegmentedControl } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

export function ThemeToggle({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  if (compact) {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    return (
      <button
        type="button"
        onClick={() => setTheme(next)}
        className={cn(
          "grid size-9 place-items-center rounded-xl text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg",
          className
        )}
        title={`Switch to ${next} mode`}
        aria-label={`Switch to ${next} mode`}
      >
        {resolvedTheme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
      </button>
    );
  }

  return (
    <SegmentedControl<Theme>
      value={theme}
      onChange={setTheme}
      layoutId="theme-toggle"
      className={className}
      options={[
        { value: "light", label: "Light", icon: Sun },
        { value: "dark", label: "Dark", icon: Moon },
        { value: "system", label: "System", icon: Laptop },
      ]}
    />
  );
}
