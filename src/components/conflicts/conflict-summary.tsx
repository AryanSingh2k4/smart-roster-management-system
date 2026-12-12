import { cn, formatPercent } from "@/lib/utils";
import { SEVERITY_META } from "@/lib/constants";
import type { Severity } from "@/lib/scheduler/types";

export interface ConflictSummaryProps {
  counts: Record<Severity, number>;
  coverageRate: number;
  coveredSlots: number;
  operatingSlots: number;
}

const SEVERITY_HINT: Record<Severity, string> = {
  blocking: "Must resolve before publishing",
  warning: "Review and adjust where possible",
  info: "Logged trade-offs and notes",
};

export function ConflictSummary({
  counts,
  coverageRate,
  coveredSlots,
  operatingSlots,
}: ConflictSummaryProps) {
  return (
    <div className="grid overflow-hidden rounded-xl border border-line bg-surface shadow-card sm:grid-cols-2 lg:grid-cols-5">
      {(["blocking", "warning", "info"] as const).map((severity) => {
        const meta = SEVERITY_META[severity];
        return (
          <div
            key={severity}
            className="border-b border-line px-4 py-3.5 last:border-b-0 sm:border-r sm:last:border-r-0 lg:border-b-0"
          >
            <div className="flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full", meta.dot)} />
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                {meta.label}
              </span>
            </div>
            <div
              className={cn(
                "mt-1.5 text-[21px] font-semibold leading-none tabular-nums",
                severity === "blocking" && "text-danger",
                severity === "warning" && "text-warning",
                severity === "info" && "text-info",
              )}
            >
              {counts[severity]}
            </div>
            <div className="mt-1.5 text-[10.5px] leading-snug text-muted">
              {SEVERITY_HINT[severity]}
            </div>
          </div>
        );
      })}

      <div className="border-b border-line px-4 py-3.5 sm:border-r lg:border-b-0">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Coverage
        </div>
        <div
          className={cn(
            "mt-1.5 text-[21px] font-semibold leading-none tabular-nums",
            counts.blocking > 0 ? "text-danger" : "text-success",
          )}
        >
          {formatPercent(coverageRate, 1)}
        </div>
        <div className="mt-1.5 text-[10.5px] leading-snug text-muted">
          Operating demand satisfied
        </div>
      </div>

      <div className="px-4 py-3.5">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Requirements covered
        </div>
        <div className="mt-1.5 text-[21px] font-semibold leading-none tabular-nums text-ink">
          {coveredSlots}
          <span className="text-[13px] font-medium text-line-strong"> / {operatingSlots}</span>
        </div>
        <div className="mt-1.5 text-[10.5px] leading-snug text-muted">
          Person-days of demand
        </div>
      </div>
    </div>
  );
}
