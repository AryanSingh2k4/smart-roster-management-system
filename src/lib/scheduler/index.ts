/**
 * Scheduler orchestrator.
 *
 * Pipeline:
 *   0. structural feasibility (arithmetic, before we generate anything)
 *   1. hard offs (leave / unavailability / holiday) + locked entries
 *   2. demand sheet
 *   3. coverage allocation (MRV + weighted scoring)
 *   4. derived weekly offs
 *   5. validation
 *   6. repair suggestions
 *
 * The whole folder is pure: same input + seed => byte-identical output.
 */

import { longDate } from "@/lib/dates";
import type {
  Conflict,
  GenerateResult,
  PlanStats,
  RosterEntry,
  SchedAssignment,
  SchedBrandProcess,
  SchedulingInput,
} from "./types";
import { SchedulerInputError } from "./types";
import { buildCalendarIndex } from "./calendar";
import {
  assignmentCoversDate,
  buildDemand,
  type DemandPlan,
  type DemandRequirement,
} from "./demand";
import { buildAvailability, entryKey, type AvailabilityContext } from "./availability";
import { assignCoverage } from "./assign";
import { assignWeeklyOffs } from "./offs";
import { validateRoster as validateRosterInternal } from "./validate";
import { attachRepairSuggestions } from "./repair";
import { coverageByBpDate } from "./coverage";

