"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, monthLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function MonthPicker({
  month,
  className,
}: {
  month: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const go = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", next);
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div
      className={cn(
        "inline-flex h-9 items-center rounded-lg border border-line bg-surface shadow-card",
        className,
      )}
    >
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => go(addMonths(month, -1))}
        className="grid h-full w-9 place-items-center rounded-l-lg text-muted transition-colors hover:bg-canvas hover:text-ink"
      >
        <ChevronLeft className="size-4" />
      </button>

      <div className="relative flex h-full min-w-[128px] items-center justify-center border-x border-line px-3">
        <span className="text-[13px] font-medium tabular-nums">{monthLabel(month)}</span>
        <input
          type="month"
          value={month}
          aria-label="Select month"
          onChange={(e) => e.target.value && go(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </div>

      <button
        type="button"
        aria-label="Next month"
        onClick={() => go(addMonths(month, 1))}
        className="grid h-full w-9 place-items-center rounded-r-lg text-muted transition-colors hover:bg-canvas hover:text-ink"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
