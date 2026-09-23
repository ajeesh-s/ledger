"use client";

import React from "react";
import { Sparkles, Crown } from "lucide-react";
import { motion } from "framer-motion";

export interface ProBadgeProps {
  size?: "sm" | "md" | "lg";
  variant?: "glowing" | "gold" | "emerald" | "outline";
  showSparkles?: boolean;
  className?: string;
  onClick?: () => void;
}

export function ProBadge({
  size = "md",
  variant = "glowing",
  showSparkles = true,
  className = "",
  onClick,
}: ProBadgeProps) {
  const sizeClasses = {
    sm: "px-2 py-0.5 text-[9px]",
    md: "px-2.5 py-1 text-[10px]",
    lg: "px-3.5 py-1.5 text-xs",
  };

  const variantClasses = {
    glowing: "bg-gradient-to-r from-amber-400 via-emerald-500 to-teal-400 text-slate-950 font-black shadow-md shadow-emerald-500/30 border border-amber-300/60",
    gold: "bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black shadow-sm border border-amber-300",
    emerald: "bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black shadow-sm",
    outline: "bg-amber-400/10 text-amber-500 dark:text-amber-400 border border-amber-400/40 font-bold",
  };

  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full uppercase tracking-wider transition-all select-none ${
        onClick ? "cursor-pointer" : ""
      } ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
    >
      {showSparkles && <Sparkles className="w-3 h-3 animate-spin shrink-0" style={{ animationDuration: "6s" }} />}
      <span>PRO</span>
    </motion.div>
  );
}
