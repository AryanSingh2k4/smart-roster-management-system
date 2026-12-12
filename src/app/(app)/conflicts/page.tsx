import Link from "next/link";
import { ArrowRight, CalendarOff } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { EmptyState } from "@/components/ui";
import { ConflictCentre } from "@/components/conflicts/conflict-centre";
import { listBrandProcesses, listEmployees } from "@/lib/data";
import { getRosterView } from "@/lib/roster-service";
import { monthLabel, monthOfToday } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function ConflictsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? monthOfToday();

  const view = getRosterView(month);
  const employees = listEmployees();
  const brandProcesses = listBrandProcesses();

  const rosterLink = `/roster?month=${month}`;

  const actions = (
    <>
      <MonthPicker month={month} />
      <Link
        href={rosterLink}
        className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-3.5 text-sm font-medium text-ink shadow-xs transition-colors hover:bg-canvas/70"
      >
        Open roster
        <ArrowRight className="size-4" />
      </Link>
    </>
  );

  if (!view) {
    return (
      <>
        <PageHeader
          eyebrow="Validation"
          title="Conflict centre"
          description="Review every coverage gap and rule violation before the roster goes live."
          actions={actions}
        />
        <div className="rounded-xl border border-line bg-surface shadow-card">
          <EmptyState
            icon={<CalendarOff />}
            title={`No roster for ${monthLabel(month)}`}
            description="Generate the month first. Validation runs against the saved roster and reports every blocking gap, warning and preference trade-off."
            action={
              <Link
                href={rosterLink}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-primary-hover"
              >
                Go to roster builder
                <ArrowRight className="size-4" />
              </Link>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Validation"
        title="Conflict centre"
        description={`Every issue found in the ${monthLabel(month)} roster, grouped by severity. Coverage is mandatory; preferences yield and are logged.`}
        actions={actions}
      />
      <ConflictCentre
        month={month}
        conflicts={view.conflicts}
        stats={view.stats}
        brandProcesses={brandProcesses.map((bp) => ({
          id: bp.id,
          brandId: bp.brandId,
          brandName: bp.brandName,
          processCode: bp.processCode,
          processName: bp.processName,
        }))}
        employees={employees.map((employee) => ({
          id: employee.id,
          name: employee.name,
        }))}
      />
    </>
  );
}
