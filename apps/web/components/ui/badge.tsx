import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary-subtle text-primary-subtle-fg",
        secondary: "bg-surface-2 text-fg-2",
        outline: "border border-line text-fg-2",
        positive: "bg-positive-subtle text-positive",
        destructive: "bg-negative-subtle text-negative",
        warning: "bg-warning-subtle text-warning",
        info: "bg-info-subtle text-info",
        gold: "bg-gold-subtle text-gold-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
