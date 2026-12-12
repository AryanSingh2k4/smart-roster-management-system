"use client";

import { WEEKDAYS } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function WeekdayChips({
  value,
  onChange,
  disabled = false,
  label = "Preferred off weekdays",
}: {
  value: number[];
  onChange: (weekdays: number[]) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {WEEKDAYS.map((day, index) => {
        const active = value.includes(index);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => {
              const next = active
                ? value.filter((d) => d !== index)
                : [...value, index].sort((a, b) => a - b);
              onChange(next);
            }}
            className={cn(
              "focus-ring inline-flex h-8 min-w-11 items-center justify-center rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              active
                ? "border-accent/30 bg-accent-soft text-accent ring-1 ring-inset ring-accent/15"
                : "border-line bg-surface text-muted hover:bg-canvas hover:text-ink-soft",
            )}
          >
            {day}
          </button>
        );
      })}
    </div>
  );
}
