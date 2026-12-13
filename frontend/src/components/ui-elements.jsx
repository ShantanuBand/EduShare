import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Loader2, ChevronDown } from "lucide-react";

export const Button = forwardRef(
  (
    {
      className,
      variant = "default",
      size = "default",
      isLoading,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#539BF5] focus-visible:ring-offset-1 focus-visible:ring-offset-[#1C2128] disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          {
            "bg-[#347D39] hover:bg-[#3FB950] text-white border border-[#46954A]/60":
              variant === "default",
            "bg-[#539BF5] hover:bg-[#6CB6FF] text-[#1C2128] font-semibold border border-[#539BF5]":
              variant === "primary",
            "bg-[#E5534B]/15 text-[#F47067] hover:bg-[#E5534B] hover:text-white border border-[#E5534B]/40":
              variant === "destructive",
            "border border-[#444C56] bg-[#2D333B] text-[#ADBAC7] hover:bg-[#373E47] hover:border-[#768390] hover:text-[#CDD9E5]":
              variant === "outline",
            "bg-[#2D333B] text-[#ADBAC7] hover:bg-[#373E47] border border-[#444C56]":
              variant === "secondary",
            "text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5]":
              variant === "ghost",
            "h-9 px-3.5 py-1.5 text-sm": size === "default",
            "h-8 px-3 text-xs": size === "sm",
            "h-11 px-6 text-sm font-semibold": size === "lg",
            "h-9 w-9": size === "icon",
          },
          className,
        )}
        {...props}
      >
        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";

export const Input = forwardRef(({ className, type, icon, ...props }, ref) => {
  return (
    <div className="relative flex items-center w-full">
      {icon && (
        <div className="absolute left-3 text-[#768390] pointer-events-none">
          {icon}
        </div>
      )}
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-[#444C56] bg-[#1C2128] px-3 py-2 text-sm text-[#ADBAC7] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#768390] focus-visible:outline-none focus-visible:border-[#539BF5] focus-visible:ring-2 focus-visible:ring-[#539BF5]/25 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150",
          icon && "pl-9",
          className,
        )}
        ref={ref}
        {...props}
      />
    </div>
  );
});
Input.displayName = "Input";

export const Label = forwardRef(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-xs font-semibold leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-[#ADBAC7]",
      className,
    )}
    {...props}
  />
));
Label.displayName = "Label";

export const Card = ({ className, ...props }) => (
  <div
    className={cn(
      "rounded-lg border border-[#444C56] bg-[#22272E] text-[#ADBAC7] overflow-hidden",
      className,
    )}
    {...props}
  />
);

export const Badge = ({ className, variant = "default", ...props }) => (
  <div
    className={cn(
      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
      {
        "border-[#539BF5]/30 bg-[#539BF5]/15 text-[#539BF5]":
          variant === "default",
        "border-[#444C56] bg-[#2D333B] text-[#ADBAC7]":
          variant === "secondary",
        "border-[#444C56] text-[#ADBAC7] bg-transparent": variant === "outline",
        "border-[#E5534B]/30 bg-[#E5534B]/15 text-[#F47067]":
          variant === "destructive",
        "border-[#3FB950]/30 bg-[#3FB950]/15 text-[#3FB950]":
          variant === "success",
      },
      className,
    )}
    {...props}
  />
);

export const Select = forwardRef(({ className, children, ...props }, ref) => {
  return (
    <div className="relative w-full">
      <select
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-md border border-[#444C56] bg-[#1C2128] px-3 pr-8 py-2 text-sm text-[#ADBAC7] placeholder:text-[#768390] focus:outline-none focus:border-[#539BF5] focus:ring-2 focus:ring-[#539BF5]/25 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150 appearance-none cursor-pointer",
          className,
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="w-4 h-4 text-[#768390] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
});
Select.displayName = "Select";
