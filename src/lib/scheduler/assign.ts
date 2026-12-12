/**
 * Phase 3 — coverage allocation.
 *
 * Greedy, scarcity-first (MRV) assignment. The subtle requirements:
 *  - locked entries are already committed and must be treated as busy;
 *  - one employee can only work one brand-process per date;
 *  - the scoring is deterministic (seeded hash tie-break), so regeneration is
 *    safe and diffable.
 */

import { addDays, isoWeekKey, longDate, weekdayOf } from "@/lib/dates";
import type {
  Conflict,
  RosterEntry,
  SchedEmployee,
  SchedulingInput,
} from "./types";
import type { DemandPlan, DemandRequirement } from "./demand";
import type { AvailabilityContext } from "./availability";
import { coverageByBpDate } from "./coverage";

export interface AssignmentResult {
  entries: RosterEntry[];
  conflicts: Conflict[];
  coveredByRequirement: Map<string, number>;
  gapsByRequirement: Map<string, number>;
  coveredSlots: number;
  workingDaysByEmployee: Map<string, number>;
  /** `${brandProcessId}|${date}` keys already reported as coverage gaps. */
  coverageConflictKeys: Set<string>;
  busyByDate: Map<string, Set<string>>;
}

interface ScoreParts {
  score: number;
  tie: number;
}

