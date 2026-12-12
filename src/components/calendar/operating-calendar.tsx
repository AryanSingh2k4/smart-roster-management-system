import { ArrowLeftRight } from "lucide-react";
import {
  BrandCalendarGrid,
  type CalendarBrand,
  type CalendarException,
  type CalendarHoliday,
} from "@/components/calendar/brand-calendar-grid";
import {
  CalendarSidebar,
  type CalendarCounts,
  type CalendarExceptionRow,
} from "@/components/calendar/calendar-sidebar";
import { cn } from "@/lib/utils";

export interface OperatingCalendarProps {
  days: string[];
  brands: CalendarBrand[];
  holidays: CalendarHoliday[];
  exceptions: CalendarException[];
  exceptionRows: CalendarExceptionRow[];
  counts: CalendarCounts;
}

const LEGEND = [
  {
    label: "Operating",
    hint: "Demand generated",
    swatch: "bg-success-soft ring-1 ring-inset ring-success/25",
  },
  {
    label: "Closed",
    hint: "No demand",
    swatch: "bg-canvas/70 ring-1 ring-inset ring-line",
  },
  {
    label: "Public holiday",
    hint: "Holiday tint",
    swatch: "bg-danger-soft ring-1 ring-inset ring-danger/20",
  },
  {
    label: "Weekend",
    hint: "Header tint",
    swatch: "bg-canvas ring-1 ring-inset ring-line-strong",
  },
] as const;

export function OperatingCalendar({
  days,
  brands,
  holidays,
  exceptions,
  exceptionRows,
  counts,
}: OperatingCalendarProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {LEGEND.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-[3px]", item.swatch)} />
              <span className="text-[11.5px] font-medium text-ink-soft">{item.label}</span>
              <span className="hidden text-[10.5px] text-muted lg:inline">{item.hint}</span>
            </span>
          ))}
        </div>
        <span className="text-[10.5px] leading-snug text-muted">
          Corner numbers show minimum headcount when above 1.
        </span>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-accent/15 bg-accent-soft/50 p-3.5 shadow-card">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-accent ring-1 ring-accent/15">
          <ArrowLeftRight className="size-4" />
        </span>
        <p className="text-[12px] leading-relaxed text-ink-soft">
          <span className="font-semibold text-ink">Demand and supply are independent.</span>{" "}
          The brand&apos;s operating calendar decides demand. An employee&apos;s weekly offs,
          leave and availability decide supply. A process can demand cover on a day when a
          particular employee is off — that becomes a coverage issue, not a calendar change.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">
                Brand operating calendars
              </h2>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Each row is a brand-process. Calendars can differ inside the same brand when
                exceptions apply.
              </p>
            </div>
            <span className="text-[11px] tabular-nums text-muted">
              {brands.length} brand{brands.length === 1 ? "" : "s"}
            </span>
          </div>

          {brands.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center text-[12.5px] text-muted">
              No brand-processes configured yet.
            </div>
          ) : (
            <div className="space-y-3">
              {brands.map((brand) => (
                <BrandCalendarGrid
                  key={brand.id}
                  brand={brand}
                  days={days}
                  holidays={holidays}
                  exceptions={exceptions}
                />
              ))}
            </div>
          )}
        </div>

        <div className="xl:sticky xl:top-4 xl:self-start">
          <CalendarSidebar
            holidays={holidays}
            exceptions={exceptionRows}
            counts={counts}
          />
        </div>
      </div>
    </div>
  );
}
