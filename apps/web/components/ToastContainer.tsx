"use client";

import React, { useEffect, useState } from "react";
import { toast, type ToastOptions } from "@/lib/toast";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ActiveToast extends ToastOptions {
  id: string;
}

const toneFor = (color: ToastOptions["color"]) => {
  switch (color) {
    case "red":
      return { Icon: AlertCircle, cls: "text-negative" };
    case "amber":
      return { Icon: AlertCircle, cls: "text-warning" };
    case "blue":
    case "gray":
      return { Icon: Info, cls: "text-info" };
    default:
      return { Icon: CheckCircle2, cls: "text-positive" };
  }
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);

  useEffect(() => {
    return toast.subscribe((options) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev.slice(-2), { ...options, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    });
  }, []);

  const removeToast = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[100] flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end lg:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const { Icon, cls } = toneFor(t.color);
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 pr-2.5 text-fg shadow-overlay"
            >
              <Icon className={cn("mt-0.5 size-5 shrink-0", cls)} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-snug">{t.title}</p>
                {t.message && <p className="mt-0.5 text-[13px] text-fg-2">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="shrink-0 rounded-md p-1 text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
                aria-label="Dismiss"
              >
                <X className="size-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
