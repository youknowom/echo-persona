import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#E8A0B4]/20 text-[#E8A0B4]",
        secondary:
          "border-white/[0.08] bg-[#1E1E22] text-[#F5F5F7]/75",
        destructive:
          "border-red-500/30 bg-red-500/15 text-red-400",
        success:
          "border-[#34C77B]/30 bg-[#34C77B]/15 text-[#34C77B]",
        outline:
          "border-white/[0.12] bg-transparent text-[#F5F5F7]/80",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