/** xmur3-style string hash — tiny, deterministic and dependency-free. */
function xmur3(value: string): number {
  let h = 1779033703 ^ value.length;
  for (let i = 0; i < value.length; i += 1) {
    h = Math.imul(h ^ value.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

function hashTieBreak(seed: number, employeeId: string, date: string): number {
  return xmur3(`${seed}|${employeeId}|${date}`);
}

function entryKey(date: string, employeeId: string): string {
  return `${date}|${employeeId}`;
}

export function assignCoverage(
  input: SchedulingInput,
  demand: DemandPlan,
  availability: AvailabilityContext,
): AssignmentResult {
  const employees = [...input.employees].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
  const bpById = new Map(input.brandProcesses.map((bp) => [bp.id, bp]));
  const employeeCount = Math.max(1, employees.length);

  const entries: RosterEntry[] = [
    ...availability.hardEntries,
    ...availability.lockedEntries,
  ];

  const busyByDate = new Map<string, Set<string>>();
  const workingByDate = new Map<string, RosterEntry[]>();
  const workingByEmployeeDate = new Map<string, RosterEntry[]>();

  function markBusy(date: string, employeeId: string): void {
    let set = busyByDate.get(date);
    if (!set) {
      set = new Set<string>();
      busyByDate.set(date, set);
    }
    set.add(employeeId);
  }

  function registerWorkingEntry(entry: RosterEntry): void {
    const byDate = workingByDate.get(entry.date);
    if (byDate) byDate.push(entry);
    else workingByDate.set(entry.date, [entry]);

    const key = entryKey(entry.date, entry.employeeId);
    const byEmployee = workingByEmployeeDate.get(key);
    if (byEmployee) byEmployee.push(entry);
    else workingByEmployeeDate.set(key, [entry]);
  }

  for (const entry of entries) {
    markBusy(entry.date, entry.employeeId);
    if (entry.status === "working") registerWorkingEntry(entry);
  }

  // Brand-wide coverage index. Locked entries are included immediately, so a
  // locked sibling-process entry satisfies its siblings before we allocate.
  let coverage = coverageByBpDate(input, entries);

  const workingDaysSoFar = new Map<string, number>();
  const prevConsecutive = new Map<string, number>();
  /** employeeId -> ISO week -> brand ids already worked that week. */
  const weekBrands = new Map<string, Map<string, Set<string>>>();
  let totalWorkingDaysSoFar = 0;

  const coveredByRequirement = new Map<string, number>();
  const gapsByRequirement = new Map<string, number>();
  const coverageConflictKeys = new Set<string>();
  const conflicts: Conflict[] = [];
  const maxConsecutiveDays = Math.max(1, input.rules.maxConsecutiveDays);

  function workedSameBrandProcessPreviousDay(
    employeeId: string,
    brandProcessId: string,
    date: string,
  ): boolean {
    const previous = addDays(date, -1);
    const list = workingByEmployeeDate.get(entryKey(previous, employeeId));
    return list != null && list.some((entry) => entry.brandProcessId === brandProcessId);
  }

  function wouldExceedConsecutiveLimit(employeeId: string): boolean {
    return (prevConsecutive.get(employeeId) ?? 0) + 1 > maxConsecutiveDays;
  }

  function scoreCandidate(
    employee: SchedEmployee,
    requirement: DemandRequirement,
    date: string,
    candidateCount: number,
    teamAverage: number,
  ): ScoreParts {
    let score = 0;

    // A requirement with a single available candidate is the most fragile
    // thing on the board; protect it strongly.
    if (candidateCount === 1) score += 100;

    const assignment = requirement.eligibleAssignments.get(employee.id);
    if (assignment?.isPrimary) score += 30;

    if (
      workedSameBrandProcessPreviousDay(
        employee.id,
        requirement.brandProcess.id,
        date,
      )
    ) {
      score += 10;
    }

    const load = workingDaysSoFar.get(employee.id) ?? 0;
    score -= 2 * (load - teamAverage);

    if (wouldExceedConsecutiveLimit(employee.id)) score -= 20;

    if (employee.preferredOffWeekdays.includes(weekdayOf(date))) score -= 15;

    const week = weekBrands.get(employee.id)?.get(isoWeekKey(date));
    if (week) {
      for (const brandId of week) {
        if (brandId !== requirement.brandProcess.brandId) score -= 5;
      }
    }

    return { score, tie: hashTieBreak(input.seed, employee.id, date) };
  }

  for (const date of demand.dates) {
    const teamAverage = totalWorkingDaysSoFar / employeeCount;
    const dayRequirements = [...(demand.requirementsByDate.get(date) ?? [])];

    // Keep a reference to the *stored* set: markBusy() mutates it as we commit
    // picks, and the next candidate scan must see those picks immediately.
    let busy = busyByDate.get(date);
    if (!busy) {
      busy = new Set<string>();
      busyByDate.set(date, busy);
    }
    const busySet = busy;

    function availableCount(requirement: DemandRequirement): number {
      let count = 0;
      for (const employeeId of requirement.eligibleEmployeeIds) {
        if (
          !busySet.has(employeeId) &&
          !availability.isBlocked(employeeId, date)
        ) {
          count += 1;
        }
      }
      return count;
    }

    // MRV: most constrained requirements first. Then single-resource, then id
    // so the order is stable when scarcity ties.
    dayRequirements.sort((a, b) => {
      const ac = availableCount(a);
      const bc = availableCount(b);
      if (ac !== bc) return ac - bc;
      const aSingle = a.eligibleEmployeeIds.length === 1 ? 0 : 1;
      const bSingle = b.eligibleEmployeeIds.length === 1 ? 0 : 1;
      if (aSingle !== bSingle) return aSingle - bSingle;
      return a.brandProcess.id < b.brandProcess.id
        ? -1
        : a.brandProcess.id > b.brandProcess.id
          ? 1
          : a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0;
    });

    for (const requirement of dayRequirements) {
      const required = requirement.required;
      const coverageKey = `${requirement.brandProcess.id}|${date}`;
      let covered = Math.min(required, coverage.get(coverageKey) ?? 0);
      let missing = required - covered;

      while (missing > 0) {
        const candidates: SchedEmployee[] = [];
        for (const employeeId of requirement.eligibleEmployeeIds) {
          if (
            busySet.has(employeeId) ||
            availability.isBlocked(employeeId, date)
          ) {
            continue;
          }
          const employee = employeeById.get(employeeId);
          if (employee) candidates.push(employee);
        }

        if (candidates.length === 0) break;

        const candidateCount = candidates.length;
        const scored = candidates.map((employee) => ({
          employee,
          ...scoreCandidate(employee, requirement, date, candidateCount, teamAverage),
        }));

        scored.sort((a, b) => {
          if (a.score !== b.score) return b.score - a.score;
          if (a.tie !== b.tie) return b.tie - a.tie;
          return a.employee.id < b.employee.id
            ? -1
            : a.employee.id > b.employee.id
              ? 1
              : 0;
        });

        const picked = scored[0].employee;
        const entry: RosterEntry = {
          employeeId: picked.id,
          date,
          status: "working",
          brandProcessId: requirement.brandProcess.id,
          locked: false,
        };
        entries.push(entry);
        markBusy(date, picked.id);
        registerWorkingEntry(entry);

        // A working entry covers every sibling process this employee is
        // assigned to. Recompute before the next slot (or requirement).
        const previousCovered = covered;
        coverage = coverageByBpDate(input, entries);
        covered = Math.min(required, coverage.get(coverageKey) ?? 0);
        missing = required - covered;
        if (covered <= previousCovered) break;
      }

      coveredByRequirement.set(requirement.id, covered);
      if (missing > 0) {
        gapsByRequirement.set(requirement.id, missing);
        coverageConflictKeys.add(coverageKey);

        const bp = requirement.brandProcess;
        const soleEmployeeId =
          requirement.eligibleEmployeeIds.length === 1
            ? requirement.eligibleEmployeeIds[0]
            : null;
        const soleEmployee = soleEmployeeId
          ? employeeById.get(soleEmployeeId)
          : undefined;
        const leave = soleEmployeeId
          ? availability.leaveFor(soleEmployeeId, date)
          : undefined;

        // If nothing is covered at all and the only eligible person is the
        // sole resource, that is "sole resource absent". If coverage exists
        // but headcount is short (e.g. min_staff=2 with one person), it is a
        // normal coverage gap.
        const isSoleAbsent = soleEmployee != null && covered === 0;
        const code = isSoleAbsent ? "SOLE_RESOURCE_ABSENT" : "COVERAGE_GAP";

        let message: string;
        if (isSoleAbsent && soleEmployee) {
          const leaveText = leave
            ? ` and is on approved ${leave.status === "comp_off" ? "comp off" : "leave"}`
            : " and is not available";
          message = `${soleEmployee.name} is the only ${bp.processName} resource for ${bp.brandName} on ${longDate(date)}${leaveText}.`;
        } else {
          message = `${bp.brandName} ${bp.processName} needs ${required} staff on ${longDate(date)}, but only ${covered} ${covered === 1 ? "is" : "are"} covered.`;
        }

        conflicts.push({
          id: `${code}:${bp.id}:${date}`,
          code,
          severity: "blocking",
          date,
          brandProcessId: bp.id,
          employeeId: isSoleAbsent ? soleEmployee?.id : undefined,
          message,
          detail: `Required ${required}, covered ${covered}, missing ${missing}. Eligible employees: ${
            requirement.eligibleEmployeeIds
              .map((id) => employeeById.get(id)?.name ?? id)
              .join(", ") || "none"
          }.`,
          meta: {
            required,
            covered,
            missing,
            eligible: requirement.eligibleEmployeeIds.length,
          },
        });
      }
    }

    // Roll the day's committed work into the load/continuity/fairness state.
    const workedToday = workingByDate.get(date) ?? [];
    const employeesWorkingToday = new Set<string>();

    for (const entry of workedToday) {
      employeesWorkingToday.add(entry.employeeId);
      workingDaysSoFar.set(
        entry.employeeId,
        (workingDaysSoFar.get(entry.employeeId) ?? 0) + 1,
      );
      totalWorkingDaysSoFar += 1;

      if (!entry.brandProcessId) continue;
      const bp = bpById.get(entry.brandProcessId);
      if (!bp) continue;

      let byWeek = weekBrands.get(entry.employeeId);
      if (!byWeek) {
        byWeek = new Map<string, Set<string>>();
        weekBrands.set(entry.employeeId, byWeek);
      }
      const week = isoWeekKey(date);
      let brands = byWeek.get(week);
      if (!brands) {
        brands = new Set<string>();
        byWeek.set(week, brands);
      }
      brands.add(bp.brandId);
    }

    for (const employee of employees) {
      const previous = prevConsecutive.get(employee.id) ?? 0;
      prevConsecutive.set(
        employee.id,
        employeesWorkingToday.has(employee.id) ? previous + 1 : 0,
      );
    }
  }

  const finalCoverage = coverageByBpDate(input, entries);
  let coveredSlots = 0;
  for (const requirement of demand.requirements) {
    coveredSlots += Math.min(
      requirement.required,
      finalCoverage.get(requirement.id) ?? 0,
    );
  }

  return {
    entries,
    conflicts,
    coveredByRequirement,
    gapsByRequirement,
    coveredSlots,
    workingDaysByEmployee: workingDaysSoFar,
    coverageConflictKeys,
    busyByDate,
  };
}
