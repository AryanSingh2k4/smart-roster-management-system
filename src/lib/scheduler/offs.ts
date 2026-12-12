/**
 * Phase 4 — weekly offs are derived, not input.
 *
 * Coverage is assigned first, so a required shift always beats a preferred
 * off day. This phase turns the remaining non-working days into `weekly_off`
 * entries, and reports when a preferred weekday had to be sacrificed for
 * coverage. A rotating pattern uses a weekend-off credit counter to bias the
 * choice of off days toward employees who have had fewer weekend offs.
 */

import { addDays, isoWeekKey, longDate, weekdayOf } from "@/lib/dates";
import type { Conflict, RosterEntry, SchedulingInput } from "./types";
import type { DemandPlan } from "./demand";
import type { AvailabilityContext } from "./availability";
import type { AssignmentResult } from "./assign";

export interface OffsResult {
  entries: RosterEntry[];
  conflicts: Conflict[];
}

function key(employeeId: string, date: string): string {
  return `${employeeId}|${date}`;
}

export function assignWeeklyOffs(
  input: SchedulingInput,
  demand: DemandPlan,
  availability: AvailabilityContext,
  assignment: AssignmentResult,
): OffsResult {
  const entries = [...assignment.entries];
  const entryKeys = new Set(entries.map((entry) => key(entry.employeeId, entry.date)));
  const conflicts: Conflict[] = [];
  const employees = [...input.employees].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const monthDays = demand.dates;
  const daySet = new Set(monthDays);

  const workingDatesByEmployee = new Map<string, Set<string>>();
  const nonWorkingEntriesByEmployee = new Map<string, RosterEntry[]>();
  for (const entry of entries) {
    if (entry.status === "working") {
      let set = workingDatesByEmployee.get(entry.employeeId);
      if (!set) {
        set = new Set<string>();
        workingDatesByEmployee.set(entry.employeeId, set);
      }
      set.add(entry.date);
    } else {
      const list = nonWorkingEntriesByEmployee.get(entry.employeeId);
      if (list) list.push(entry);
      else nonWorkingEntriesByEmployee.set(entry.employeeId, [entry]);
    }
  }

  // Weekend-off credit is measured from the entries we already have. Rotating
  // patterns should give the next weekend off to people who have had fewer.
  const weekendCredits = new Map<string, number>();
  for (const employee of employees) {
    let count = 0;
    for (const entry of nonWorkingEntriesByEmployee.get(employee.id) ?? []) {
      if (entry.status !== "weekly_off") continue;
      const weekday = weekdayOf(entry.date);
      if (weekday === 0 || weekday === 6) count += 1;
    }
    weekendCredits.set(employee.id, count);
  }
  const averageWeekendCredit =
    employees.length === 0
      ? 0
      : employees.reduce((sum, employee) => sum + (weekendCredits.get(employee.id) ?? 0), 0) /
        employees.length;

  function hasEntry(employeeId: string, date: string): boolean {
    return entryKeys.has(key(employeeId, date));
  }

  function isWorking(employeeId: string, date: string): boolean {
    return workingDatesByEmployee.get(employeeId)?.has(date) ?? false;
  }

  function isOffOrFree(employeeId: string, date: string): boolean {
    if (!daySet.has(date)) return false;
    return !isWorking(employeeId, date);
  }

  /**
   * A free day on which this employee is the only eligible resource for an
   * unmet operating requirement must not be *chosen* as an off. (If coverage
   * already failed there, the day still ends up off; the coverage gap remains
   * the reported defect.)
   */
  function isSoleResourceForGap(employeeId: string, date: string): boolean {
    for (const requirement of demand.requirementsByDate.get(date) ?? []) {
      const gap = assignment.gapsByRequirement.get(requirement.id) ?? 0;
      if (gap <= 0) continue;
      if (
        requirement.eligibleEmployeeIds.length === 1 &&
        requirement.eligibleEmployeeIds[0] === employeeId
      ) {
        return true;
      }
    }
    return false;
  }

  function findNearestOffDate(
    employeeId: string,
    aroundDate: string,
  ): string | undefined {
    // Search ±1..3 days, nearest first, forward before backward on ties.
    const offsets = [1, -1, 2, -2, 3, -3];
    for (const offset of offsets) {
      const candidate = addDays(aroundDate, offset);
      if (!daySet.has(candidate)) continue;
      if (isOffOrFree(employeeId, candidate)) return candidate;
    }
    return undefined;
  }

  for (const employee of employees) {
    const weekDays = new Map<string, string[]>();
    for (const date of monthDays) {
      const week = isoWeekKey(date);
      const list = weekDays.get(week);
      if (list) list.push(date);
      else weekDays.set(week, [date]);
    }

    for (const week of [...weekDays.keys()].sort()) {
      const dates = weekDays.get(week) ?? [];
      const freeDates = dates.filter((date) => !hasEntry(employee.id, date));
      const offCount = dates.filter(
        (date) => hasEntry(employee.id, date) && !isWorking(employee.id, date),
      ).length;
      const needed = Math.max(0, input.rules.minWeeklyOffs - offCount);

      if (needed > 0 && freeDates.length > 0) {
        const credit = weekendCredits.get(employee.id) ?? 0;
        const rank = (date: string): number => {
          const weekday = weekdayOf(date);
          const isWeekend = weekday === 0 || weekday === 6;
          let value = 0;
          if (employee.preferredOffWeekdays.includes(weekday)) value -= 10;
          if (employee.offPattern === "rotating") {
            if (isWeekend && credit <= averageWeekendCredit) value -= 5;
            if (!isWeekend && credit > averageWeekendCredit) value -= 1;
          }
          return value;
        };

        const candidates = freeDates
          .filter((date) => !isSoleResourceForGap(employee.id, date))
          .sort((a, b) => {
            const ra = rank(a);
            const rb = rank(b);
            if (ra !== rb) return ra - rb;
            return a < b ? -1 : a > b ? 1 : 0;
          });

        // Mark the deliberate weekly-off picks now. The final pass below turns
        // every other remaining free day into a weekly_off as well, so this
        // selection mainly drives preference/rotation reporting.
        for (const date of candidates.slice(0, needed)) {
          entries.push({
            employeeId: employee.id,
            date,
            status: "weekly_off",
            brandProcessId: null,
            locked: false,
          });
          entryKeys.add(key(employee.id, date));
        }
      }

      // Report a preferred weekday that had to be worked. We only report it
      // when a nearby alternative off day exists, so we do not double-report
      // the same condition as WEEKLY_OFF_VIOLATION.
      for (const date of dates) {
        if (!employee.preferredOffWeekdays.includes(weekdayOf(date))) continue;
        if (!isWorking(employee.id, date)) continue;

        const shiftedTo = findNearestOffDate(employee.id, date);
        if (!shiftedTo) continue;

        conflicts.push({
          id: `PREFERRED_OFF_OVERRIDDEN:${employee.id}:${date}`,
          code: "PREFERRED_OFF_OVERRIDDEN",
          severity: "info",
          date,
          employeeId: employee.id,
          message: `${employee.name}'s preferred weekly off on ${longDate(date)} was overridden for coverage; the nearest alternative off day is ${longDate(shiftedTo)}.`,
          detail: "Coverage is mandatory; the weekly-off pattern is a preference.",
          meta: { preferredDate: date, shiftedTo },
        });
      }
    }
  }

  // Final pass: every remaining non-working day is a weekly_off, not a blank.
  // This makes the roster explicit and makes "why is nobody working?" obvious.
  const finalEntries = [...entries];
  for (const employee of employees) {
    for (const date of monthDays) {
      if (hasEntry(employee.id, date)) continue;
      if (availability.isBlocked(employee.id, date)) continue;
      finalEntries.push({
        employeeId: employee.id,
        date,
        status: "weekly_off",
        brandProcessId: null,
        locked: false,
      });
    }
  }

  return { entries: finalEntries, conflicts };
}