function checkStructuralFeasibility(
  input: SchedulingInput,
  demand: DemandPlan,
  availability: AvailabilityContext,
): Conflict[] {
  const conflicts: Conflict[] = [];
  const employeesById = new Map(input.employees.map((employee) => [employee.id, employee]));

  const brandProcessesByBrand = new Map<string, SchedBrandProcess[]>();
  const brandNameById = new Map<string, string>();
  for (const bp of input.brandProcesses) {
    const list = brandProcessesByBrand.get(bp.brandId);
    if (list) list.push(bp);
    else brandProcessesByBrand.set(bp.brandId, [bp]);
    if (!brandNameById.has(bp.brandId)) brandNameById.set(bp.brandId, bp.brandName);
  }

  const requirementsByBrandDate = new Map<string, Map<string, DemandRequirement[]>>();
  for (const requirement of demand.requirements) {
    const brandId = requirement.brandProcess.brandId;
    let byDate = requirementsByBrandDate.get(brandId);
    if (!byDate) {
      byDate = new Map<string, DemandRequirement[]>();
      requirementsByBrandDate.set(brandId, byDate);
    }
    const list = byDate.get(requirement.date);
    if (list) list.push(requirement);
    else byDate.set(requirement.date, [requirement]);
  }

  const assignmentsByBp = new Map<string, SchedAssignment[]>();
  const assignmentsByEmployeeBp = new Map<string, SchedAssignment[]>();
  for (const assignment of input.assignments) {
    if (!employeesById.has(assignment.employeeId)) continue;
    const bpList = assignmentsByBp.get(assignment.brandProcessId);
    if (bpList) bpList.push(assignment);
    else assignmentsByBp.set(assignment.brandProcessId, [assignment]);

    const empKey = `${assignment.employeeId}|${assignment.brandProcessId}`;
    const empList = assignmentsByEmployeeBp.get(empKey);
    if (empList) empList.push(assignment);
    else assignmentsByEmployeeBp.set(empKey, [assignment]);
  }

  const days = demand.dates;
  if (days.length === 0) return conflicts;
  const firstDay = days[0];
  const lastDay = days[days.length - 1];

  function isAssigned(employeeId: string, bpId: string, date: string): boolean {
    const list = assignmentsByEmployeeBp.get(`${employeeId}|${bpId}`);
    return list != null && list.some((assignment) => assignmentCoversDate(assignment, date));
  }

  /**
   * Minimum number of distinct employees needed to satisfy every brand-process
   * requirement on one day. Subset enumeration is intentional: brand teams are
   * small (typically <=6), and it handles shared employees exactly.
   */
  function minimumEmployeesForDay(
    requirements: DemandRequirement[],
    assigneeBpSets: Set<string>[],
  ): number {
    if (requirements.length === 0) return 0;
    const fallback = requirements.reduce((sum, req) => sum + req.required, 0);
    const n = assigneeBpSets.length;
    if (n === 0) return fallback;

    let best = Number.POSITIVE_INFINITY;
    const totalMasks = 1 << n;
    for (let mask = 0; mask < totalMasks; mask += 1) {
      let size = 0;
      for (let bits = mask; bits !== 0; bits &= bits - 1) size += 1;
      if (size >= best) continue;

      let feasible = true;
      for (const requirement of requirements) {
        let count = 0;
        for (let index = 0; index < n; index += 1) {
          if (
            (mask & (1 << index)) !== 0 &&
            assigneeBpSets[index].has(requirement.brandProcess.id)
          ) {
            count += 1;
          }
        }
        if (count < requirement.required) {
          feasible = false;
          break;
        }
      }
      if (feasible) best = size;
    }

    // If even all assignees cannot satisfy the day's demand, fall back to the
    // total person-slots. That is a conservative lower bound and guarantees the
    // arithmetic shortage is visible in the structural check.
    return best === Number.POSITIVE_INFINITY ? fallback : best;
  }

  for (const brandId of [...brandProcessesByBrand.keys()].sort()) {
    const brandBps = brandProcessesByBrand.get(brandId) ?? [];
    const requirementsByDate = requirementsByBrandDate.get(brandId);
    if (!requirementsByDate || requirementsByDate.size === 0) continue;

    const operatingDates = [...requirementsByDate.keys()].sort();
    const operatingDays = operatingDates.length;
    if (operatingDays === 0) continue;

    const brandName = brandNameById.get(brandId) ?? brandId;
    const firstBpId = [...brandBps].map((bp) => bp.id).sort()[0];

    // Union of employees assigned to this brand, restricted to assignments
    // that overlap the month.
    const assignedEmployeeIds = new Set<string>();
    for (const bp of brandBps) {
      for (const assignment of assignmentsByBp.get(bp.id) ?? []) {
        if (assignment.effectiveFrom && assignment.effectiveFrom > lastDay) continue;
        if (assignment.effectiveTo && assignment.effectiveTo < firstDay) continue;
        assignedEmployeeIds.add(assignment.employeeId);
      }
    }
    const sortedAssignees = [...assignedEmployeeIds].sort();

    let requiredPersonDays = 0;
    for (const date of operatingDates) {
      const requirements = requirementsByDate.get(date) ?? [];
      if (requirements.length === 0) continue;

      const assigneeBpSets: Set<string>[] = [];
      for (const employeeId of sortedAssignees) {
        const bpIds = new Set<string>();
        for (const requirement of requirements) {
          if (isAssigned(employeeId, requirement.brandProcess.id, date)) {
            bpIds.add(requirement.brandProcess.id);
          }
        }
        if (bpIds.size > 0) assigneeBpSets.push(bpIds);
      }
      requiredPersonDays += minimumEmployeesForDay(requirements, assigneeBpSets);
    }

    if (requiredPersonDays <= 0) continue;

    if (sortedAssignees.length === 0) {
      conflicts.push({
        id: `STRUCTURAL_INFEASIBLE:${brandId}`,
        code: "STRUCTURAL_INFEASIBLE",
        severity: "blocking",
        date: null,
        brandProcessId: firstBpId,
        message: `Needs ${requiredPersonDays} person-days for ${brandName}, but only 0 are available (0 employees).`,
        detail: `${operatingDays} operating day(s) across ${brandBps.length} process(es) in ${input.month}.`,
        meta: {
          brandId,
          requiredPersonDays,
          availablePersonDays: 0,
          employees: 0,
          operatingDays,
        },
      });
      continue;
    }

    // Expected weekly offs are based on the brand's operating window. A brand
    // that does not operate a full week can put the weekly off on a closed day,
    // so only the offs that cannot fit on non-operating days reduce supply.
    const expectedWeeks = operatingDays < 7 ? 0 : Math.ceil(operatingDays / 7);
    const nonOperatingDays = Math.max(0, days.length - operatingDays);
    let availablePersonDays = 0;
    let approvedLeaveDays = 0;
    const offsPerWeek: number[] = [];

    for (const employeeId of sortedAssignees) {
      const employee = employeesById.get(employeeId);
      if (!employee) continue;

      const weeklyOffs = Math.max(
        input.rules.minWeeklyOffs,
        Math.max(0, 7 - (employee.maxDaysPerWeek ?? 7)),
      );
      offsPerWeek.push(weeklyOffs);

      const expectedOffs = Math.min(operatingDays, expectedWeeks * weeklyOffs);
      const offsOnOperatingDays = Math.max(0, expectedOffs - nonOperatingDays);
      const leaveDays = operatingDates.reduce(
        (count, date) =>
          availability.leaveByKey.has(entryKey(employeeId, date))
            ? count + 1
            : count,
        0,
      );
      approvedLeaveDays += leaveDays;

      availablePersonDays += Math.max(
        0,
        operatingDays - offsOnOperatingDays - leaveDays,
      );
    }

    if (requiredPersonDays <= availablePersonDays) continue;

    const minOffs = offsPerWeek.length > 0 ? Math.min(...offsPerWeek) : 0;
    const maxOffs = offsPerWeek.length > 0 ? Math.max(...offsPerWeek) : 0;
    const offsLabel =
      minOffs === maxOffs
        ? `${minOffs} weekly off${minOffs === 1 ? "" : "s"}`
        : "variable weekly offs";
    const employeeLabel = `${sortedAssignees.length} employee${
      sortedAssignees.length === 1 ? "" : "s"
    }`;

    conflicts.push({
      id: `STRUCTURAL_INFEASIBLE:${brandId}`,
      code: "STRUCTURAL_INFEASIBLE",
      severity: "blocking",
      date: null,
      brandProcessId: firstBpId,
      message: `Needs ${requiredPersonDays} person-days for ${brandName} but only ${availablePersonDays} are available (${employeeLabel}, ${offsLabel}).`,
      detail: `${operatingDays} operating day(s) across ${brandBps.length} process(es); ${expectedWeeks} expected week(s); ${approvedLeaveDays} approved leave day(s) deducted.`,
      meta: {
        brandId,
        requiredPersonDays,
        availablePersonDays,
        employees: sortedAssignees.length,
        operatingDays,
        expectedWeeks,
        approvedLeaveDays,
        minWeeklyOffs: input.rules.minWeeklyOffs,
      },
    });
  }

  return conflicts;
}

