"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
    accentColor?: string;
  }
>(({ className, accentColor, checked, style, ...props }, ref) => {
  const isChecked = checked === true;
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      checked={checked}
      style={{
        ...(isChecked && accentColor
          ? { backgroundColor: accentColor, borderColor: accentColor }
          : {}),
        ...style,
      }}
      className={cn(
        "peer h-4 w-4 shrink-0 rounded-[4px] border border-white/25 bg-[#141416] text-[#141416] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:border-transparent data-[state=checked]:bg-[#E8A0B4] data-[state=checked]:text-[#141416] cursor-pointer flex items-center justify-center",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
        <Check className="h-3 w-3" strokeWidth={2.8} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
});
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
