/**
 * Demand sheet: how many people does each operating brand-process need on
 * each date, and who is *eligible* (by assignment) to supply that demand?
 *
 * Keeping eligibility here means the allocator never has to re-derive
 * effective-dated assignments, and the UI can render the same demand sheet.
 */

import { eachDayOfMonth } from "@/lib/dates";
import type { SchedAssignment, SchedBrandProcess, SchedulingInput } from "./types";
import type { CalendarIndex } from "./calendar";

export interface DemandRequirement {
  /** Stable key: `${brandProcessId}|${date}`. */
  id: string;
  brandProcess: SchedBrandProcess;
  date: string;
  required: number;
  /** Deduped by employee; active assignment for this date. */
  eligibleAssignments: Map<string, SchedAssignment>;
  eligibleEmployeeIds: string[];
}

export interface DemandPlan {
  dates: string[];
  requirementsByDate: Map<string, DemandRequirement[]>;
  /** Sorted by date, then brand-process id. */
  requirements: DemandRequirement[];
  /** Sum of required headcount over operating days (person-day slots). */
  operatingSlots: number;
}

export function assignmentCoversDate(assignment: SchedAssignment, date: string): boolean {
  if (assignment.effectiveFrom && assignment.effectiveFrom > date) return false;
  if (assignment.effectiveTo && assignment.effectiveTo < date) return false;
  return true;
}

/** Prefer the primary assignment, then the heaviest one, for a duplicate pair. */
function betterAssignment(current: SchedAssignment, next: SchedAssignment): SchedAssignment {
  if (next.isPrimary && !current.isPrimary) return next;
  if (next.isPrimary === current.isPrimary && next.weight > current.weight) return next;
  return current;
}

export function buildDemand(input: SchedulingInput, calendar: CalendarIndex): DemandPlan {
  const dates = eachDayOfMonth(input.month);
  const employeeIds = new Set(input.employees.map((employee) => employee.id));

  // Sort once so even pathological duplicate assignments produce stable output.
  const assignments = [...input.assignments].sort((a, b) => {
    if (a.employeeId !== b.employeeId) return a.employeeId < b.employeeId ? -1 : 1;
    if (a.brandProcessId !== b.brandProcessId) {
      return a.brandProcessId < b.brandProcessId ? -1 : 1;
    }
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return b.weight - a.weight;
  });

  const assignmentsByBp = new Map<string, SchedAssignment[]>();
  for (const assignment of assignments) {
    if (!employeeIds.has(assignment.employeeId)) continue;
    const list = assignmentsByBp.get(assignment.brandProcessId);
    if (list) list.push(assignment);
    else assignmentsByBp.set(assignment.brandProcessId, [assignment]);
  }

  const requirementsByDate = new Map<string, DemandRequirement[]>();
  const requirements: DemandRequirement[] = [];
  let operatingSlots = 0;

  for (const date of dates) {
    const dayRequirements: DemandRequirement[] = [];

    for (const brandProcess of input.brandProcesses) {
      const required = calendar.requiredHeadcount(brandProcess, date);
      if (required <= 0) continue;

      const eligibleAssignments = new Map<string, SchedAssignment>();
      for (const assignment of assignmentsByBp.get(brandProcess.id) ?? []) {
        if (!assignmentCoversDate(assignment, date)) continue;
        const current = eligibleAssignments.get(assignment.employeeId);
        eligibleAssignments.set(
          assignment.employeeId,
          current ? betterAssignment(current, assignment) : assignment,
        );
      }

      const eligibleEmployeeIds = [...eligibleAssignments.keys()].sort();
      const requirement: DemandRequirement = {
        id: `${brandProcess.id}|${date}`,
        brandProcess,
        date,
        required,
        eligibleAssignments,
        eligibleEmployeeIds,
      };

      dayRequirements.push(requirement);
      requirements.push(requirement);
      operatingSlots += required;
    }

    dayRequirements.sort((a, b) =>
      a.brandProcess.id < b.brandProcess.id
        ? -1
        : a.brandProcess.id > b.brandProcess.id
          ? 1
          : 0,
    );
    requirementsByDate.set(date, dayRequirements);
  }

  requirements.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.brandProcess.id < b.brandProcess.id
      ? -1
      : a.brandProcess.id > b.brandProcess.id
        ? 1
        : 0;
  });

  return { dates, requirementsByDate, requirements, operatingSlots };
}
