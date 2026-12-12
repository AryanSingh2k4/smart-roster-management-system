import { Building2, Lightbulb, UserRound } from "lucide-react";
import type { Conflict } from "@/lib/scheduler/types";
import { CONFLICT_META, SEVERITY_META } from "@/lib/constants";
import { dayLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

export interface ConflictCardProps {
  conflict: Conflict;
  brandProcessName: string | null;
  employeeName: string | null;
}

export function ConflictCard({
  conflict,
  brandProcessName,
  employeeName,
}: ConflictCardProps) {
  const severity = SEVERITY_META[conflict.severity];
  const code = CONFLICT_META[conflict.code];
  const blocking = conflict.severity === "blocking";

  return (
    <article
      className={cn(
        "rounded-xl border border-line bg-surface p-4 shadow-card",
        blocking && "border-l-[3px] border-l-danger",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("size-2 shrink-0 rounded-full", severity.dot)} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
            {code?.label ?? conflict.code}
          </span>
          <span className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[9.5px] text-muted">
            {conflict.code}
          </span>
        </div>
        <span className="whitespace-nowrap text-[11.5px] tabular-nums text-muted">
          {conflict.date ? dayLabel(conflict.date) : "Month-wide"}
        </span>
      </div>

      <p className="mt-2.5 text-[13px] leading-relaxed text-ink">{conflict.message}</p>

      {conflict.detail && (
        <p className="mt-1 text-[12px] leading-relaxed text-muted">{conflict.detail}</p>
      )}

      {(brandProcessName || employeeName) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {brandProcessName && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-canvas px-2 py-1 text-[11px] text-ink-soft">
              <Building2 className="size-3 text-muted" />
              {brandProcessName}
            </span>
          )}
          {employeeName && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-canvas px-2 py-1 text-[11px] text-ink-soft">
              <UserRound className="size-3 text-muted" />
              {employeeName}
            </span>
          )}
        </div>
      )}

      {conflict.suggestion && (
        <div className="mt-3 rounded-lg border border-accent/15 bg-accent-soft/60 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-accent">
            <Lightbulb className="size-3" />
            Suggested resolution
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            {conflict.suggestion}
          </p>
        </div>
      )}
    </article>
  );
}
