import { CALENDAR_META } from "@/lib/constants";
import { demandFor } from "@/lib/coverage";
import { longDate, weekdayOf, WEEKDAYS } from "@/lib/dates";
import type { CalendarType } from "@/lib/scheduler/types";
import { cn } from "@/lib/utils";

export interface CalendarBrandProcess {
  id: string;
  brandId: string;
  brandName: string;
  processCode: string;
  processName: string;
  calendarType: CalendarType;
  customWeekdays: number[];
  minStaff: number;
  assigneeCount: number;
}

export interface CalendarBrand {
  id: string;
  name: string;
  processes: CalendarBrandProcess[];
}

export interface CalendarHoliday {
  date: string;
  name: string;
  scope: string;
  scopeName: string | null;
}

export interface CalendarException {
  brandProcessId: string;
  date: string;
  isOperating: boolean;
  minStaffOverride: number | null;
  reason: string | null;
}

export interface BrandCalendarGridProps {
  brand: CalendarBrand;
  days: string[];
  holidays: CalendarHoliday[];
  exceptions: CalendarException[];
}

export function BrandCalendarGrid({
  brand,
  days,
  holidays,
  exceptions,
}: BrandCalendarGridProps) {
  const calendarTypes = Array.from(
    new Set(brand.processes.map((process) => process.calendarType)),
  );

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="truncate text-[13px] font-semibold text-ink">{brand.name}</h3>
          <span className="text-[10.5px] text-muted">
            {brand.processes.length} process{brand.processes.length === 1 ? "" : "es"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {calendarTypes.map((type) => (
            <span
              key={type}
              title={CALENDAR_META[type].description}
              className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line"
            >
              {CALENDAR_META[type].short}
            </span>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto px-4 pb-4 pt-3">
        <table className="w-full min-w-max border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-30 w-[208px] min-w-[208px] border-b border-r border-line bg-surface px-2.5 py-1.5 text-left">
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Process
                </span>
              </th>
              {days.map((date) => (
                <th
                  key={date}
                  className="sticky top-0 z-20 w-[30px] min-w-[30px] border-b border-r border-line bg-surface p-0 last:border-r-0"
                >
                  <DayHead date={date} holiday={holidayFor(date, brand.id, holidays)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {brand.processes.map((process) => {
              const cells = days.map((date) => {
                const wd = weekdayOf(date);
                const holiday = holidayFor(date, brand.id, holidays);
                const exception = exceptions.find(
                  (item) =>
                    item.brandProcessId === process.id && item.date === date,
                );
                const demand = demandFor(
                  {
                    id: process.id,
                    brandId: process.brandId,
                    calendarType: process.calendarType,
                    customWeekdays: process.customWeekdays,
                    minStaff: process.minStaff,
                  },
                  date,
                  holidays.map((item) => ({ date: item.date, scope: item.scope })),
                  exceptions.map((item) => ({
                    brandProcessId: item.brandProcessId,
                    date: item.date,
                    isOperating: item.isOperating,
                    minStaffOverride: item.minStaffOverride,
                  })),
                );
                return {
                  date,
                  wd,
                  holiday,
                  exception,
                  operating: demand.operating,
                  required: demand.required,
                };
              });

              const operatingDays = cells.filter((cell) => cell.operating).length;

              return (
                <tr key={process.id} className="group">
                  <td className="sticky left-0 z-10 border-b border-r border-line bg-surface px-2.5 py-1.5 group-hover:bg-canvas/40">
                    <div className="flex items-center gap-2">
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-canvas text-[9px] font-semibold text-ink-soft ring-1 ring-line">
                        {process.processCode}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-medium text-ink">
                          {process.processName}
                        </div>
                        <div className="truncate text-[10px] text-muted">
                          {CALENDAR_META[process.calendarType].short} · {operatingDays} open ·{" "}
                          {process.assigneeCount} assigned
                        </div>
                      </div>
                    </div>
                  </td>

                  {cells.map((cell) => {
                    const weekend = cell.wd === 0 || cell.wd === 6;
                    const title = [
                      `${process.brandName} · ${process.processCode} · ${longDate(cell.date)}`,
                      cell.operating
                        ? `Operating — ${cell.required} required`
                        : "Closed — no demand",
                      cell.holiday ? `Public holiday: ${cell.holiday.name}` : null,
                      cell.exception
                        ? `Calendar exception: ${
                            cell.exception.reason ?? "manual override"
                          }`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <td
                        key={cell.date}
                        title={title}
                        aria-label={title}
                        className={cn(
                          "border-b border-r border-line p-0 last:border-r-0",
                          cell.holiday && "bg-danger-soft/60",
                          !cell.holiday && cell.operating && "bg-success-soft/60",
                          !cell.holiday && !cell.operating && weekend && "bg-canvas",
                          !cell.holiday && !cell.operating && !weekend && "bg-canvas/60",
                          cell.exception && "ring-1 ring-inset ring-accent/40",
                        )}
                      >
                        <div className="relative flex h-7 w-[30px] items-center justify-center">
                          {cell.operating ? (
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                cell.holiday ? "bg-success" : "bg-success/60",
                              )}
                            />
                          ) : (
                            <span
                              className={cn(
                                "text-[10px]",
                                cell.holiday
                                  ? "text-[9px] font-semibold text-danger/80"
                                  : "text-line-strong",
                              )}
                            >
                              {cell.holiday ? "H" : "·"}
                            </span>
                          )}

                          {cell.operating && cell.required > 1 && (
                            <span
                              className={cn(
                                "absolute right-0.5 top-0 text-[8px] font-bold leading-none tabular-nums",
                                cell.holiday ? "text-danger" : "text-success",
                              )}
                            >
                              {cell.required}
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function holidayFor(
  date: string,
  brandId: string,
  holidays: CalendarHoliday[],
): CalendarHoliday | null {
  return (
    holidays.find(
      (holiday) =>
        holiday.date === date &&
        (holiday.scope === "global" || holiday.scope === brandId),
    ) ?? null
  );
}

function DayHead({
  date,
  holiday,
}: {
  date: string;
  holiday: CalendarHoliday | null;
}) {
  const wd = weekdayOf(date);
  const weekend = wd === 0 || wd === 6;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 py-1.5",
        weekend && "bg-canvas/70",
        holiday && "bg-danger-soft/50",
      )}
      title={holiday ? `Public holiday: ${holiday.name}` : WEEKDAYS[wd]}
    >
      <span
        className={cn(
          "text-[8.5px] font-medium uppercase tracking-wide",
          holiday ? "text-danger" : weekend ? "text-muted/70" : "text-muted",
        )}
      >
        {WEEKDAYS[wd].slice(0, 1)}
      </span>
      <span
        className={cn(
          "text-[10.5px] font-semibold tabular-nums",
          holiday ? "text-danger" : weekend ? "text-muted" : "text-ink-soft",
        )}
      >
        {Number(date.slice(8))}
      </span>
    </div>
  );
}
