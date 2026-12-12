import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { GenerateButton } from "@/components/roster/generate-button";
import { RosterToolbar } from "@/components/roster/roster-toolbar";
import { RosterBoard, type CoverageCell } from "@/components/roster/roster-board";
import { ScenarioPanel } from "@/components/roster/scenario-panel";
import {
  listBrandProcesses,
  listEmployees,
  listExceptions,
  listHolidays,
  listPods,
} from "@/lib/data";
import { demandFor } from "@/lib/coverage";
import { getRosterView } from "@/lib/roster-service";
import { monthLabel, monthOfToday, eachDayOfMonth } from "@/lib/dates";
import { Card, CardContent } from "@/components/ui";
import { CalendarOff } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RosterPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? monthOfToday();
  const view = getRosterView(month);

  const employees = listEmployees().filter((e) => e.active);
  const pods = listPods();
  const brandProcesses = listBrandProcesses();
  const holidays = listHolidays();
  const exceptions = listExceptions();
  const days = eachDayOfMonth(month);

  if (!view) {
    return (
      <>
        <PageHeader
          eyebrow="Monthly planning"
          title={`${monthLabel(month)} roster`}
          description="Generate coverage, adjust individual days and validate every brand-process before publishing."
          actions={
            <>
              <MonthPicker month={month} />
              <GenerateButton month={month} label="Generate roster" />
            </>
          }
        />
        <Card>
          <CardContent className="pt-5">
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line bg-canvas/40 px-6 py-16 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-surface ring-1 ring-line">
                <CalendarOff className="size-5 text-muted" />
              </div>
              <div>
                <p className="text-[15px] font-semibold text-ink">
                  No roster for {monthLabel(month)}
                </p>
                <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-muted">
                  The engine will allocate every operating requirement scarcity-first, derive
                  weekly offs, then report every coverage gap before you publish.
                </p>
              </div>
              <GenerateButton month={month} size="md" />
            </div>
          </CardContent>
        </Card>
      </>
    );
  }

  /* --- coverage cells: an employee working any process of the same brand
         counts as covering the sibling processes they are assigned to. --- */
  const workingByDate = new Map<string, { employeeId: string; brandId: string }[]>();
  const brandOfBp = new Map(brandProcesses.map((bp) => [bp.id, bp.brandId]));
  for (const entry of view.entries) {
    if (entry.status !== "working" || !entry.brandProcessId) continue;
    const brandId = brandOfBp.get(entry.brandProcessId);
    if (!brandId) continue;
    const list = workingByDate.get(entry.date) ?? [];
    list.push({ employeeId: entry.employeeId, brandId });
    workingByDate.set(entry.date, list);
  }

  const assignmentsByBp = new Map(
    brandProcesses.map((bp) => [bp.id, new Set(bp.assignees.map((a) => a.id))]),
  );

  const coverage: CoverageCell[] = [];
  for (const bp of brandProcesses) {
    const assignees = assignmentsByBp.get(bp.id) ?? new Set<string>();
    for (const date of days) {
      const actual = new Set(
        (workingByDate.get(date) ?? [])
          .filter((w) => w.brandId === bp.brandId && assignees.has(w.employeeId))
          .map((w) => w.employeeId),
      ).size;
      const demand = demandFor(
        {
          id: bp.id,
          brandId: bp.brandId,
          calendarType: bp.calendarType,
          customWeekdays: bp.customWeekdays,
          minStaff: bp.minStaff,
        },
        date,
        holidays.map((h) => ({ date: h.date, scope: h.scope })),
        exceptions.map((e) => ({
          brandProcessId: e.brandProcessId,
          date: e.date,
          isOperating: e.isOperating,
          minStaffOverride: e.minStaffOverride,
        })),
      );
      coverage.push({
        bpId: bp.id,
        date,
        actual,
        operating: demand.operating,
        required: demand.required,
      });
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Monthly planning"
        title={`${monthLabel(month)} roster`}
        description="Generate coverage, adjust individual days and validate every brand-process before publishing."
        actions={
          <>
            <MonthPicker month={month} />
            <GenerateButton
              month={month}
              label="Regenerate"
              variant="outline"
            />
            <RosterToolbar
              rosterId={view.roster.id}
              month={month}
              status={view.roster.status}
              blocking={view.conflicts.filter((c) => c.severity === "blocking").length}
            />
          </>
        }
      />

      <ScenarioPanel month={month} />

      <RosterBoard
        month={month}
        days={days}
        rosterId={view.roster.id}
        rosterStatus={view.roster.status}
        stats={view.stats}
        entries={view.entries.map((e) => ({
          employeeId: e.employeeId,
          date: e.date,
          status: e.status,
          brandProcessId: e.brandProcessId,
          locked: e.locked,
        }))}
        conflicts={view.conflicts}
        holidays={holidays.map((h) => ({ date: h.date, scope: h.scope, name: h.name }))}
        coverage={coverage}
        employees={employees.map((e) => ({
          id: e.id,
          name: e.name,
          role: e.role,
          podId: e.podId,
          podName: e.podName,
          preferredOffWeekdays: e.preferredOffWeekdays,
          maxDaysPerWeek: e.maxDaysPerWeek,
        }))}
        pods={pods.map((p) => ({ id: p.id, name: p.name }))}
        brandProcesses={brandProcesses.map((bp) => ({
          id: bp.id,
          brandId: bp.brandId,
          brandName: bp.brandName,
          processCode: bp.processCode,
          processName: bp.processName,
          minStaff: bp.minStaff,
          calendarType: bp.calendarType,
          assignees: bp.assignees.map((a) => a.id),
        }))}
      />
    </>
  );
}
