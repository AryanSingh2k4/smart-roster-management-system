/**
 * Shared coverage semantics.
 *
 * The domain rule is deliberately brand-wide: one working day covers *every*
 * process of the same brand that the employee is assigned to. This is what
 * makes "one dedicated employee manages the whole brand" work without asking
 * that person to hold two impossible person-slots on the same day.
 */

import type { RosterEntry, SchedAssignment, SchedulingInput } from "./types";
import { assignmentCoversDate } from "./demand";

/**
 * Actual coverage per `(brandProcess, date)`.
 *
 * `coverage(bp, d)` counts distinct employees who:
 *   1. have a working entry on `d` for some process of `bp`'s brand, and
 *   2. are assigned to `bp` with an assignment effective on `d`.
 *
 * Non-working entries are ignored, and an employee is counted at most once
 * per brand-process/day even if their locked data contains duplicate entries.
 */
export function coverageByBpDate(
  input: SchedulingInput,
  entries: RosterEntry[],
): Map<string, number> {
  const bpById = new Map(input.brandProcesses.map((bp) => [bp.id, bp]));
  const bpsByBrand = new Map<string, typeof input.brandProcesses>();
  for (const bp of input.brandProcesses) {
    const list = bpsByBrand.get(bp.brandId);
    if (list) list.push(bp);
    else bpsByBrand.set(bp.brandId, [bp]);
  }

  const assignmentsByEmployeeBp = new Map<string, SchedAssignment[]>();
  for (const assignment of input.assignments) {
    const key = `${assignment.employeeId}|${assignment.brandProcessId}`;
    const list = assignmentsByEmployeeBp.get(key);
    if (list) list.push(assignment);
    else assignmentsByEmployeeBp.set(key, [assignment]);
  }

  const members = new Map<string, Set<string>>();

  for (const entry of entries) {
    if (entry.status !== "working" || !entry.brandProcessId) continue;
    const workingBp = bpById.get(entry.brandProcessId);
    if (!workingBp) continue;

    for (const targetBp of bpsByBrand.get(workingBp.brandId) ?? []) {
      const assignments = assignmentsByEmployeeBp.get(
        `${entry.employeeId}|${targetBp.id}`,
      );
      if (!assignments) continue;
      if (!assignments.some((assignment) => assignmentCoversDate(assignment, entry.date))) {
        continue;
      }

      const key = `${targetBp.id}|${entry.date}`;
      let set = members.get(key);
      if (!set) {
        set = new Set<string>();
        members.set(key, set);
      }
      set.add(entry.employeeId);
    }
  }

  const coverage = new Map<string, number>();
  for (const [key, set] of members) coverage.set(key, set.size);
  return coverage;
}
