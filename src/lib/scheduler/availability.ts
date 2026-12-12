/**
 * Supply calendar / Phase 1 hard offs.
 *
 * Leave and explicit unavailability are unambiguous. Holidays are subtler:
 * a brand on a 365 calendar can operate on a public holiday, so an employee
 * who is eligible for an operating brand-process that day must stay available.
 * We therefore only turn a holiday into a hard off when the employee has no
 * operating assignment to fall into.
 */

import { eachDayOfMonth } from "@/lib/dates";
import type {
  RosterEntry,
  SchedLeave,
  SchedulingInput,
} from "./types";
import type { CalendarIndex } from "./calendar";

export interface LeaveInfo {
  status: "leave" | "comp_off";
  leave: SchedLeave;
}

export interface AvailabilityContext {
  /** `${employeeId}|${date}` -> approved leave info. */
  leaveByKey: Map<string, LeaveInfo>;
  unavailableKeys: Set<string>;
  holidayKeys: Set<string>;
  lockedKeys: Set<string>;
  /** Union of leave, unavailable, holiday and locked keys. */
  blockedKeys: Set<string>;
  hardEntries: RosterEntry[];
  lockedEntries: RosterEntry[];
  isBlocked(employeeId: string, date: string): boolean;
  leaveFor(employeeId: string, date: string): LeaveInfo | undefined;
}

export function entryKey(employeeId: string, date: string): string {
  return `${employeeId}|${date}`;
}

export function buildAvailability(
  input: SchedulingInput,
  calendar: CalendarIndex,
  dates: string[] = eachDayOfMonth(input.month),
): AvailabilityContext {
  const daySet = new Set(dates);
  const employees = [...input.employees].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const employeeIds = new Set(employees.map((employee) => employee.id));
  const bpById = new Map(input.brandProcesses.map((bp) => [bp.id, bp]));

  const assignmentsByEmployee = new Map<string, typeof input.assignments>();
  for (const assignment of input.assignments) {
    if (!employeeIds.has(assignment.employeeId)) continue;
    const list = assignmentsByEmployee.get(assignment.employeeId);
    if (list) list.push(assignment);
    else assignmentsByEmployee.set(assignment.employeeId, [assignment]);
  }
  for (const list of assignmentsByEmployee.values()) {
    list.sort((a, b) =>
      a.brandProcessId < b.brandProcessId
        ? -1
        : a.brandProcessId > b.brandProcessId
          ? 1
          : 0,
    );
  }

  // Leave is a status, not just a boolean: comp-off leave type gets its own
  // entry status so the UI can distinguish it from planned leave.
  const leaveByKey = new Map<string, LeaveInfo>();
  const approvedLeaves = input.leaves
    .filter((leave) => leave.status === "approved")
    .sort((a, b) => {
      if (a.employeeId !== b.employeeId) return a.employeeId < b.employeeId ? -1 : 1;
      if (a.fromDate !== b.fromDate) return a.fromDate < b.fromDate ? -1 : 1;
      if (a.toDate !== b.toDate) return a.toDate < b.toDate ? -1 : 1;
      return a.type < b.type ? -1 : a.type > b.type ? 1 : 0;
    });

  for (const leave of approvedLeaves) {
    if (!employeeIds.has(leave.employeeId)) continue;
    const status: LeaveInfo["status"] = leave.type === "comp_off" ? "comp_off" : "leave";
    for (const date of dates) {
      if (date < leave.fromDate || date > leave.toDate) continue;
      const key = entryKey(leave.employeeId, date);
      const existing = leaveByKey.get(key);
      // Overlapping approved leave is unusual; prefer comp-off because it is
      // the more specific entitlement. Otherwise first-by-date wins.
      if (!existing || (existing.status === "leave" && status === "comp_off")) {
        leaveByKey.set(key, { status, leave });
      }
    }
  }

  const unavailableKeys = new Set<string>();
  for (const override of input.overrides) {
    if (override.isAvailable) continue;
    if (!employeeIds.has(override.employeeId)) continue;
    if (!daySet.has(override.date)) continue;
    unavailableKeys.add(entryKey(override.employeeId, override.date));
  }

  // Locked entries are human decisions. They suppress generated hard statuses
  // for the same employee/date, even when that produces a validation conflict
  // (e.g. a locked "working" entry over approved leave).
  const lockedKeys = new Set<string>();
  const lockedEntries: RosterEntry[] = [];
  for (const locked of input.lockedEntries) {
    if (!employeeIds.has(locked.employeeId)) continue;
    if (!daySet.has(locked.date)) continue;
    const key = entryKey(locked.employeeId, locked.date);
    lockedKeys.add(key);
    lockedEntries.push({
      employeeId: locked.employeeId,
      date: locked.date,
      status: locked.status,
      brandProcessId: locked.brandProcessId ?? null,
      locked: true,
    });
  }

  const holidayKeys = new Set<string>();
  const hardEntries: RosterEntry[] = [];

  for (const date of dates) {
    const scopes = calendar.holidayScopes(date);
    for (const employee of employees) {
      const key = entryKey(employee.id, date);
      if (lockedKeys.has(key)) continue;

      const leave = leaveByKey.get(key);
      if (leave) {
        hardEntries.push({
          employeeId: employee.id,
          date,
          status: leave.status,
          brandProcessId: null,
          locked: false,
          note: "Approved leave",
        });
        continue;
      }

      if (unavailableKeys.has(key)) {
        hardEntries.push({
          employeeId: employee.id,
          date,
          status: "unavailable",
          brandProcessId: null,
          locked: false,
        });
        continue;
      }

      if (!scopes) continue;

      const activeAssignments = (assignmentsByEmployee.get(employee.id) ?? []).filter(
        (assignment) =>
          (!assignment.effectiveFrom || assignment.effectiveFrom <= date) &&
          (!assignment.effectiveTo || assignment.effectiveTo >= date),
      );

      const brandMatchesHoliday =
        scopes.has("global") ||
        activeAssignments.some((assignment) => {
          const bp = bpById.get(assignment.brandProcessId);
          return bp != null && scopes.has(bp.brandId);
        });

      if (!brandMatchesHoliday) continue;

      // If *any* operating brand-process could use them, the holiday is not a
      // hard off. Coverage may still leave them idle — that becomes a weekly
      // off later, not a holiday.
      const hasOperatingAssignment = activeAssignments.some((assignment) => {
        const bp = bpById.get(assignment.brandProcessId);
        return bp != null && calendar.isOperating(bp, date);
      });
      if (hasOperatingAssignment) continue;

      holidayKeys.add(key);
      hardEntries.push({
        employeeId: employee.id,
        date,
        status: "holiday",
        brandProcessId: null,
        locked: false,
        note: "Holiday",
      });
    }
  }

  const blockedKeys = new Set<string>([
    ...leaveByKey.keys(),
    ...unavailableKeys,
    ...holidayKeys,
    ...lockedKeys,
  ]);

  return {
    leaveByKey,
    unavailableKeys,
    holidayKeys,
    lockedKeys,
    blockedKeys,
    hardEntries,
    lockedEntries,
    isBlocked(employeeId, date) {
      return blockedKeys.has(entryKey(employeeId, date));
    },
    leaveFor(employeeId, date) {
      return leaveByKey.get(entryKey(employeeId, date));
    },
  };
}
