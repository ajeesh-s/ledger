"use client";

import { useTheme, type Theme } from "@/lib/theme-context";
import { motion } from "framer-motion";
import { Sun, Moon, Laptop } from "lucide-react";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const options: { value: Theme; label: string; icon: any }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Laptop },
  ];

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        className="w-9 h-9 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text-primary)] hover:scale-105 active:scale-95 transition-all shadow-xs cursor-pointer"
        title={`Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} mode`}
        aria-label="Toggle theme"
      >
        {resolvedTheme === "dark" ? (
          <Sun className="w-4 h-4 text-[var(--color-secondary)]" />
        ) : (
          <Moon className="w-4 h-4 text-[var(--color-text-primary)]" />
        )}
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 p-1 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-xl">
      {options.map((opt) => {
        const isActive = theme === opt.value;
        const IconComp = opt.icon;

        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            className={`relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
              isActive
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            {isActive && (
              <motion.div
                layoutId="themePill"
                className="absolute inset-0 bg-[var(--color-surface)] rounded-lg shadow-xs z-0"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
              />
            )}
            <IconComp className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
