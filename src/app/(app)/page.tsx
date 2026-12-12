import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  CircleAlert,
  CircleCheck,
  Network,
  ShieldCheck,
  Users,
  Waypoints,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { GenerateButton } from "@/components/roster/generate-button";
import { Badge, Card, CardContent, CardHeader, CardTitle, Progress } from "@/components/ui";
import {
  getDatasetCounts,
  listBrands,
  listBrandProcesses,
  listEmployees,
  listPods,
  type EmployeeRow,
} from "@/lib/data";
import { getRosterView } from "@/lib/roster-service";
import { monthLabel, monthOfToday } from "@/lib/dates";
import { CONFLICT_META, SEVERITY_META } from "@/lib/constants";
import { cn, formatPercent } from "@/lib/utils";

export const dynamic = "force-dynamic";

function Donut({ value, blocked }: { value: number; blocked: boolean }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid size-[132px] place-items-center">
      <svg viewBox="0 0 128 128" className="size-full -rotate-90">
        <circle cx="64" cy="64" r={radius} fill="none" strokeWidth="9" className="stroke-line/80" />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${circumference * pct} ${circumference}`}
          className={cn("transition-[stroke-dasharray] duration-700", blocked ? "stroke-danger" : "stroke-success")}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
            {formatPercent(value, 1)}
          </div>
          <div className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted">
            covered
          </div>
        </div>
      </div>
    </div>
  );
}

function podOf(employee: EmployeeRow, map: Map<string, string>) {
  return map.get(employee.podId) ?? "Unassigned";
}

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = params.month ?? monthOfToday();

  const counts = getDatasetCounts();
  const employees = listEmployees().filter((e) => e.active);
  const pods = listPods();
  const brands = listBrands();
  const brandProcesses = listBrandProcesses();
  const view = getRosterView(month);

  const podNames = new Map(pods.map((p) => [p.id, p.name]));
  const employeeNames = new Map(employees.map((e) => [e.id, e.name]));
  const bpNames = new Map(
    brandProcesses.map((bp) => [bp.id, `${bp.brandName} · ${bp.processCode}`]),
  );

  const blocking = view?.conflicts.filter((c) => c.severity === "blocking") ?? [];
  const warnings = view?.conflicts.filter((c) => c.severity === "warning") ?? [];
  const coverage = view?.stats.coverageRate ?? 0;

  const singleResource = brands.filter((b) => b.employeeCount === 1);
  const multiResource = brands.filter((b) => b.employeeCount > 1);

  const workingByPod = new Map<string, number>();
  if (view) {
    const podByEmployee = new Map(employees.map((e) => [e.id, e.podId]));
    for (const entry of view.entries) {
      if (entry.status !== "working") continue;
      const podId = podByEmployee.get(entry.employeeId);
      if (!podId) continue;
      workingByPod.set(podId, (workingByPod.get(podId) ?? 0) + 1);
    }
  }

  const topConflicts = [...(view?.conflicts ?? [])]
    .sort(
      (a, b) =>
        (SEVERITY_META[a.severity]?.order ?? 9) - (SEVERITY_META[b.severity]?.order ?? 9),
    )
    .slice(0, 5);

  return (
    <>
      <PageHeader
        eyebrow="Operations control"
        title={`Good morning, Aryan`}
        description={`Monthly coverage across ${counts.brands} brands and ${counts.pods} pods. Everything you need to plan, validate and publish the ${monthLabel(month)} roster.`}
        actions={
          <>
            <MonthPicker month={month} />
            <GenerateButton month={month} />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Team members"
          value={counts.employees}
          sub={`${counts.pods} pods · ${counts.processes} processes`}
          icon={<Users className="size-3.5" />}
        />
        <StatCard
          label="Brands live"
          value={counts.brands}
          sub={`${counts.brandProcesses} brand-processes configured`}
          icon={<Waypoints className="size-3.5" />}
          tone="accent"
        />
        <StatCard
          label="Coverage health"
          value={view ? formatPercent(coverage, 1) : "—"}
          sub={view ? `${view.stats.personDays} working days scheduled` : "No roster generated yet"}
          icon={<ShieldCheck className="size-3.5" />}
          tone={blocking.length > 0 ? "danger" : "success"}
        />
        <StatCard
          label="Open conflicts"
          value={view ? view.conflicts.length : "—"}
          sub={
            view
              ? `${blocking.length} blocking · ${warnings.length} warnings`
              : "Generate a roster to validate"
          }
          icon={<CircleAlert className="size-3.5" />}
          tone={blocking.length > 0 ? "danger" : "success"}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{monthLabel(month)} readiness</CardTitle>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Coverage against operating requirements
              </p>
            </div>
            <Badge
              variant={view ? (blocking.length ? "danger" : "success") : "neutral"}
              dot
            >
              {view ? (view.roster.status === "published" ? "Published" : "Draft") : "Not generated"}
            </Badge>
          </CardHeader>
          <CardContent>
            {view ? (
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <Donut value={coverage} blocked={blocking.length > 0} />
                <div className="grid flex-1 gap-2.5">
                  <Row
                    icon={<CircleCheck className="size-3.5 text-success" />}
                    label="Requirements covered"
                    value={`${view.stats.coveredSlots} / ${view.stats.operatingSlots}`}
                  />
                  <Row
                    icon={<CircleAlert className="size-3.5 text-danger" />}
                    label="Blocking gaps"
                    value={blocking.length}
                  />
                  <Row
                    icon={<AlertTriangle className="size-3.5 text-warning" />}
                    label="Warnings"
                    value={warnings.length}
                  />
                  <Row
                    icon={<CalendarCheck2 className="size-3.5 text-accent" />}
                    label="People scheduled"
                    value={`${view.stats.employeesScheduled} / ${counts.employees}`}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-line bg-canvas/50 p-5">
                <div className="grid size-9 place-items-center rounded-lg bg-surface ring-1 ring-line">
                  <CalendarCheck2 className="size-4 text-muted" />
                </div>
                <div>
                  <p className="text-[13.5px] font-medium text-ink">
                    No roster for {monthLabel(month)} yet
                  </p>
                  <p className="mt-1 max-w-md text-[12.5px] leading-relaxed text-muted">
                    Generate a draft to allocate coverage, assign weekly offs and validate every
                    brand-process against its operating calendar.
                  </p>
                </div>
                <GenerateButton month={month} />
              </div>
            )}

            {view && (
              <>
                <div className="my-5 h-px bg-line" />
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.07em] text-muted">
                    <span>Workload by pod</span>
                    <span>Working days</span>
                  </div>
                  {pods.map((pod) => {
                    const members = employees.filter((e) => e.podId === pod.id).length;
                    const days = workingByPod.get(pod.id) ?? 0;
                    const capacity = Math.max(1, members * 26);
                    const ratio = Math.min(1, days / capacity);
                    return (
                      <div key={pod.id} className="flex items-center gap-3">
                        <div className="w-24 shrink-0 truncate text-[12.5px] text-ink-soft">
                          {pod.name}
                        </div>
                        <Progress value={ratio * 100} tone="accent" className="flex-1" />
                        <div className="w-20 text-right text-[12px] tabular-nums text-muted">
                          {days} <span className="text-line-strong">/</span> {capacity}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Needs attention</CardTitle>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Highest-impact scheduling issues
              </p>
            </div>
            <Link
              href={`/conflicts?month=${month}`}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline"
            >
              View all <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {topConflicts.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center">
                <div className="grid size-9 place-items-center rounded-full bg-success-soft ring-1 ring-success/15">
                  <CircleCheck className="size-4 text-success" />
                </div>
                <p className="text-[13px] font-medium text-ink">
                  {view ? "No open conflicts" : "Nothing to review yet"}
                </p>
                <p className="max-w-[240px] text-[12px] text-muted">
                  {view
                    ? "Every operating requirement is covered by an available employee."
                    : "Generate the month to surface coverage gaps and rule violations."}
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {topConflicts.map((conflict) => {
                  const meta = SEVERITY_META[conflict.severity];
                  const code = CONFLICT_META[conflict.code];
                  return (
                    <li
                      key={conflict.id}
                      className="rounded-lg border border-line bg-surface p-2.5 transition-colors hover:bg-canvas/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                          <span className={cn("size-1.5 rounded-full", meta.dot)} />
                          {code?.label ?? conflict.code}
                        </span>
                        <span className="text-[10.5px] tabular-nums text-muted">
                          {conflict.date?.slice(5)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">
                        {conflict.message}
                      </p>
                      {(conflict.brandProcessId || conflict.employeeId) && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {conflict.brandProcessId && bpNames.get(conflict.brandProcessId) && (
                            <span className="rounded bg-canvas px-1.5 py-0.5 text-[10.5px] text-muted">
                              {bpNames.get(conflict.brandProcessId)}
                            </span>
                          )}
                          {conflict.employeeId && employeeNames.get(conflict.employeeId) && (
                            <span className="rounded bg-canvas px-1.5 py-0.5 text-[10.5px] text-muted">
                              {employeeNames.get(conflict.employeeId)}
                            </span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.55fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Single-resource risk</CardTitle>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Brands where one person covers every process
              </p>
            </div>
            <Badge variant="warning" dot>
              {singleResource.length} brands
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="mb-3 grid grid-cols-3 gap-2">
              <MiniStat label="Single" value={singleResource.length} tone="warning" />
              <MiniStat label="Multi" value={multiResource.length} tone="success" />
              <MiniStat
                label="Avg team"
                value={(
                  brands.reduce((sum, b) => sum + b.employeeCount, 0) /
                  Math.max(1, brands.length)
                ).toFixed(1)}
                tone="neutral"
              />
            </div>
            <ul className="divide-y divide-line/70">
              {singleResource.slice(0, 6).map((brand) => (
                <li key={brand.id} className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-md bg-canvas text-[10px] font-semibold text-muted ring-1 ring-line">
                      {brand.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <div className="text-[12.5px] font-medium text-ink">{brand.name}</div>
                      <div className="text-[10.5px] text-muted">
                        {brand.processCount} process{brand.processCount === 1 ? "" : "es"}
                      </div>
                    </div>
                  </div>
                  <Badge variant="warning">1 person</Badge>
                </li>
              ))}
            </ul>
            {singleResource.length > 6 && (
              <Link
                href="/brands"
                className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline"
              >
                See all {singleResource.length} brands <ArrowRight className="size-3" />
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Coverage model</CardTitle>
              <p className="mt-0.5 text-[12.5px] text-muted">
                How demand and supply are separated in this workspace
              </p>
            </div>
            <Network className="size-4 text-muted" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              <ModelTile
                step="01"
                title="Demand"
                body="Each brand-process declares its operating calendar and minimum headcount per day."
              />
              <ModelTile
                step="02"
                title="Supply"
                body="Leaves, comp-offs, holidays and availability decide who can actually work."
              />
              <ModelTile
                step="03"
                title="Allocation"
                body="The engine assigns coverage scarcity-first, then derives fair weekly offs."
              />
            </div>
            <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-canvas/70 p-3">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-accent" />
              <p className="text-[12px] leading-relaxed text-muted">
                Coverage is a mandatory constraint, weekly-off preference is not. When the two
                collide the engine protects coverage and records a{" "}
                <span className="font-medium text-ink-soft">preferred-off override</span> for review.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Row({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border border-line/70 bg-canvas/40 px-2.5 py-1.5">
      <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
        {icon}
        {label}
      </span>
      <span className="text-[12.5px] font-medium tabular-nums text-ink">{value}</span>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone: "warning" | "success" | "neutral";
}) {
  return (
    <div className="rounded-lg border border-line bg-canvas/50 px-2.5 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-[16px] font-semibold tabular-nums",
          tone === "warning" && "text-warning",
          tone === "success" && "text-success",
          tone === "neutral" && "text-ink",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function ModelTile({ step, title, body }: { step: string; title: string; body: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] text-accent">{step}</span>
        <span className="text-[12.5px] font-semibold text-ink">{title}</span>
      </div>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{body}</p>
    </div>
  );
}
