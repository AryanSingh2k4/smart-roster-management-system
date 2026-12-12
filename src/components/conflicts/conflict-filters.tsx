"use client";

import { Search, X } from "lucide-react";
import { Input, Select } from "@/components/ui";
import { SEVERITY_META } from "@/lib/constants";
import { dayLabel } from "@/lib/dates";
import type { Severity } from "@/lib/scheduler/types";
import { cn } from "@/lib/utils";

export type SeverityFilter = Severity | "all";

export interface ConflictFiltersProps {
  severity: SeverityFilter;
  onSeverity: (value: SeverityFilter) => void;
  brandId: string;
  onBrandId: (value: string) => void;
  date: string;
  onDate: (value: string) => void;
  query: string;
  onQuery: (value: string) => void;
  brands: { id: string; name: string }[];
  dates: string[];
  counts: Record<Severity, number>;
  total: number;
  shown: number;
  onReset: () => void;
}

export function ConflictFilters({
  severity,
  onSeverity,
  brandId,
  onBrandId,
  date,
  onDate,
  query,
  onQuery,
  brands,
  dates,
  counts,
  total,
  shown,
  onReset,
}: ConflictFiltersProps) {
  const filtered = shown !== total || severity !== "all" || brandId !== "all" || date !== "all" || Boolean(query);

  return (
    <div className="rounded-xl border border-line bg-surface p-3 shadow-card">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip
            active={severity === "all"}
            onClick={() => onSeverity("all")}
            label="All"
            count={total}
            activeClassName="border-ink bg-ink text-white"
          />
          {(["blocking", "warning", "info"] as const).map((value) => {
            const meta = SEVERITY_META[value];
            return (
              <FilterChip
                key={value}
                active={severity === value}
                onClick={() => onSeverity(value)}
                label={meta.label}
                count={counts[value]}
                activeClassName={cn("border", meta.className)}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[168px]">
            <Select
              value={brandId}
              onChange={(event) => onBrandId(event.target.value)}
              aria-label="Filter by brand"
              className="h-8 text-[12px]"
            >
              <option value="all">All brands</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-[150px]">
            <Select
              value={date}
              onChange={(event) => onDate(event.target.value)}
              aria-label="Filter by date"
              className="h-8 text-[12px]"
            >
              <option value="all">All dates</option>
              {dates.map((value) => (
                <option key={value} value={value}>
                  {dayLabel(value)}
                </option>
              ))}
            </Select>
          </div>

          <div className="relative min-w-[170px] flex-1 xl:w-[208px] xl:flex-none">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted"
            />
            <Input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder="Search messages…"
              aria-label="Search conflict messages"
              className="h-8 pl-8 text-[12px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted transition-colors hover:bg-canvas hover:text-ink"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          <span className="whitespace-nowrap text-[11.5px] tabular-nums text-muted">
            <span className="font-medium text-ink-soft">{shown}</span> of {total} issues
          </span>

          {filtered && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              <X className="size-3" /> Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
  activeClassName,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  activeClassName: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors",
        active
          ? activeClassName
          : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
      )}
    >
      {label}
      <span
        className={cn(
          "min-w-[16px] rounded-full px-1 text-center text-[10px] tabular-nums",
          active ? "bg-black/10" : "bg-canvas",
        )}
      >
        {count}
      </span>
    </button>
  );
}