const STATUS_ORDER: Record<RosterEntry["status"], number> = {
  working: 0,
  weekly_off: 1,
  leave: 2,
  comp_off: 3,
  holiday: 4,
  unavailable: 5,
};

function sortEntries(entries: RosterEntry[]): RosterEntry[] {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.employeeId !== b.employeeId) return a.employeeId < b.employeeId ? -1 : 1;
    if (a.status !== b.status) return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    const abp = a.brandProcessId ?? "";
    const bbp = b.brandProcessId ?? "";
    if (abp !== bbp) return abp < bbp ? -1 : 1;
    if (a.locked !== b.locked) return a.locked ? -1 : 1;
    return 0;
  });
}

export function generateRoster(input: SchedulingInput): GenerateResult {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)) {
    throw new SchedulerInputError(
      `Invalid month "${input.month}", expected YYYY-MM`,
    );
  }

  const calendar = buildCalendarIndex(input.holidays, input.exceptions);
  const demand = buildDemand(input, calendar);
  const availability = buildAvailability(input, calendar, demand.dates);

  // Phase 0. Purely arithmetic; it does not stop generation. A roster with a
  // structural warning is still useful for showing the manager the gap.
  const structuralConflicts = checkStructuralFeasibility(input, demand, availability);

  // Phases 1–3.
  const assignment = assignCoverage(input, demand, availability);

  // Phase 4.
  const offs = assignWeeklyOffs(input, demand, availability, assignment);
  const entries = sortEntries(offs.entries);

  // Phase 5.
  const validationConflicts = validateRosterInternal(
    input,
    calendar,
    demand,
    availability,
    entries,
    {
      coverageConflictKeys: assignment.coverageConflictKeys,
      phaseConflicts: offs.conflicts,
    },
  );
  const allConflicts = [
    ...structuralConflicts,
    ...assignment.conflicts,
    ...validationConflicts,
  ];

  // Phase 6.
  const conflicts = attachRepairSuggestions(
    allConflicts,
    input,
    demand,
    availability,
    entries,
  );

  const personDays = entries.filter((entry) => entry.status === "working").length;
  const employeesScheduled = new Set(
    entries
      .filter((entry) => entry.status === "working")
      .map((entry) => entry.employeeId),
  ).size;

  const stats: PlanStats = {
    operatingSlots: demand.operatingSlots,
    coveredSlots: assignment.coveredSlots,
    coverageRate:
      demand.operatingSlots === 0
        ? 0
        : assignment.coveredSlots / demand.operatingSlots,
    totalConflicts: conflicts.length,
    blocking: conflicts.filter((conflict) => conflict.severity === "blocking").length,
    warning: conflicts.filter((conflict) => conflict.severity === "warning").length,
    info: conflicts.filter((conflict) => conflict.severity === "info").length,
    personDays,
    employeesScheduled,
  };

  return { entries, conflicts, stats };
}

