/**
 * Phase 6 — repair suggestions.
 *
 * For every blocking coverage conflict we try, in order, the cheapest in-system
 * fixes: un-off a weekly-off teammate, then pull in an under-loaded teammate,
 * then escalate. These are strings + metadata only; the UI decides which ones
 * are safe to offer as one-click actions.
 */

import { fromISO, isoWeekKey, longDate } from "@/lib/dates";
import type { Conflict, RosterEntry, SchedulingInput } from "./types";
import type { DemandPlan, DemandRequirement } from "./demand";
import type { AvailabilityContext } from "./availability";

function key(employeeId: string, date: string): string {
  return `${employeeId}|${date}`;
}

function dayDistance(a: string, b: string): number {
  return Math.abs(fromISO(a).getTime() - fromISO(b).getTime()) / 86_400_000;
}

export function attachRepairSuggestions(
  conflicts: Conflict[],
  input: SchedulingInput,
  demand: DemandPlan,
  availability: AvailabilityContext,
  entries: RosterEntry[],
): Conflict[] {
  const employeeById = new Map(input.employees.map((employee) => [employee.id, employee]));
  const requirementByKey = new Map<string, DemandRequirement>();
  for (const requirement of demand.requirements) {
    requirementByKey.set(`${requirement.brandProcess.id}|${requirement.date}`, requirement);
  }

  const sortedEntries = [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.employeeId !== b.employeeId) return a.employeeId < b.employeeId ? -1 : 1;
    const abp = a.brandProcessId ?? "";
    const bbp = b.brandProcessId ?? "";
    return abp < bbp ? -1 : abp > bbp ? 1 : 0;
  });

  const entriesByEmployeeDate = new Map<string, RosterEntry[]>();
  const workingDays = new Map<string, number>();
  let totalWorkingDays = 0;
  for (const entry of sortedEntries) {
    const k = key(entry.employeeId, entry.date);
    const list = entriesByEmployeeDate.get(k);
    if (list) list.push(entry);
    else entriesByEmployeeDate.set(k, [entry]);

    if (entry.status === "working") {
      workingDays.set(entry.employeeId, (workingDays.get(entry.employeeId) ?? 0) + 1);
      totalWorkingDays += 1;
    }
  }

  const averageWorkingDays =
    input.employees.length === 0 ? 0 : totalWorkingDays / input.employees.length;

  function entriesOn(employeeId: string, date: string): RosterEntry[] {
    return entriesByEmployeeDate.get(key(employeeId, date)) ?? [];
  }

  function isWorking(employeeId: string, date: string): boolean {
    return entriesOn(employeeId, date).some((entry) => entry.status === "working");
  }

  function isWeeklyOff(employeeId: string, date: string): boolean {
    return entriesOn(employeeId, date).some((entry) => entry.status === "weekly_off");
  }

  function isOnlyCoverForOtherRequirement(
    employeeId: string,
    date: string,
    excludeRequirementId: string,
  ): boolean {
    for (const requirement of demand.requirementsByDate.get(date) ?? []) {
      if (requirement.id === excludeRequirementId) continue;
      if (
        requirement.eligibleEmployeeIds.length === 1 &&
        requirement.eligibleEmployeeIds[0] === employeeId
      ) {
        return true;
      }
    }
    return false;
  }

  function candidateOffMoveDate(
    employeeId: string,
    gapDate: string,
  ): string | undefined {
    const gapWeek = isoWeekKey(gapDate);
    const dates = demand.dates
      .filter((date) => date !== gapDate)
      .sort((a, b) => {
        const sameWeekA = isoWeekKey(a) === gapWeek ? 0 : 1;
        const sameWeekB = isoWeekKey(b) === gapWeek ? 0 : 1;
        if (sameWeekA !== sameWeekB) return sameWeekA - sameWeekB;
        const distance = dayDistance(a, gapDate) - dayDistance(b, gapDate);
        if (distance !== 0) return distance;
        return a < b ? -1 : a > b ? 1 : 0;
      });

    for (const date of dates) {
      if (!isWorking(employeeId, date)) continue;
      const working = entriesOn(employeeId, date).find(
        (entry) => entry.status === "working" && entry.brandProcessId,
      );
      if (!working?.brandProcessId) continue;

      const requirement = requirementByKey.get(`${working.brandProcessId}|${date}`);
      // Do not move someone's off onto a day where they are the sole cover.
      if (
        requirement &&
        requirement.eligibleEmployeeIds.length === 1 &&
        requirement.eligibleEmployeeIds[0] === employeeId
      ) {
        continue;
      }
      return date;
    }

    return undefined;
  }

  return conflicts.map((conflict) => {
    if (conflict.code !== "COVERAGE_GAP" && conflict.code !== "SOLE_RESOURCE_ABSENT") {
      return conflict;
    }
    if (!conflict.brandProcessId || !conflict.date) return conflict;

    const requirement = requirementByKey.get(
      `${conflict.brandProcessId}|${conflict.date}`,
    );
    if (!requirement) {
      return {
        ...conflict,
        suggestion: "No in-system resolution — requires temporary cover or a new assignment.",
      };
    }

    const bp = requirement.brandProcess;

    // 1. Pull a teammate off a weekly off — cheapest and preserves headcount.
    const weeklyOffTeammates = requirement.eligibleEmployeeIds
      .filter((employeeId) => employeeId !== conflict.employeeId)
      .filter((employeeId) => isWeeklyOff(employeeId, conflict.date!))
      .filter(
        (employeeId) =>
          !isOnlyCoverForOtherRequirement(
            employeeId,
            conflict.date!,
            requirement.id,
          ),
      )
      .sort((a, b) => {
        const an = employeeById.get(a)?.name ?? a;
        const bn = employeeById.get(b)?.name ?? b;
        if (an !== bn) return an < bn ? -1 : 1;
        return a < b ? -1 : a > b ? 1 : 0;
      });

    for (const employeeId of weeklyOffTeammates) {
      const moveTo = candidateOffMoveDate(employeeId, conflict.date);
      if (!moveTo) continue;
      const employee = employeeById.get(employeeId);
      return {
        ...conflict,
        suggestion: `Move ${employee?.name ?? employeeId}'s weekly off from ${longDate(conflict.date)} to ${longDate(moveTo)}.`,
        meta: {
          ...conflict.meta,
          repair: "move_weekly_off",
          repairEmployeeId: employeeId,
          repairFrom: conflict.date,
          repairTo: moveTo,
        },
      };
    }

    // 2. Assign an under-loaded teammate as backup cover.
    const underLoaded = requirement.eligibleEmployeeIds
      .filter((employeeId) => !isWorking(employeeId, conflict.date!))
      .filter((employeeId) => entriesOn(employeeId, conflict.date!).length === 0)
      .filter((employeeId) => !availability.isBlocked(employeeId, conflict.date!))
      .filter(
        (employeeId) =>
          (workingDays.get(employeeId) ?? 0) <= 0.6 * averageWorkingDays,
      )
      .sort((a, b) => {
        const loadDiff = (workingDays.get(a) ?? 0) - (workingDays.get(b) ?? 0);
        if (loadDiff !== 0) return loadDiff;
        const an = employeeById.get(a)?.name ?? a;
        const bn = employeeById.get(b)?.name ?? b;
        if (an !== bn) return an < bn ? -1 : 1;
        return a < b ? -1 : a > b ? 1 : 0;
      });

    if (underLoaded.length > 0) {
      const employeeId = underLoaded[0];
      const employee = employeeById.get(employeeId);
      return {
        ...conflict,
        suggestion: `Assign ${employee?.name ?? employeeId} as backup cover for ${bp.brandName} ${bp.processName} on ${longDate(conflict.date)}.`,
        meta: {
          ...conflict.meta,
          repair: "assign_backup",
          repairEmployeeId: employeeId,
        },
      };
    }

    return {
      ...conflict,
      suggestion:
        "No in-system resolution — requires temporary cover or a new assignment.",
    };
  });
}
