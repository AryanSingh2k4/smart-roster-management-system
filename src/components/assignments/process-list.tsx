"use client";

import { Search } from "lucide-react";
import type { BrandProcessRow } from "@/lib/data";
import { PROCESS_TINT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Badge, Card, CardHeader, CardTitle, Input } from "@/components/ui";

export function ProcessList({
  brandProcesses,
  totalCount,
  counts,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  processFilter,
  onProcessFilterChange,
  processCodes,
}: {
  brandProcesses: BrandProcessRow[];
  totalCount: number;
  counts: Record<string, number>;
  selectedId: string;
  onSelect: (id: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  processFilter: string;
  onProcessFilterChange: (value: string) => void;
  processCodes: string[];
}) {
  return (
    <Card className="self-start overflow-hidden lg:sticky lg:top-20">
      <CardHeader className="pb-3">
        <div>
          <CardTitle>Brand processes</CardTitle>
          <p className="mt-0.5 text-[12.5px] text-muted">
            {brandProcesses.length} of {totalCount} shown
          </p>
        </div>
        <Badge variant="neutral">{totalCount}</Badge>
      </CardHeader>

      <div className="space-y-2 px-4 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search brand or process…"
            aria-label="Search brand-processes"
            className="h-8 pl-8 text-[12.5px]"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by process code"
          className="flex flex-wrap gap-1"
        >
          <button
            type="button"
            aria-pressed={processFilter === ""}
            onClick={() => onProcessFilterChange("")}
            className={cn(
              "focus-ring rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors",
              processFilter === ""
                ? "bg-primary text-white"
                : "bg-canvas text-muted hover:text-ink-soft",
            )}
          >
            All
          </button>
          {processCodes.map((code) => {
            const active = processFilter === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => onProcessFilterChange(code)}
                className={cn(
                  "focus-ring rounded-full px-2.5 py-1 text-[10.5px] font-semibold ring-1 ring-inset transition-colors",
                  active
                    ? PROCESS_TINT[code] ?? "bg-accent-soft text-accent ring-accent/15"
                    : "bg-surface text-muted ring-line hover:bg-canvas hover:text-ink-soft",
                )}
              >
                {code}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-line">
        {brandProcesses.length === 0 ? (
          <div className="px-4 py-10 text-center text-[12px] text-muted">
            No brand-processes match these filters.
          </div>
        ) : (
          <ul className="max-h-[calc(100dvh-350px)] overflow-y-auto p-1.5">
            {brandProcesses.map((process) => {
              const assigned = counts[process.id] ?? 0;
              const active = process.id === selectedId;
              const warning = assigned === 0 || assigned < process.minStaff;
              return (
                <li key={process.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelect(process.id)}
                    className={cn(
                      "focus-ring w-full rounded-lg px-2.5 py-2 text-left transition-colors",
                      active
                        ? "bg-accent-soft ring-1 ring-inset ring-accent/15"
                        : "hover:bg-canvas/70",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          "mt-0.5 inline-flex h-6 shrink-0 items-center rounded-md px-2 text-[10.5px] font-bold ring-1 ring-inset",
                          PROCESS_TINT[process.processCode] ??
                            "bg-canvas text-ink-soft ring-line",
                        )}
                      >
                        {process.processCode}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[12.5px] font-medium text-ink">
                            {process.brandName}
                          </span>
                          <Badge
                            variant={warning ? "warning" : "success"}
                            className="h-5 shrink-0 px-1.5 text-[10px]"
                          >
                            {assigned} assigned
                          </Badge>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] text-muted">
                          <span className="truncate">
                            {process.processName}
                          </span>
                          <span className="text-line-strong">·</span>
                          <span>
                            needs{" "}
                            <span className="tabular-nums">
                              {process.minStaff}
                            </span>
                          </span>
                          {warning && (
                            <>
                              <span className="text-line-strong">·</span>
                              <span className="text-warning">under-covered</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
