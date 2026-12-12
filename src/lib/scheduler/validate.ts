/**
 * Phase 5 — validation.
 *
 * Coverage gaps are normally produced during allocation (so the greedy search
 * can explain *why* it stopped). Validation re-checks the finalised entries
 * anyway, specifically to catch shortfalls introduced by human-locked entries.
 * All other rules are pure checks over the finished roster.
 */

import { addDays, isoWeekKey, longDate, weekdayOf } from "@/lib/dates";
import type { Conflict, RosterEntry, SchedulingInput } from "./types";
import type { CalendarIndex } from "./calendar";
import type { DemandPlan } from "./demand";
import type { AvailabilityContext } from "./availability";
import { coverageByBpDate } from "./coverage";

export interface ValidateOptions {
  /** Coverage shortfalls already reported by the allocator. */
  coverageConflictKeys?: Set<string>;
  /** Conflicts produced by an earlier phase (currently weekly-off overrides). */
  phaseConflicts?: Conflict[];
}

function key(employeeId: string, date: string): string {
  return `${employeeId}|${date}`;
}

function splitKey(value: string): { employeeId: string; date: string } {
  const date = value.slice(value.length - 10);
  return { employeeId: value.slice(0, value.length - 11), date };
}

export function validateRoster(
  input: SchedulingInput,
  calendar: CalendarIndex,
  demand: DemandPlan,
  availability: AvailabilityContext,
  entries: RosterEntry[],
  options: ValidateOptions = {},
): Conflict[] {
  const conflicts: Conflict[] = [];
  const usedIds = new Set<string>();
  const employeeById = new Map(input.employees.map((employee) => [employee.id, employee]));
  const bpById = new Map(input.brandProcesses.map((bp) => [bp.id, bp]));

  function add(conflict: Conflict): void {
    let id = conflict.id;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${conflict.id}:${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    conflicts.push({ ...conflict, id });
  }

  const orderedEntries = [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.employeeId !== b.employeeId) return a.employeeId < b.employeeId ? -1 : 1;
    if (a.status !== b.status) return a.status < b.status ? -1 : 1;
    const abp = a.brandProcessId ?? "";
    const bbp = b.brandProcessId ?? "";
    return abp < bbp ? -1 : abp > bbp ? 1 : 0;
  });

  const entriesByEmployeeDate = new Map<string, RosterEntry[]>();
  const workingDatesByEmployee = new Map<string, Set<string>>();

  for (const entry of orderedEntries) {
    const k = key(entry.employeeId, entry.date);
    const list = entriesByEmployeeDate.get(k);
    if (list) list.push(entry);
    else entriesByEmployeeDate.set(k, [entry]);

    if (entry.status !== "working") continue;

    let dates = workingDatesByEmployee.get(entry.employeeId);
    if (!dates) {
      dates = new Set<string>();
      workingDatesByEmployee.set(entry.employeeId, dates);
    }
    dates.add(entry.date);
  }

  // Brand-wide coverage: a working entry for any sibling process counts for
  // this process when the employee is assigned to it.
  const coverage = coverageByBpDate(input, orderedEntries);

  // ── DOUBLE_BOOKED ────────────────────────────────────────────────────────
  for (const [k, list] of [...entriesByEmployeeDate.entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )) {
    const working = list.filter((entry) => entry.status === "working");
    if (working.length <= 1) continue;
    const { employeeId, date } = splitKey(k);
    const employee = employeeById.get(employeeId);
    const bps = working
      .map((entry) =>
        entry.brandProcessId
          ? (bpById.get(entry.brandProcessId)?.brandName ?? entry.brandProcessId)
          : "unassigned",
      )
      .join(", ");
    add({
      id: `DOUBLE_BOOKED:${employeeId}:${date}`,
      code: "DOUBLE_BOOKED",
      severity: "blocking",
      date,
      employeeId,
      message: `${employee?.name ?? employeeId} has ${working.length} working entries on ${longDate(date)} (${bps}).`,
      detail: "One employee can only cover one brand-process per date.",
      meta: { count: working.length },
    });
  }

  // ── LEAVE_CONFLICT ───────────────────────────────────────────────────────
  for (const entry of orderedEntries) {
    if (entry.status !== "working") continue;
    const leave = availability.leaveFor(entry.employeeId, entry.date);
    if (!leave) continue;
    const employee = employeeById.get(entry.employeeId);
    const bp = entry.brandProcessId ? bpById.get(entry.brandProcessId) : undefined;
    add({
      id: `LEAVE_CONFLICT:${entry.employeeId}:${entry.date}:${entry.brandProcessId ?? "none"}`,
      code: "LEAVE_CONFLICT",
      severity: "blocking",
      date: entry.date,
      brandProcessId: entry.brandProcessId ?? undefined,
      employeeId: entry.employeeId,
      message: `${employee?.name ?? entry.employeeId} is working ${
        bp ? `${bp.brandName} ${bp.processName}` : "a shift"
      } on ${longDate(entry.date)} while on approved ${
        leave.status === "comp_off" ? "comp off" : "leave"
      }.`,
      detail: entry.locked ? "This is a locked entry." : undefined,
      meta: { locked: entry.locked },
    });
  }

  // ── NON_OPERATING_DAY_STAFFED ───────────────────────────────────────────
  for (const entry of orderedEntries) {
    if (entry.status !== "working" || !entry.brandProcessId) continue;
    const bp = bpById.get(entry.brandProcessId);
    if (!bp) continue;
    if (calendar.isOperating(bp, entry.date)) continue;
    const employee = employeeById.get(entry.employeeId);
    add({
      id: `NON_OPERATING_DAY_STAFFED:${entry.employeeId}:${entry.date}:${entry.brandProcessId}`,
      code: "NON_OPERATING_DAY_STAFFED",
      severity: "warning",
      date: entry.date,
      brandProcessId: entry.brandProcessId,
      employeeId: entry.employeeId,
      message: `${employee?.name ?? entry.employeeId} is staffed on ${bp.brandName} ${bp.processName} on ${longDate(entry.date)}, but that process is not operating.`,
      detail: "Usually caused by a locked edit or an out-of-date assignment window.",
      meta: { locked: entry.locked },
    });
  }

  // ── Coverage shortfalls not already reported by allocation ──────────────
  const existingCoverageKeys = options.coverageConflictKeys ?? new Set<string>();
  for (const requirement of demand.requirements) {
    const bp = requirement.brandProcess;
    const bpKey = `${bp.id}|${requirement.date}`;
    if (existingCoverageKeys.has(bpKey)) continue;

    const covered = coverage.get(bpKey) ?? 0;
    if (covered >= requirement.required) continue;

    const soleEmployeeId =
      requirement.eligibleEmployeeIds.length === 1
        ? requirement.eligibleEmployeeIds[0]
        : null;
    const soleEmployee = soleEmployeeId
      ? employeeById.get(soleEmployeeId)
      : undefined;
    const leave = soleEmployeeId
      ? availability.leaveFor(soleEmployeeId, requirement.date)
      : undefined;
    // Nothing covered and exactly one eligible person => that person is the
    // sole resource and is absent. If some cover exists, it is a headcount gap.
    const isSoleAbsent = soleEmployee != null && covered === 0;
    const code = isSoleAbsent ? "SOLE_RESOURCE_ABSENT" : "COVERAGE_GAP";

    const message =
      isSoleAbsent && soleEmployee
        ? `${soleEmployee.name} is the only ${bp.processName} resource for ${bp.brandName} on ${longDate(requirement.date)}${
            leave
              ? ` and is on approved ${leave.status === "comp_off" ? "comp off" : "leave"}`
              : " and is not available"
          }.`
        : `${bp.brandName} ${bp.processName} needs ${requirement.required} staff on ${longDate(requirement.date)}, but only ${covered} ${covered === 1 ? "is" : "are"} covered.`;

    add({
      id: `${code}:${bp.id}:${requirement.date}`,
      code,
      severity: "blocking",
      date: requirement.date,
      brandProcessId: bp.id,
      employeeId: isSoleAbsent ? soleEmployee?.id : undefined,
      message,
      detail: `Required ${requirement.required}, covered ${covered}, missing ${requirement.required - covered}.`,
      meta: {
        required: requirement.required,
        covered,
        missing: requirement.required - covered,
      },
    });
  }

  // ── CONSECUTIVE_DAYS_EXCEEDED ──────────────────────────────────────────
  const maxConsecutive = input.rules.maxConsecutiveDays;
  if (maxConsecutive > 0) {
    for (const employee of input.employees) {
      const dates = [...(workingDatesByEmployee.get(employee.id) ?? [])].sort();
      if (dates.length === 0) continue;

      let runStart = dates[0];
      let previous = dates[0];
      let runLength = 1;

      const reportRun = (end: string): void => {
        if (runLength <= maxConsecutive) return;
        add({
          id: `CONSECUTIVE_DAYS_EXCEEDED:${employee.id}:${end}`,
          code: "CONSECUTIVE_DAYS_EXCEEDED",
          severity: "warning",
          date: end,
          employeeId: employee.id,
          message: `${employee.name} worked ${runLength} consecutive days (${longDate(runStart)} to ${longDate(end)}); the limit is ${maxConsecutive}.`,
          detail: "Coverage is satisfied, but the consecutive-day rule is exceeded.",
          meta: { runLength, maxConsecutive, start: runStart, end },
        });
      };

      for (let index = 1; index < dates.length; index += 1) {
        const date = dates[index];
        if (date === addDays(previous, 1)) {
          runLength += 1;
        } else {
          reportRun(previous);
          runStart = date;
          runLength = 1;
        }
        previous = date;
      }
      reportRun(previous);
    }
  }

  // ── WEEKLY_OFF_VIOLATION ───────────────────────────────────────────────
  const daysByWeek = new Map<string, string[]>();
  for (const date of demand.dates) {
    const week = isoWeekKey(date);
    const list = daysByWeek.get(week);
    if (list) list.push(date);
    else daysByWeek.set(week, [date]);
  }

  for (const employee of input.employees) {
    const workingDates = workingDatesByEmployee.get(employee.id) ?? new Set<string>();
    for (const week of [...daysByWeek.keys()].sort()) {
      const dates = daysByWeek.get(week) ?? [];
      // ISO weeks at the start/end of the month are partial: the employee may
      // legitimately have taken their weekly off outside the month window.
      // Only judge complete weeks.
      if (dates.length < 7) continue;
      let workingDays = 0;
      for (const date of dates) {
        if (workingDates.has(date)) workingDays += 1;
      }
      const offs = dates.length - workingDays;
      const belowMin = offs < input.rules.minWeeklyOffs;
      const aboveMax = workingDays > employee.maxDaysPerWeek;
      if (!belowMin && !aboveMax) continue;

      add({
        id: `WEEKLY_OFF_VIOLATION:${employee.id}:${week}`,
        code: "WEEKLY_OFF_VIOLATION",
        severity: "warning",
        date: dates[0] ?? null,
        employeeId: employee.id,
        message: `${employee.name} has ${offs} off day(s) in ${week} (minimum ${input.rules.minWeeklyOffs}) and worked ${workingDays} day(s) (maximum ${employee.maxDaysPerWeek}).`,
        detail: "Coverage requirements may have consumed the preferred weekly off.",
        meta: {
          week,
          offs,
          minWeeklyOffs: input.rules.minWeeklyOffs,
          workingDays,
          maxDaysPerWeek: employee.maxDaysPerWeek,
        },
      });
    }
  }

  // ── OVERSTAFFED ────────────────────────────────────────────────────────
  for (const requirement of demand.requirements) {
    const bp = requirement.brandProcess;
    const bpKey = `${bp.id}|${requirement.date}`;
    const actual = coverage.get(bpKey) ?? 0;
    if (actual <= requirement.required) continue;
    add({
      id: `OVERSTAFFED:${bp.id}:${requirement.date}`,
      code: "OVERSTAFFED",
      severity: "info",
      date: requirement.date,
      brandProcessId: bp.id,
      message: `${bp.brandName} ${bp.processName} has ${actual} staff on ${longDate(requirement.date)}, but only ${requirement.required} is required.`,
      detail: "This is usually a cost leak from locked edits.",
      meta: { required: requirement.required, actual },
    });
  }

  // ── FAIRNESS_SKEW ──────────────────────────────────────────────────────
  if (input.employees.length > 0) {
    const weekendOffs = new Map<string, number>();
    for (const employee of input.employees) weekendOffs.set(employee.id, 0);
    for (const entry of orderedEntries) {
      if (entry.status !== "weekly_off") continue;
      if (!weekendOffs.has(entry.employeeId)) continue;
      const weekday = weekdayOf(entry.date);
      if (weekday !== 0 && weekday !== 6) continue;
      weekendOffs.set(entry.employeeId, (weekendOffs.get(entry.employeeId) ?? 0) + 1);
    }

    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    let minEmployeeId = input.employees[0].id;
    let maxEmployeeId = input.employees[0].id;

    for (const employee of input.employees) {
      const count = weekendOffs.get(employee.id) ?? 0;
      if (count < min) {
        min = count;
        minEmployeeId = employee.id;
      }
      if (count > max) {
        max = count;
        maxEmployeeId = employee.id;
      }
    }

    if (max - min > input.rules.fairnessThreshold) {
      const minEmployee = employeeById.get(minEmployeeId);
      const maxEmployee = employeeById.get(maxEmployeeId);
      add({
        id: "FAIRNESS_SKEW:month",
        code: "FAIRNESS_SKEW",
        severity: "info",
        date: null,
        message: `Weekend offs are uneven: ${maxEmployee?.name ?? maxEmployeeId} has ${max}, ${minEmployee?.name ?? minEmployeeId} has ${min} (spread ${max - min}, threshold ${input.rules.fairnessThreshold}).`,
        detail: "Consider rotating weekend offs more aggressively next month.",
        meta: { max, min, threshold: input.rules.fairnessThreshold },
      });
    }
  }

  // ── UNASSIGNED_EMPLOYEE ────────────────────────────────────────────────
  for (const employee of input.employees) {
    const dates = workingDatesByEmployee.get(employee.id);
    if (dates && dates.size > 0) continue;
    add({
      id: `UNASSIGNED_EMPLOYEE:${employee.id}`,
      code: "UNASSIGNED_EMPLOYEE",
      severity: "warning",
      date: null,
      employeeId: employee.id,
      message: `${employee.name} has zero working days this month.`,
      detail: "Check assignments, effective dates and approved leave.",
    });
  }

  // Weekly-off override info is computed in phase 4; keep it part of the
  // single validation result the UI consumes.
  for (const conflict of options.phaseConflicts ?? []) {
    add(conflict);
  }

  return conflicts;
}
