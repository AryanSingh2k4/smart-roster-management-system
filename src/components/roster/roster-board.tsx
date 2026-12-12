"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CircleCheck,
  CircleDashed,
  Info,
  Lock,
  Loader2,
  X,
} from "lucide-react";
import type { Conflict, EntryStatus, PlanStats } from "@/lib/scheduler/types";
import { CONFLICT_META, ENTRY_STATUS_META, SEVERITY_META } from "@/lib/constants";
import { longDate, weekdayOf, WEEKDAYS } from "@/lib/dates";
import { cn, formatPercent } from "@/lib/utils";
import { updateEntryAction } from "@/lib/actions";
import { Avatar, Badge, Button, Input, Select, Sheet, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* props                                                               */
/* ------------------------------------------------------------------ */

export interface BoardEntry {
  employeeId: string;
  date: string;
  status: EntryStatus;
  brandProcessId: string | null;
  locked: boolean;
}

export interface BoardEmployee {
  id: string;
  name: string;
  role: string;
  podId: string;
  podName: string;
  preferredOffWeekdays: number[];
  maxDaysPerWeek: number;
}

export interface BoardBP {
  id: string;
  brandId: string;
  brandName: string;
  processCode: string;
  processName: string;
  minStaff: number;
  calendarType: string;
  assignees: string[];
}

export interface CoverageCell {
  bpId: string;
  date: string;
  actual: number;
  required: number;
  operating: boolean;
}

export interface BoardProps {
  month: string;
  days: string[];
  rosterId: string;
  rosterStatus: "draft" | "published" | "archived";
  stats: PlanStats;
  entries: BoardEntry[];
  conflicts: Conflict[];
  holidays: { date: string; scope: string; name: string }[];
  coverage: CoverageCell[];
  employees: BoardEmployee[];
  pods: { id: string; name: string }[];
  brandProcesses: BoardBP[];
}

type TabKey = "company" | "pod" | "brand" | "process" | "employee";

const ALL_STATUSES: EntryStatus[] = [
  "working",
  "weekly_off",
  "leave",
  "comp_off",
  "holiday",
  "unavailable",
];

const CELL_TONE: Record<EntryStatus, string> = {
  working: "bg-success-soft/80 text-success hover:bg-success-soft",
  weekly_off: "bg-canvas/80 text-muted/60 hover:bg-canvas",
  leave: "bg-warning-soft text-warning hover:bg-warning-soft/80",
  comp_off: "bg-accent-soft text-accent hover:bg-accent-soft/80",
  holiday: "bg-info-soft text-info hover:bg-info-soft/80",
  unavailable: "bg-danger-soft text-danger hover:bg-danger-soft/80",
};

/* ------------------------------------------------------------------ */
/* board                                                               */
/* ------------------------------------------------------------------ */

export function RosterBoard(props: BoardProps) {
  const { days, employees, pods, brandProcesses, entries, conflicts, coverage, holidays } = props;
  const [tab, setTab] = useState<TabKey>("company");
  const [podId, setPodId] = useState(pods[0]?.id ?? "");
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [selected, setSelected] = useState<{ employeeId: string; date: string } | null>(null);
  const [coverageSelected, setCoverageSelected] = useState<{ bpId: string; date: string } | null>(
    null,
  );

  const employeeById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const bpById = useMemo(() => new Map(brandProcesses.map((bp) => [bp.id, bp])), [brandProcesses]);

  const entryMap = useMemo(() => {
    const map = new Map<string, BoardEntry>();
    for (const e of entries) map.set(`${e.employeeId}|${e.date}`, e);
    return map;
  }, [entries]);

  const conflictsByCell = useMemo(() => {
    const map = new Map<string, Conflict[]>();
    for (const c of conflicts) {
      if (!c.employeeId || !c.date) continue;
      const key = `${c.employeeId}|${c.date}`;
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [conflicts]);

  const conflictsByBpDate = useMemo(() => {
    const map = new Map<string, Conflict[]>();
    for (const c of conflicts) {
      if (!c.brandProcessId || !c.date) continue;
      const key = `${c.brandProcessId}|${c.date}`;
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [conflicts]);

  const holidayDates = useMemo(
    () => new Set(holidays.filter((h) => h.scope === "global").map((h) => h.date)),
    [holidays],
  );

  const coverageMap = useMemo(() => {
    const map = new Map<string, CoverageCell>();
    for (const c of coverage) map.set(`${c.bpId}|${c.date}`, c);
    return map;
  }, [coverage]);

  const grouped = useMemo(() => {
    return pods.map((pod) => ({
      pod,
      members: employees.filter((e) => e.podId === pod.id),
    }));
  }, [pods, employees]);

  const blocking = conflicts.filter((c) => c.severity === "blocking").length;
  const warnings = conflicts.filter((c) => c.severity === "warning").length;

  const activeEmployees = tab === "pod" ? employees.filter((e) => e.podId === podId) : employees;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Coverage"
          value={formatPercent(props.stats.coverageRate, 1)}
          hint={`${props.stats.coveredSlots} of ${props.stats.operatingSlots} requirements`}
          tone={blocking ? "danger" : "success"}
        />
        <Metric
          label="Scheduled days"
          value={props.stats.personDays}
          hint={`${props.stats.employeesScheduled} people assigned`}
          tone="neutral"
        />
        <Metric
          label="Blocking gaps"
          value={blocking}
          hint={blocking ? "Must be resolved to publish" : "Ready to publish"}
          tone={blocking ? "danger" : "success"}
        />
        <Metric
          label="Warnings"
          value={warnings}
          hint="Preferences, fairness and load"
          tone="warning"
        />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="company">Company</TabsTrigger>
            <TabsTrigger value="pod">Pod</TabsTrigger>
            <TabsTrigger value="brand">Brand</TabsTrigger>
            <TabsTrigger value="process">Process</TabsTrigger>
            <TabsTrigger value="employee">Employee</TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            {tab === "pod" && (
              <select
                value={podId}
                onChange={(e) => setPodId(e.target.value)}
                className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px] text-ink-soft shadow-card outline-none focus:border-accent"
              >
                {pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            {tab === "employee" && (
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="h-8 max-w-[220px] rounded-lg border border-line bg-surface px-2 text-[12px] text-ink-soft shadow-card outline-none focus:border-accent"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.podName}
                  </option>
                ))}
              </select>
            )}
            <Legend />
          </div>
        </div>

        <TabsContent value="company" className="mt-3">
          <EmployeeTable
            days={days}
            groups={[{ pod: { id: "all", name: "All pods" }, members: activeEmployees }]}
            entryMap={entryMap}
            bpById={bpById}
            conflictsByCell={conflictsByCell}
            holidayDates={holidayDates}
            onCell={(employeeId, date) => setSelected({ employeeId, date })}
            showPodName
          />
        </TabsContent>

        <TabsContent value="pod" className="mt-3">
          <EmployeeTable
            days={days}
            groups={[{ pod: { id: podId, name: pods.find((p) => p.id === podId)?.name ?? "Pod" }, members: activeEmployees }]}
            entryMap={entryMap}
            bpById={bpById}
            conflictsByCell={conflictsByCell}
            holidayDates={holidayDates}
            onCell={(employeeId, date) => setSelected({ employeeId, date })}
          />
        </TabsContent>

        <TabsContent value="brand" className="mt-3">
          <CoverageTable
            mode="brand"
            days={days}
            brandProcesses={brandProcesses}
            coverageMap={coverageMap}
            conflictsByBpDate={conflictsByBpDate}
            holidayDates={holidayDates}
            onCell={(bpId, date) => setCoverageSelected({ bpId, date })}
          />
        </TabsContent>

        <TabsContent value="process" className="mt-3">
          <CoverageTable
            mode="process"
            days={days}
            brandProcesses={brandProcesses}
            coverageMap={coverageMap}
            conflictsByBpDate={conflictsByBpDate}
            holidayDates={holidayDates}
            onCell={(bpId, date) => setCoverageSelected({ bpId, date })}
          />
        </TabsContent>

        <TabsContent value="employee" className="mt-3">
          <EmployeeMonth
            employee={employeeById.get(employeeId) ?? employees[0]}
            days={days}
            entryMap={entryMap}
            bpById={bpById}
            conflictsByCell={conflictsByCell}
            holidayDates={holidayDates}
            onCell={(date) => setSelected({ employeeId, date })}
          />
        </TabsContent>
      </Tabs>

      {grouped.length === 0 && (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
          No employees found.
        </div>
      )}

      <EditSheet
        selection={selected}
        rosterId={props.rosterId}
        readOnly={props.rosterStatus === "published"}
        days={days}
        employees={employees}
        brandProcesses={brandProcesses}
        entry={selected ? entryMap.get(`${selected.employeeId}|${selected.date}`) ?? null : null}
        conflicts={
          selected ? conflictsByCell.get(`${selected.employeeId}|${selected.date}`) ?? [] : []
        }
        onClose={() => setSelected(null)}
      />

      <CoverageSheet
        selection={coverageSelected}
        bp={coverageSelected ? bpById.get(coverageSelected.bpId) ?? null : null}
        cell={
          coverageSelected
            ? coverageMap.get(`${coverageSelected.bpId}|${coverageSelected.date}`) ?? null
            : null
        }
        employees={employees}
        entryMap={entryMap}
        conflicts={
          coverageSelected
            ? conflictsByBpDate.get(`${coverageSelected.bpId}|${coverageSelected.date}`) ?? []
            : []
        }
        onClose={() => setCoverageSelected(null)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* metrics + legend                                                    */
/* ------------------------------------------------------------------ */

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  tone: "success" | "danger" | "warning" | "neutral";
}) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-card">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] font-medium text-muted">{label}</span>
        <span
          className={cn(
            "text-[18px] font-semibold leading-none tabular-nums",
            tone === "success" && "text-success",
            tone === "danger" && "text-danger",
            tone === "warning" && "text-warning",
            tone === "neutral" && "text-ink",
          )}
        >
          {value}
        </span>
      </div>
      <div className="mt-1.5 text-[11px] text-muted">{hint}</div>
    </div>
  );
}

function Legend() {
  return (
    <div className="hidden items-center gap-2.5 xl:flex">
      {(["working", "weekly_off", "leave", "holiday"] as EntryStatus[]).map((s) => (
        <span key={s} className="inline-flex items-center gap-1 text-[10.5px] text-muted">
          <span className={cn("size-2 rounded-[2px]", ENTRY_STATUS_META[s].className)} />
          {ENTRY_STATUS_META[s].label}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* employee grid                                                       */
/* ------------------------------------------------------------------ */

function DayHead({
  date,
  isHoliday,
  compact,
}: {
  date: string;
  isHoliday: boolean;
  compact?: boolean;
}) {
  const wd = weekdayOf(date);
  const weekend = wd === 0 || wd === 6;
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 py-2",
        weekend && "bg-canvas/70",
        isHoliday && "bg-danger-soft/50",
      )}
      title={isHoliday ? "Public holiday" : WEEKDAYS[wd]}
    >
      <span
        className={cn(
          "text-[9.5px] font-medium uppercase tracking-wide",
          isHoliday ? "text-danger" : weekend ? "text-muted/70" : "text-muted",
        )}
      >
        {WEEKDAYS[wd].slice(0, 1)}
      </span>
      <span
        className={cn(
          "text-[11px] font-semibold tabular-nums",
          isHoliday ? "text-danger" : weekend ? "text-muted" : "text-ink-soft",
        )}
      >
        {Number(date.slice(8))}
      </span>
    </div>
  );
}

function EmployeeTable({
  days,
  groups,
  entryMap,
  bpById,
  conflictsByCell,
  holidayDates,
  onCell,
  showPodName,
}: {
  days: string[];
  groups: { pod: { id: string; name: string }; members: BoardEmployee[] }[];
  entryMap: Map<string, BoardEntry>;
  bpById: Map<string, BoardBP>;
  conflictsByCell: Map<string, Conflict[]>;
  holidayDates: Set<string>;
  onCell: (employeeId: string, date: string) => void;
  showPodName?: boolean;
}) {
  return (
    <div className="max-h-[68vh] overflow-auto rounded-xl border border-line bg-surface shadow-card">
      <table className="border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-30 w-[228px] min-w-[228px] border-b border-r border-line bg-surface-sunken px-3 py-2 text-left">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Employee
              </span>
            </th>
            {days.map((date) => (
              <th
                key={date}
                className="sticky top-0 z-20 w-[30px] min-w-[30px] border-b border-r border-line bg-surface-sunken p-0 last:border-r-0"
              >
                <DayHead date={date} isHoliday={holidayDates.has(date)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(({ pod, members }) => (
            <Fragment key={pod.id}>
              <tr>
                <td className="sticky left-0 z-10 w-[228px] min-w-[228px] border-b border-r border-line bg-canvas px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                      {pod.name}
                    </span>
                    <span className="text-[10px] text-muted/70">{members.length} people</span>
                  </div>
                </td>
                <td colSpan={days.length} className="border-b border-line bg-canvas" />
              </tr>
              {members.map((emp) => (
                <tr key={emp.id} className="group">
                  <td className="sticky left-0 z-10 border-b border-r border-line bg-surface px-3 py-1.5 group-hover:bg-canvas/40">
                    <div className="flex items-center gap-2">
                      <Avatar name={emp.name} size="xs" />
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-medium text-ink">{emp.name}</div>
                        <div className="truncate text-[10px] text-muted">
                          {showPodName ? emp.podName : emp.role}
                        </div>
                      </div>
                    </div>
                  </td>
                  {days.map((date) => {
                    const entry = entryMap.get(`${emp.id}|${date}`);
                    const cs = conflictsByCell.get(`${emp.id}|${date}`);
                    const bp = entry?.brandProcessId ? bpById.get(entry.brandProcessId) : null;
                    return (
                      <td key={date} className="border-b border-r border-line p-0 last:border-r-0">
                        <button
                          type="button"
                          onClick={() => onCell(emp.id, date)}
                          title={`${emp.name} · ${longDate(date)} — ${
                            entry ? ENTRY_STATUS_META[entry.status].label : "Not scheduled"
                          }${bp ? ` · ${bp.brandName} ${bp.processCode}` : ""}`}
                          className={cn(
                            "relative flex h-7 w-[30px] items-center justify-center text-[9px] font-semibold transition-colors",
                            entry ? CELL_TONE[entry.status] : "bg-surface text-line hover:bg-canvas",
                          )}
                        >
                          {entry?.status === "working" && bp ? (
                            bp.processCode.slice(0, 3)
                          ) : entry && entry.status !== "weekly_off" ? (
                            ENTRY_STATUS_META[entry.status].short
                          ) : entry?.status === "weekly_off" ? (
                            <span className="text-[13px] leading-none text-muted/40">·</span>
                          ) : null}
                          {cs && cs.length > 0 && (
                            <span
                              className={cn(
                                "absolute right-0.5 top-0.5 size-1.5 rounded-full ring-1 ring-white",
                                cs.some((c) => c.severity === "blocking")
                                  ? "bg-danger"
                                  : cs.some((c) => c.severity === "warning")
                                    ? "bg-warning"
                                    : "bg-info",
                              )}
                            />
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* coverage grid                                                       */
/* ------------------------------------------------------------------ */

function CoverageTable({
  mode,
  days,
  brandProcesses,
  coverageMap,
  conflictsByBpDate,
  holidayDates,
  onCell,
}: {
  mode: "brand" | "process";
  days: string[];
  brandProcesses: BoardBP[];
  coverageMap: Map<string, CoverageCell>;
  conflictsByBpDate: Map<string, Conflict[]>;
  holidayDates: Set<string>;
  onCell: (bpId: string, date: string) => void;
}) {
  const groups = useMemo(() => {
    const key = (bp: BoardBP) => (mode === "brand" ? bp.brandId : bp.processCode);
    const label = (bp: BoardBP) => (mode === "brand" ? bp.brandName : bp.processName);
    const map = new Map<string, { label: string; rows: BoardBP[] }>();
    for (const bp of brandProcesses) {
      const k = key(bp);
      const entry = map.get(k) ?? { label: label(bp), rows: [] };
      entry.rows.push(bp);
      map.set(k, entry);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].label.localeCompare(b[1].label));
  }, [brandProcesses, mode]);

  return (
    <div className="max-h-[68vh] overflow-auto rounded-xl border border-line bg-surface shadow-card">
      <table className="border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-30 w-[248px] min-w-[248px] border-b border-r border-line bg-surface-sunken px-3 py-2 text-left">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                {mode === "brand" ? "Brand · process" : "Process · brand"}
              </span>
            </th>
            {days.map((date) => (
              <th
                key={date}
                className="sticky top-0 z-20 w-[34px] min-w-[34px] border-b border-r border-line bg-surface-sunken p-0 last:border-r-0"
              >
                <DayHead date={date} isHoliday={holidayDates.has(date)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(([key, group]) => (
            <Fragment key={key}>
              <tr>
                <td className="sticky left-0 z-10 w-[248px] min-w-[248px] border-b border-r border-line bg-canvas px-3 py-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    {group.label}
                  </span>
                </td>
                <td colSpan={days.length} className="border-b border-line bg-canvas" />
              </tr>
              {group.rows.map((bp) => (
                <tr key={bp.id} className="group">
                  <td className="sticky left-0 z-10 border-b border-r border-line bg-surface px-3 py-1.5 group-hover:bg-canvas/40">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid size-5 shrink-0 place-items-center rounded bg-canvas text-[8.5px] font-bold text-ink-soft ring-1 ring-line">
                          {bp.processCode.slice(0, 3)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[12px] font-medium text-ink">
                            {mode === "brand" ? bp.processName : bp.brandName}
                          </div>
                          <div className="truncate text-[10px] text-muted">
                            needs {bp.minStaff} · {bp.assignees.length} assigned
                          </div>
                        </div>
                      </div>
                    </div>
                  </td>
                  {days.map((date) => {
                    const cell = coverageMap.get(`${bp.id}|${date}`);
                    const cs = conflictsByBpDate.get(`${bp.id}|${date}`);
                    if (!cell || !cell.operating) {
                      return (
                        <td
                          key={date}
                          className="border-b border-r border-line bg-canvas/40 p-0 last:border-r-0"
                        >
                          <div className="flex h-7 w-[34px] items-center justify-center text-[10px] text-line">
                            ·
                          </div>
                        </td>
                      );
                    }
                    const ok = cell.actual >= cell.required;
                    return (
                      <td key={date} className="border-b border-r border-line p-0 last:border-r-0">
                        <button
                          type="button"
                          onClick={() => onCell(bp.id, date)}
                          title={`${bp.brandName} · ${bp.processCode} · ${longDate(date)} — ${cell.actual}/${cell.required}`}
                          className={cn(
                            "relative flex h-7 w-[34px] items-center justify-center text-[10px] font-semibold tabular-nums transition-colors",
                            ok
                              ? "bg-success-soft/70 text-success hover:bg-success-soft"
                              : cell.actual > 0
                                ? "bg-warning-soft text-warning hover:bg-warning-soft/80"
                                : "bg-danger-soft text-danger hover:bg-danger-soft/80",
                          )}
                        >
                          {cell.actual}/{cell.required}
                          {cs && cs.length > 0 && (
                            <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-danger ring-1 ring-white" />
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* employee month view                                                 */
/* ------------------------------------------------------------------ */

function EmployeeMonth({
  employee,
  days,
  entryMap,
  bpById,
  conflictsByCell,
  holidayDates,
  onCell,
}: {
  employee: BoardEmployee | undefined;
  days: string[];
  entryMap: Map<string, BoardEntry>;
  bpById: Map<string, BoardBP>;
  conflictsByCell: Map<string, Conflict[]>;
  holidayDates: Set<string>;
  onCell: (date: string) => void;
}) {
  if (!employee) return null;
  const offset = weekdayOf(days[0]);

  const counts = { working: 0, weekly_off: 0, leave: 0, comp_off: 0, holiday: 0, unavailable: 0 };
  for (const d of days) {
    const e = entryMap.get(`${employee.id}|${d}`);
    if (e) counts[e.status] += 1;
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
      <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
        <div className="mb-3 flex items-center gap-2.5">
          <Avatar name={employee.name} size="md" />
          <div>
            <div className="text-[14px] font-semibold text-ink">{employee.name}</div>
            <div className="text-[11.5px] text-muted">
              {employee.role} · {employee.podName}
            </div>
          </div>
          <Badge variant="neutral" className="ml-auto">
            {employee.maxDaysPerWeek}-day week
          </Badge>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted"
            >
              {d}
            </div>
          ))}
          {Array.from({ length: offset }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {days.map((date) => {
            const entry = entryMap.get(`${employee.id}|${date}`);
            const bp = entry?.brandProcessId ? bpById.get(entry.brandProcessId) : null;
            const cs = conflictsByCell.get(`${employee.id}|${date}`);
            return (
              <button
                key={date}
                type="button"
                onClick={() => onCell(date)}
                className={cn(
                  "relative flex h-16 flex-col items-start gap-1 rounded-md border p-1.5 text-left transition-colors",
                  entry ? ENTRY_STATUS_META[entry.status].className : "border-line bg-surface",
                  "hover:brightness-[0.98]",
                  holidayDates.has(date) && "ring-1 ring-inset ring-info/20",
                )}
              >
                <span className="text-[11px] font-semibold tabular-nums">
                  {Number(date.slice(8))}
                </span>
                <span className="text-[9.5px] leading-tight">
                  {entry?.status === "working"
                    ? `${bp?.brandName.split(" ")[0] ?? ""} ${bp?.processCode ?? ""}`
                    : entry
                      ? ENTRY_STATUS_META[entry.status].label
                      : "—"}
                </span>
                {cs && cs.length > 0 && (
                  <span className="absolute right-1 top-1 size-1.5 rounded-full bg-danger" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Month summary
        </div>
        <div className="mt-3 space-y-2">
          {(
            [
              ["working", "Working days"],
              ["weekly_off", "Weekly offs"],
              ["leave", "Planned leave"],
              ["comp_off", "Comp offs"],
              ["holiday", "Holidays"],
            ] as [EntryStatus, string][]
          ).map(([status, label]) => (
            <div key={status} className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
                <span className={cn("size-2 rounded-[2px]", ENTRY_STATUS_META[status].className)} />
                {label}
              </span>
              <span className="text-[12.5px] font-medium tabular-nums text-ink">
                {counts[status]}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-lg bg-canvas/60 p-2.5 text-[11px] leading-relaxed text-muted">
          Preferred weekly off:{" "}
          <span className="font-medium text-ink-soft">
            {employee.preferredOffWeekdays.length
              ? employee.preferredOffWeekdays.map((d) => WEEKDAYS[d]).join(", ")
              : "None set"}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* edit sheet                                                          */
/* ------------------------------------------------------------------ */

function EditSheet({
  selection,
  rosterId,
  readOnly,
  employees,
  brandProcesses,
  entry,
  conflicts,
  onClose,
}: {
  selection: { employeeId: string; date: string } | null;
  rosterId: string;
  readOnly: boolean;
  days: string[];
  employees: BoardEmployee[];
  brandProcesses: BoardBP[];
  entry: BoardEntry | null;
  conflicts: Conflict[];
  onClose: () => void;
}) {
  return (
    <Sheet
      open={Boolean(selection)}
      onOpenChange={(open) => !open && onClose()}
      title="Edit day"
      description={selection ? longDate(selection.date) : undefined}
      width="md"
    >
      {selection && (
        <EditForm
          key={`${selection.employeeId}-${selection.date}`}
          selection={selection}
          rosterId={rosterId}
          readOnly={readOnly}
          employees={employees}
          brandProcesses={brandProcesses}
          entry={entry}
          conflicts={conflicts}
          onClose={onClose}
        />
      )}
    </Sheet>
  );
}

function EditForm({
  selection,
  rosterId,
  readOnly,
  employees,
  brandProcesses,
  entry,
  conflicts,
  onClose,
}: {
  selection: { employeeId: string; date: string };
  rosterId: string;
  readOnly: boolean;
  employees: BoardEmployee[];
  brandProcesses: BoardBP[];
  entry: BoardEntry | null;
  conflicts: Conflict[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<EntryStatus>(entry?.status ?? "working");
  const [bpId, setBpId] = useState<string>(entry?.brandProcessId ?? "");

  const employee = employees.find((e) => e.id === selection.employeeId);
  const assigned = brandProcesses.filter((bp) => bp.assignees.includes(selection.employeeId));
  const bpOptions = assigned.length > 0 ? assigned : brandProcesses;

  const save = () => {
    setError(null);
    if (status === "working" && !bpId) {
      setError("Choose the brand-process this person is covering.");
      return;
    }
    startTransition(async () => {
      const result = await updateEntryAction({
        rosterId,
        employeeId: selection.employeeId,
        date: selection.date,
        status,
        brandProcessId: status === "working" ? bpId : null,
      });
      if (result.ok) {
        onClose();
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5 rounded-lg border border-line bg-canvas/50 p-3">
        <Avatar name={employee?.name ?? "?"} size="sm" />
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-ink">{employee?.name}</div>
          <div className="text-[11px] text-muted">
            {employee?.role} · {employee?.podName}
          </div>
        </div>
        {entry?.locked && (
          <Badge variant="neutral" className="ml-auto">
            <Lock className="mr-1 size-3" /> Manual
          </Badge>
        )}
      </div>

      {conflicts.length > 0 && (
        <div className="space-y-2">
          {conflicts.map((c) => (
            <div
              key={c.id}
              className={cn(
                "rounded-lg border p-2.5",
                c.severity === "blocking"
                  ? "border-danger/20 bg-danger-soft/60"
                  : "border-warning/20 bg-warning-soft/60",
              )}
            >
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold">
                <AlertTriangle
                  className={cn(
                    "size-3.5",
                    c.severity === "blocking" ? "text-danger" : "text-warning",
                  )}
                />
                {CONFLICT_META[c.code]?.label ?? c.code}
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">{c.message}</p>
              {c.suggestion && (
                <p className="mt-1 text-[11px] text-muted">
                  <span className="font-medium text-ink-soft">Suggested: </span>
                  {c.suggestion}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {readOnly && (
        <div className="rounded-lg border border-warning/20 bg-warning-soft/60 p-2.5 text-[11.5px] text-warning">
          This roster is published. Use <span className="font-semibold">Amend</span> to unlock
          editing.
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-ink-soft">Day status</label>
        <div className="grid grid-cols-2 gap-1.5">
          {ALL_STATUSES.map((s) => {
            const meta = ENTRY_STATUS_META[s];
            const selected = status === s;
            return (
              <button
                key={s}
                type="button"
                disabled={readOnly}
                onClick={() => setStatus(s)}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[12px] transition-colors disabled:opacity-50",
                  selected
                    ? "border-accent/40 bg-accent-soft/60 text-ink ring-1 ring-accent/20"
                    : "border-line bg-surface text-ink-soft hover:bg-canvas",
                )}
              >
                <span className={cn("size-2 rounded-full", meta.dot)} />
                {meta.label}
                {selected && <Check className="ml-auto size-3.5 text-accent" />}
              </button>
            );
          })}
        </div>
      </div>

      {status === "working" && (
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-ink-soft">
            Coverage assignment
          </label>
          <Select
            value={bpId}
            disabled={readOnly}
            onChange={(e) => setBpId(e.target.value)}
          >
            <option value="">Select a brand-process…</option>
            {bpOptions.map((bp) => (
              <option key={bp.id} value={bp.id}>
                {bp.brandName} · {bp.processCode} — {bp.processName}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 text-[11px] text-muted">
            One working day can cover every process this person is assigned to within the same
            brand.
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-1.5 rounded-lg bg-danger-soft p-2.5 text-[11.5px] text-danger">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button size="sm" onClick={save} disabled={pending || readOnly}>
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          Save day
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* coverage sheet                                                      */
/* ------------------------------------------------------------------ */

function CoverageSheet({
  selection,
  bp,
  cell,
  employees,
  entryMap,
  conflicts,
  onClose,
}: {
  selection: { bpId: string; date: string } | null;
  bp: BoardBP | null;
  cell: CoverageCell | null;
  employees: BoardEmployee[];
  entryMap: Map<string, BoardEntry>;
  conflicts: Conflict[];
  onClose: () => void;
}) {
  if (!bp || !selection) return null;

  const assignees = employees.filter((e) => bp.assignees.includes(e.id));

  return (
    <Sheet
      open={Boolean(selection)}
      onOpenChange={(open) => !open && onClose()}
      title={`${bp.brandName} · ${bp.processCode}`}
      description={longDate(selection.date)}
      width="md"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          <MiniBox label="Required" value={cell?.required ?? 0} />
          <MiniBox
            label="Covered"
            value={cell?.actual ?? 0}
            tone={cell && cell.actual >= cell.required ? "success" : "danger"}
          />
          <MiniBox
            label="Assigned"
            value={bp.assignees.length}
            tone="neutral"
          />
        </div>

        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted">
            Assigned team
          </div>
          <div className="space-y-1.5">
            {assignees.map((emp) => {
              const entry = entryMap.get(`${emp.id}|${selection.date}`);
              const meta = entry ? ENTRY_STATUS_META[entry.status] : null;
              return (
                <div
                  key={emp.id}
                  className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2"
                >
                  <Avatar name={emp.name} size="xs" />
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-medium text-ink">{emp.name}</div>
                    <div className="text-[10.5px] text-muted">{emp.podName}</div>
                  </div>
                  <span
                    className={cn(
                      "ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-medium",
                      meta?.className ?? "bg-canvas text-muted",
                    )}
                  >
                    {meta?.label ?? "Not scheduled"}
                  </span>
                </div>
              );
            })}
            {assignees.length === 0 && (
              <div className="rounded-lg border border-dashed border-line p-3 text-[12px] text-muted">
                No one is assigned to this brand-process yet.
              </div>
            )}
          </div>
        </div>

        {conflicts.length > 0 && (
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted">
              Issues on this day
            </div>
            <div className="space-y-2">
              {conflicts.map((c) => (
                <div
                  key={c.id}
                  className={cn(
                    "rounded-lg border p-2.5",
                    c.severity === "blocking"
                      ? "border-danger/20 bg-danger-soft/60"
                      : "border-warning/20 bg-warning-soft/60",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink">
                    {c.severity === "blocking" ? (
                      <CircleDashed className="size-3.5 text-danger" />
                    ) : (
                      <AlertTriangle className="size-3.5 text-warning" />
                    )}
                    {CONFLICT_META[c.code]?.label ?? c.code}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">{c.message}</p>
                  {c.suggestion && (
                    <p className="mt-1.5 rounded bg-surface/70 p-1.5 text-[11px] text-muted">
                      {c.suggestion}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {conflicts.length === 0 && cell && cell.actual >= cell.required && (
          <div className="flex items-center gap-2 rounded-lg bg-success-soft/70 p-3 text-[12px] text-success">
            <CircleCheck className="size-4" />
            Coverage requirement satisfied for this day.
          </div>
        )}

        <div className="flex justify-end border-t border-line pt-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            <X className="size-3.5" /> Close
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function MiniBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "success" | "danger" | "neutral";
}) {
  return (
    <div className="rounded-lg border border-line bg-canvas/50 px-2.5 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-[17px] font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "danger" && "text-danger",
          (!tone || tone === "neutral") && "text-ink",
        )}
      >
        {value}
      </div>
    </div>
  );
}
