import * as React from "react";

import { cn } from "@/lib/utils";

export interface TooltipProps {
  label: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom";
}

export function Tooltip({ label, children, side = "top" }: TooltipProps) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] font-medium leading-4 text-white opacity-0 shadow-raised transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
        )}
      >
        {label}
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-1/2 size-1.5 -translate-x-1/2 rotate-45 bg-ink",
            side === "top" ? "top-full -mt-[3px]" : "bottom-full -mb-[3px]",
          )}
        />
      </span>
    </span>
  );
}
