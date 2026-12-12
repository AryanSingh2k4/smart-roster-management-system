"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleCheck, SearchX } from "lucide-react";
import type { Conflict, PlanStats, Severity } from "@/lib/scheduler/types";
import { CONFLICT_META, SEVERITY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { ConflictSummary } from "@/components/conflicts/conflict-summary";
import { ConflictFilters, type SeverityFilter } from "@/components/conflicts/conflict-filters";
import { ConflictCard } from "@/components/conflicts/conflict-card";
import { ConflictExplainer } from "@/components/conflicts/conflict-explainer";

export interface ConflictBrandProcess {
  id: string;
  brandId: string;
  brandName: string;
  processCode: string;
  processName: string;
}

export interface ConflictEmployee {
  id: string;
  name: string;
}

export interface ConflictCentreProps {
  month: string;
  conflicts: Conflict[];
  stats: PlanStats;
  brandProcesses: ConflictBrandProcess[];
  employees: ConflictEmployee[];
}

const SEVERITIES: Severity[] = ["blocking", "warning", "info"];

export function ConflictCentre({
  month,
  conflicts,
  stats,
  brandProcesses,
  employees,
}: ConflictCentreProps) {
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [brandId, setBrandId] = useState("all");
  const [date, setDate] = useState("all");
  const [query, setQuery] = useState("");

  const brandProcessById = useMemo(
    () => new Map(brandProcesses.map((bp) => [bp.id, bp])),
    [brandProcesses],
  );
  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );

  const counts = useMemo<Record<Severity, number>>(() => {
    const next: Record<Severity, number> = { blocking: 0, warning: 0, info: 0 };
    for (const conflict of conflicts) next[conflict.severity] += 1;
    return next;
  }, [conflicts]);

  const brands = useMemo(() => {
    const map = new Map<string, string>();
    for (const conflict of conflicts) {
      if (!conflict.brandProcessId) continue;
      const bp = brandProcessById.get(conflict.brandProcessId);
      if (bp) map.set(bp.brandId, bp.brandName);
    }
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [conflicts, brandProcessById]);

  const dates = useMemo(() => {
    const unique = new Set<string>();
    for (const conflict of conflicts) {
      if (conflict.date) unique.add(conflict.date);
    }
    return Array.from(unique).sort();
  }, [conflicts]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return conflicts.filter((conflict) => {
      if (severity !== "all" && conflict.severity !== severity) return false;

      const bp = conflict.brandProcessId
        ? brandProcessById.get(conflict.brandProcessId)
        : undefined;
      if (brandId !== "all" && bp?.brandId !== brandId) return false;
      if (date !== "all" && conflict.date !== date) return false;

      if (term) {
        const employee = conflict.employeeId
          ? employeeById.get(conflict.employeeId)
          : undefined;
        const haystack = [
          conflict.message,
          conflict.detail,
          conflict.suggestion,
          CONFLICT_META[conflict.code]?.label,
          bp ? `${bp.brandName} ${bp.processCode} ${bp.processName}` : null,
          employee?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });
  }, [conflicts, severity, brandId, date, query, brandProcessById, employeeById]);

  const groups = useMemo(
    () =>
      SEVERITIES.map((value) => ({
        severity: value,
        items: filtered
          .filter((conflict) => conflict.severity === value)
          .sort((a, b) => {
            const dateCompare = (a.date ?? "9999").localeCompare(b.date ?? "9999");
            return dateCompare !== 0 ? dateCompare : a.id.localeCompare(b.id);
          }),
      })).filter((group) => group.items.length > 0),
    [filtered],
  );

  const reset = () => {
    setSeverity("all");
    setBrandId("all");
    setDate("all");
    setQuery("");
  };

  return (
    <div className="space-y-4">
      <ConflictSummary
        counts={counts}
        coverageRate={stats.coverageRate}
        coveredSlots={stats.coveredSlots}
        operatingSlots={stats.operatingSlots}
      />

      <ConflictFilters
        severity={severity}
        onSeverity={setSeverity}
        brandId={brandId}
        onBrandId={setBrandId}
        date={date}
        onDate={setDate}
        query={query}
        onQuery={setQuery}
        brands={brands}
        dates={dates}
        counts={counts}
        total={conflicts.length}
        shown={filtered.length}
        onReset={reset}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {conflicts.length === 0 ? (
            <CleanState month={month} />
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface px-6 py-14 text-center shadow-card">
              <div className="mx-auto grid size-10 place-items-center rounded-lg bg-canvas text-muted ring-1 ring-line">
                <SearchX className="size-5" />
              </div>
              <h3 className="mt-3 text-[14px] font-semibold text-ink">
                No issues match these filters
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">
                Try a different severity, brand, date or search term to see the remaining
                conflicts.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={reset}>
                Clear filters
              </Button>
            </div>
          ) : (
            groups.map((group) => {
              const meta = SEVERITY_META[group.severity];
              return (
                <section key={group.severity} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={cn("size-2 rounded-full", meta.dot)} />
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
                      {meta.label}
                    </h2>
                    <span className="rounded-full bg-canvas px-1.5 text-[10.5px] tabular-nums text-muted">
                      {group.items.length}
                    </span>
                    <span className="ml-1 h-px flex-1 bg-line" />
                  </div>

                  {group.items.map((conflict) => {
                    const bp = conflict.brandProcessId
                      ? brandProcessById.get(conflict.brandProcessId)
                      : undefined;
                    const employee = conflict.employeeId
                      ? employeeById.get(conflict.employeeId)
                      : undefined;
                    return (
                      <ConflictCard
                        key={conflict.id}
                        conflict={conflict}
                        brandProcessName={
                          bp ? `${bp.brandName} · ${bp.processCode}` : null
                        }
                        employeeName={employee?.name ?? null}
                      />
                    );
                  })}
                </section>
              );
            })
          )}
        </div>

        <div className="xl:sticky xl:top-4 xl:self-start">
          <ConflictExplainer month={month} infoCount={counts.info} />
        </div>
      </div>
    </div>
  );
}

function CleanState({ month }: { month: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-success/20 bg-success-soft/40 px-6 py-14 text-center shadow-card">
      <div className="grid size-12 place-items-center rounded-full bg-surface text-success ring-1 ring-success/20">
        <CircleCheck className="size-6" />
      </div>
      <h2 className="mt-4 text-[16px] font-semibold tracking-tight text-ink">
        No conflicts — this roster is ready to publish
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">
        Every operating requirement is covered by an available employee, and no labour rules
        are broken.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Link
          href={`/roster?month=${month}`}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink shadow-xs transition-colors hover:bg-canvas/70"
        >
          <CheckCircle2 className="size-3.5 text-success" />
          Review the roster
        </Link>
        <Link
          href={`/calendar?month=${month}`}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-accent hover:bg-accent-soft"
        >
          Check operating calendars
        </Link>
      </div>
    </div>
  );
}
