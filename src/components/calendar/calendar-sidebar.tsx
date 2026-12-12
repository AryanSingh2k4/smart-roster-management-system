import { CalendarDays, Landmark, Layers, Zap } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { dayLabel, longDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { CalendarHoliday } from "@/components/calendar/brand-calendar-grid";

export interface CalendarExceptionRow {
  id: string;
  date: string;
  isOperating: boolean;
  minStaffOverride: number | null;
  reason: string | null;
  brandName: string;
  processCode: string;
  processName: string;
}

export interface CalendarCounts {
  employees: number;
  brands: number;
  pods: number;
  processes: number;
  brandProcesses: number;
  assignments: number;
  approvedLeaves: number;
  pendingLeaves: number;
}

export function CalendarSidebar({
  holidays,
  exceptions,
  counts,
}: {
  holidays: CalendarHoliday[];
  exceptions: CalendarExceptionRow[];
  counts: CalendarCounts;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>At a glance</CardTitle>
            <p className="mt-0.5 text-[12px] text-muted">
              Demand calendars in this workspace
            </p>
          </div>
          <Layers className="size-4 text-muted" />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-2">
            <MiniStat label="Calendars" value={counts.brandProcesses} />
            <MiniStat label="Brands" value={counts.brands} />
            <MiniStat label="People" value={counts.employees} />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Every brand-process carries its own operating calendar and minimum headcount.
            Demand is independent of who is available.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Public holidays</CardTitle>
            <p className="mt-0.5 text-[12px] text-muted">
              {holidays.length === 0
                ? "None this month"
                : `${holidays.length} holiday${holidays.length === 1 ? "" : "s"} this month`}
            </p>
          </div>
          <Landmark className="size-4 text-muted" />
        </CardHeader>
        <CardContent>
          {holidays.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-canvas/40 px-3 py-4 text-center text-[11.5px] text-muted">
              No public holidays in this month. Every calendar runs on its normal weekly
              pattern.
            </p>
          ) : (
            <ul className="space-y-2">
              {holidays.map((holiday) => {
                const global = holiday.scope === "global";
                return (
                  <li
                    key={`${holiday.date}-${holiday.name}`}
                    className="flex items-start gap-2.5 rounded-lg border border-line bg-canvas/40 p-2.5"
                    title={longDate(holiday.date)}
                  >
                    <div className="grid size-8 shrink-0 place-items-center rounded-md bg-surface text-center ring-1 ring-line">
                      <span className="text-[12px] font-semibold leading-none tabular-nums text-ink">
                        {Number(holiday.date.slice(8))}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium leading-snug text-ink">
                        {holiday.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] text-muted">
                          {dayLabel(holiday.date)}
                        </span>
                        <Badge
                          variant={global ? "neutral" : "accent"}
                          className="h-5 px-1.5 text-[10px]"
                        >
                          {global ? "Global" : holiday.scopeName ?? "Brand"}
                        </Badge>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Calendar exceptions</CardTitle>
            <p className="mt-0.5 text-[12px] text-muted">
              {exceptions.length === 0
                ? "None this month"
                : `${exceptions.length} one-off change${exceptions.length === 1 ? "" : "s"}`}
            </p>
          </div>
          <Zap className="size-4 text-muted" />
        </CardHeader>
        <CardContent>
          {exceptions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-canvas/40 px-3 py-4 text-center text-[11.5px] text-muted">
              No calendar exceptions. Each process follows its standard calendar.
            </p>
          ) : (
            <ul className="space-y-2">
              {exceptions.map((exception) => (
                <li
                  key={exception.id}
                  className={cn(
                    "rounded-lg border p-2.5",
                    exception.isOperating
                      ? "border-success/15 bg-success-soft/40"
                      : "border-line bg-canvas/40",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-ink">
                        {exception.brandName} · {exception.processCode}
                      </div>
                      <div className="truncate text-[10.5px] text-muted">
                        {exception.processName}
                      </div>
                    </div>
                    <Badge
                      variant={exception.isOperating ? "success" : "neutral"}
                      dot
                      className="h-5 shrink-0 px-1.5 text-[10px]"
                    >
                      {exception.isOperating ? "Operating" : "Closed"}
                    </Badge>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[10.5px] tabular-nums text-muted">
                    <CalendarDays className="size-3" />
                    {dayLabel(exception.date)}
                  </div>
                  {exception.reason && (
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      {exception.reason}
                    </p>
                  )}
                  {exception.minStaffOverride !== null && (
                    <p className="mt-1 text-[10.5px] font-medium text-ink-soft">
                      Min staff override: {exception.minStaffOverride}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line bg-canvas/50 px-2.5 py-2">
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </div>
      <div className="mt-1 text-[16px] font-semibold leading-none tabular-nums text-ink">
        {value}
      </div>
    </div>
  );
}
