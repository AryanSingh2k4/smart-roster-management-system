"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Info,
  Loader2,
  Network,
  Search,
  Users,
  X,
} from "lucide-react";
import type { BrandProcessRow, EmployeeRow, PodRow } from "@/lib/data";
import type { CalendarType } from "@/lib/scheduler/types";
import { CALENDAR_META, PROCESS_TINT } from "@/lib/constants";
import { weekdayMaskLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  Avatar,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  type BadgeVariant,
} from "@/components/ui";

const CALENDAR_TONE: Record<CalendarType, BadgeVariant> = {
  "365": "info",
  HOLIDAY_OFF: "neutral",
  SUN_HOLIDAY_OFF: "accent",
  CUSTOM: "warning",
};

export function AssignmentDetail({
  brandProcess,
  employees,
  pods,
  assignedIds,
  pendingEmployeeId,
  pending,
  error,
  onToggle,
}: {
  brandProcess: BrandProcessRow | null;
  employees: EmployeeRow[];
  pods: PodRow[];
  assignedIds: string[];
  pendingEmployeeId: string | null;
  pending: boolean;
  error: string | null;
  onToggle: (employeeId: string) => void;
}) {
  const [query, setQuery] = useState("");

  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );

  const assignedEmployees = useMemo(
    () =>
      assignedIds
        .map((id) => employeeById.get(id))
        .filter((employee): employee is EmployeeRow => Boolean(employee)),
    [assignedIds, employeeById],
  );

  const filteredEmployees = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return employees;
    return employees.filter(
      (employee) =>
        employee.name.toLowerCase().includes(needle) ||
        employee.role.toLowerCase().includes(needle) ||
        employee.podName.toLowerCase().includes(needle),
    );
  }, [employees, query]);

  const groups = useMemo(
    () =>
      pods
        .map((pod) => ({
          pod,
          members: filteredEmployees.filter(
            (employee) => employee.podId === pod.id,
          ),
        }))
        .filter((group) => group.members.length > 0),
    [filteredEmployees, pods],
  );

  if (!brandProcess) {
    return (
      <Card>
        <EmptyState
          icon={<Network />}
          title="No brand-process selected"
          description="Pick a brand-process on the left to manage who covers it."
          action={
            <Link
              href="/brands"
              className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-ink-soft shadow-card transition-colors hover:bg-canvas"
            >
              Configure brands
            </Link>
          }
        />
      </Card>
    );
  }

  const assignedCount = assignedIds.length;
  const covered = assignedCount >= brandProcess.minStaff;
  const calendar = CALENDAR_META[brandProcess.calendarType];
  const assignedLookup = new Set(assignedIds);

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="items-start border-b border-line/70 pb-4">
        <div className="min-w-0">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
            Brand process
          </div>
          <CardTitle className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[17px]">
            <span>{brandProcess.brandName}</span>
            <span className="text-line-strong">·</span>
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-md px-2 text-[10.5px] font-bold ring-1 ring-inset",
                PROCESS_TINT[brandProcess.processCode] ??
                  "bg-canvas text-ink-soft ring-line",
              )}
            >
              {brandProcess.processCode}
            </span>
            <span className="text-[13px] font-normal text-muted">
              {brandProcess.processName}
            </span>
          </CardTitle>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge
              variant={CALENDAR_TONE[brandProcess.calendarType]}
              className="h-5 px-1.5 text-[10.5px]"
            >
              {calendar.label}
            </Badge>
            {brandProcess.calendarType === "CUSTOM" && (
              <span className="text-[10.5px] text-muted">
                {weekdayMaskLabel(brandProcess.customWeekdays)}
              </span>
            )}
            <span className="text-line-strong">·</span>
            <span className="text-[11px] text-muted">
              Min staff{" "}
              <span className="font-medium tabular-nums text-ink-soft">
                {brandProcess.minStaff}
              </span>
            </span>
          </div>
        </div>
        <Badge
          variant={covered ? "success" : "warning"}
          dot
          className="shrink-0"
        >
          {assignedCount} assigned
        </Badge>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-2">
          <MiniStat label="Required" value={brandProcess.minStaff} />
          <MiniStat
            label="Assigned"
            value={assignedCount}
            tone={covered ? "success" : "danger"}
          />
          <MiniStat
            label="Coverage"
            value={covered ? "Met" : "Gap"}
            tone={covered ? "success" : "danger"}
          />
        </div>

        {!covered && (
          <div
            role="status"
            className={cn(
              "mt-3 flex items-start gap-2.5 rounded-lg border p-3",
              assignedCount === 0
                ? "border-danger/20 bg-danger-soft"
                : "border-warning/20 bg-warning-soft",
            )}
          >
            <AlertTriangle
              className={cn(
                "mt-0.5 size-4 shrink-0",
                assignedCount === 0 ? "text-danger" : "text-warning",
              )}
            />
            <div className="min-w-0">
              <p
                className={cn(
                  "text-[12px] font-semibold",
                  assignedCount === 0 ? "text-danger" : "text-warning",
                )}
              >
                Needs {brandProcess.minStaff}{" "}
                {brandProcess.minStaff === 1 ? "person" : "people"}, only{" "}
                {assignedCount} assigned.
              </p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-soft">
                Add {brandProcess.minStaff - assignedCount} more{" "}
                {brandProcess.minStaff - assignedCount === 1
                  ? "person"
                  : "people"}{" "}
                below so every operating day can be covered.
              </p>
            </div>
          </div>
        )}

        <section className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Assigned
            </h3>
            <span className="text-[11px] tabular-nums text-muted">
              {assignedCount} of {employees.length} people ·{" "}
              {brandProcess.minStaff} needed
            </span>
          </div>

          {assignedEmployees.length === 0 ? (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-dashed border-line bg-canvas/40 px-3 py-3 text-[11.5px] text-muted">
              <Users className="size-3.5 shrink-0" />
              No one is assigned yet. Use the checklist below to add coverage.
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {assignedEmployees.map((employee) => {
                const removing = pending && pendingEmployeeId === employee.id;
                return (
                  <span
                    key={employee.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/50 py-1 pl-1 pr-1.5"
                  >
                    <Avatar
                      name={employee.name}
                      size="xs"
                      className="size-5 text-[9px]"
                    />
                    <span className="max-w-[150px] truncate text-[11.5px] font-medium text-ink-soft">
                      {employee.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggle(employee.id)}
                      disabled={pending}
                      aria-label={`Remove ${employee.name} from this brand-process`}
                      className="focus-ring grid size-[18px] place-items-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {removing ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <X className="size-3" />
                      )}
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-5 border-t border-line pt-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Add people
              </h3>
              <p className="mt-1 text-[11.5px] text-muted">
                Search the team, then toggle anyone into this process.
              </p>
            </div>
            <span className="text-[11px] tabular-nums text-muted">
              {assignedCount} of {employees.length} people
            </span>
          </div>

          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, role or pod…"
              aria-label="Search employees to assign"
              className="h-8 pl-8 text-[12.5px]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-2.5 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[12px] leading-relaxed text-danger"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {groups.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
                No people match “{query.trim()}”.
              </div>
            ) : (
              groups.map(({ pod, members }) => (
                <div key={pod.id}>
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                      {pod.name}
                    </span>
                    <span className="text-[10px] tabular-nums text-muted/70">
                      {members.length}
                    </span>
                    <span className="h-px flex-1 bg-line/70" />
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {members.map((employee) => {
                      const assigned = assignedLookup.has(employee.id);
                      const rowPending =
                        pending && pendingEmployeeId === employee.id;
                      return (
                        <button
                          key={employee.id}
                          type="button"
                          role="checkbox"
                          aria-checked={assigned}
                          disabled={pending}
                          onClick={() => onToggle(employee.id)}
                          className={cn(
                            "focus-ring flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70",
                            assigned
                              ? "border-accent/25 bg-accent-soft/40 hover:bg-accent-soft/60"
                              : "border-line bg-surface hover:bg-canvas/60",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "grid size-4 shrink-0 place-items-center rounded border transition-colors",
                              assigned
                                ? "border-accent bg-accent text-white"
                                : "border-line-strong bg-surface",
                            )}
                          >
                            {rowPending ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : assigned ? (
                              <Check className="size-3" strokeWidth={3} />
                            ) : null}
                          </span>
                          <Avatar
                            name={employee.name}
                            size="xs"
                            className="size-6 text-[9.5px]"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-[12px] font-medium text-ink">
                                {employee.name}
                              </span>
                              {!employee.active && (
                                <span className="shrink-0 text-[9px] font-medium uppercase tracking-[0.05em] text-muted">
                                  Inactive
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[10px] text-muted">
                              {employee.role} · {employee.podName}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-info/15 bg-info-soft/60 p-3">
          <Info className="mt-0.5 size-3.5 shrink-0 text-info" />
          <p className="text-[11.5px] leading-relaxed text-ink-soft">
            One employee can cover multiple processes of the same brand — a
            single working day covers all of them. Assigning the same person to
            CS and ACC counts as one day of work, not two.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone?: "success" | "danger";
}) {
  return (
    <div className="rounded-lg border border-line bg-canvas/50 px-2.5 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-[16px] font-semibold leading-none tabular-nums",
          tone === "success" && "text-success",
          tone === "danger" && "text-danger",
          !tone && "text-ink",
        )}
      >
        {value}
      </div>
    </div>
  );
}
