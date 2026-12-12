import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { OperatingCalendar } from "@/components/calendar/operating-calendar";
import type { CalendarBrand } from "@/components/calendar/brand-calendar-grid";
import {
  getDatasetCounts,
  listBrandProcesses,
  listExceptions,
  listHolidays,
} from "@/lib/data";
import { eachDayOfMonth, monthLabel, monthOfToday } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? monthOfToday();

  const brandProcesses = listBrandProcesses();
  const allHolidays = listHolidays();
  const allExceptions = listExceptions();
  const counts = getDatasetCounts();

  const days = eachDayOfMonth(month);
  const holidays = allHolidays.filter((holiday) => holiday.date.startsWith(month));
  const exceptions = allExceptions.filter((exception) => exception.date.startsWith(month));

  const brandsById = new Map<string, CalendarBrand>();
  for (const bp of brandProcesses) {
    const brand = brandsById.get(bp.brandId) ?? {
      id: bp.brandId,
      name: bp.brandName,
      processes: [],
    };
    brand.processes.push({
      id: bp.id,
      brandId: bp.brandId,
      brandName: bp.brandName,
      processCode: bp.processCode,
      processName: bp.processName,
      calendarType: bp.calendarType,
      customWeekdays: bp.customWeekdays,
      minStaff: bp.minStaff,
      assigneeCount: bp.assignees.length,
    });
    brandsById.set(bp.brandId, brand);
  }

  const brands = Array.from(brandsById.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const bpById = new Map(brandProcesses.map((bp) => [bp.id, bp]));
  const exceptionRows = exceptions.map((exception) => {
    const bp = bpById.get(exception.brandProcessId);
    return {
      id: exception.id,
      date: exception.date,
      isOperating: exception.isOperating,
      minStaffOverride: exception.minStaffOverride,
      reason: exception.reason,
      brandName: bp?.brandName ?? "Unknown brand",
      processCode: bp?.processCode ?? "—",
      processName: bp?.processName ?? "Unknown process",
    };
  });

  return (
    <>
      <PageHeader
        eyebrow="Client rules"
        title="Operating calendar"
        description={`How demand is generated across ${counts.brandProcesses} brand-process calendars, ${counts.brands} brands and ${counts.employees} people for ${monthLabel(month)}. Public holidays and one-off exceptions are applied per brand.`}
        actions={<MonthPicker month={month} />}
      />
      <OperatingCalendar
        days={days}
        brands={brands}
        holidays={holidays}
        exceptions={exceptions.map((exception) => ({
          brandProcessId: exception.brandProcessId,
          date: exception.date,
          isOperating: exception.isOperating,
          minStaffOverride: exception.minStaffOverride,
          reason: exception.reason,
        }))}
        exceptionRows={exceptionRows}
        counts={counts}
      />
    </>
  );
}