/**
 * Revalidate an already-materialised roster (e.g. after a manual edit).
 * This overload-shaped convenience export keeps the app layer from having to
 * rebuild the demand/availability context itself.
 */
export function validateRoster(
  input: SchedulingInput,
  entries: RosterEntry[],
): Conflict[] {
  const calendar = buildCalendarIndex(input.holidays, input.exceptions);
  const demand = buildDemand(input, calendar);
  const availability = buildAvailability(input, calendar, demand.dates);
  // A stored roster must still report arithmetic impossibilities, not only the
  // per-day rule violations. Otherwise a persisted roster looks healthier than
  // the same roster freshly generated.
  const structural = checkStructuralFeasibility(input, demand, availability);
  return [
    ...structural,
    ...validateRosterInternal(input, calendar, demand, availability, entries),
  ];
}

/**
 * Stats for a stored/edited roster. `generateRoster` computes its own stats as
 * part of the pipeline; this helper exists for the read path (`getRosterView`).
 */
export function computeStats(
  input: SchedulingInput,
  entries: RosterEntry[],
  conflictsOverride?: Conflict[],
): PlanStats {
  const calendar = buildCalendarIndex(input.holidays, input.exceptions);
  const demand = buildDemand(input, calendar);
  const availability = buildAvailability(input, calendar, demand.dates);

  const coverage = coverageByBpDate(input, entries);
  let coveredSlots = 0;
  for (const requirement of demand.requirements) {
    const actual = coverage.get(`${requirement.brandProcess.id}|${requirement.date}`);
    coveredSlots += Math.min(requirement.required, actual ?? 0);
  }

  const conflicts =
    conflictsOverride ??
    validateRosterInternal(input, calendar, demand, availability, entries);
  const personDays = entries.filter((entry) => entry.status === "working").length;
  const employeesScheduled = new Set(
    entries
      .filter((entry) => entry.status === "working")
      .map((entry) => entry.employeeId),
  ).size;

  return {
    operatingSlots: demand.operatingSlots,
    coveredSlots,
    coverageRate:
      demand.operatingSlots === 0 ? 0 : coveredSlots / demand.operatingSlots,
    totalConflicts: conflicts.length,
    blocking: conflicts.filter((conflict) => conflict.severity === "blocking").length,
    warning: conflicts.filter((conflict) => conflict.severity === "warning").length,
    info: conflicts.filter((conflict) => conflict.severity === "info").length,
    personDays,
    employeesScheduled,
  };
}

/** Re-exported so callers can reuse the exact coverage semantics. */
export { coverageByBpDate };

/** Handy for consumers that want to show a conflict date without re-importing dates. */
export function conflictDateLabel(date: string): string {
  return longDate(date);
}
