import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] font-medium transition-all active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#E8A0B4] text-[#141416] hover:bg-[#E8A0B4]/90 font-semibold shadow-sm",
        destructive:
          "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 font-semibold",
        outline:
          "border border-white/[0.08] bg-[#1E1E22] text-[#F5F5F7] hover:bg-[#26262C] hover:border-white/15",
        secondary:
          "bg-[#1E1E22] text-[#F5F5F7]/85 hover:bg-[#26262C] hover:text-[#F5F5F7] border border-white/[0.06]",
        ghost:
          "text-[#F5F5F7]/70 hover:bg-white/[0.07] hover:text-[#F5F5F7]",
        link: "text-[#E8A0B4] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5 py-1.5",
        sm: "h-7.5 rounded-lg px-2.5 text-[12px]",
        lg: "h-10 rounded-xl px-5 text-[13.5px] font-semibold",
        pill: "h-8 rounded-full px-3.5 text-[12.5px] font-semibold",
        icon: "h-9 w-9 rounded-lg",
        "icon-circle": "h-8 w-8 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        {...(!asChild ? { type } : {})}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
