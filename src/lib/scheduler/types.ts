/**
 * Scheduling engine contract.
 *
 * Everything in this folder is PURE: no database, no framework, no I/O.
 * `generateRoster()` takes a fully-loaded snapshot of the world and returns
 * a roster + a list of conflicts. This is what makes the logic testable and
 * explainable.
 */

export type CalendarType = "365" | "HOLIDAY_OFF" | "SUN_HOLIDAY_OFF" | "CUSTOM";

export type OffPattern = "fixed" | "rotating";

export type EntryStatus =
  | "working"
  | "weekly_off"
  | "leave"
  | "holiday"
  | "comp_off"
  | "unavailable";

export type LeaveType = "planned" | "sick" | "comp_off" | "unpaid";

export type Severity = "blocking" | "warning" | "info";

export type ConflictCode =
  | "STRUCTURAL_INFEASIBLE"
  | "COVERAGE_GAP"
  | "SOLE_RESOURCE_ABSENT"
  | "DOUBLE_BOOKED"
  | "LEAVE_CONFLICT"
  | "NON_OPERATING_DAY_STAFFED"
  | "CONSECUTIVE_DAYS_EXCEEDED"
  | "WEEKLY_OFF_VIOLATION"
  | "PREFERRED_OFF_OVERRIDDEN"
  | "OVERSTAFFED"
  | "FAIRNESS_SKEW"
  | "UNASSIGNED_EMPLOYEE";

export interface SchedEmployee {
  id: string;
  name: string;
  podId: string;
  offPattern: OffPattern;
  /** 0 = Sunday ... 6 = Saturday. Preference, not a hard block. */
  preferredOffWeekdays: number[];
  maxDaysPerWeek: number;
}

export interface SchedBrandProcess {
  id: string;
  brandId: string;
  brandName: string;
  processId: string;
  processName: string;
  processCode: string;
  calendarType: CalendarType;
  /** Used only when calendarType === "CUSTOM". 0 = Sunday ... 6 = Saturday. */
  customWeekdays: number[];
  minStaff: number;
  shiftStart?: string | null;
  shiftEnd?: string | null;
}

export interface SchedAssignment {
  employeeId: string;
  brandProcessId: string;
  isPrimary: boolean;
  weight: number;
  /** Inclusive ISO dates. Null/undefined = always active. */
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface SchedHoliday {
  /** ISO date. */
  date: string;
  /** "global" or a brand id. */
  scope: string;
}

export interface SchedLeave {
  employeeId: string;
  fromDate: string;
  toDate: string;
  type: LeaveType;
  status: "approved" | "pending" | "rejected";
}

export interface SchedOverride {
  employeeId: string;
  date: string;
  isAvailable: boolean;
}

export interface SchedException {
  brandProcessId: string;
  date: string;
  isOperating: boolean;
  minStaffOverride?: number | null;
}

/** Entries a human has pinned. The engine must not overwrite them. */
export interface SchedLockedEntry {
  employeeId: string;
  date: string;
  status: EntryStatus;
  brandProcessId?: string | null;
}

export interface LaborRules {
  /** e.g. 6 */
  maxConsecutiveDays: number;
  /** e.g. 1 — minimum weekly offs per ISO week */
  minWeeklyOffs: number;
  /** max allowed spread between employees' weekend-off counts before a warning */
  fairnessThreshold: number;
}

export interface SchedulingInput {
  /** YYYY-MM */
  month: string;
  employees: SchedEmployee[];
  brandProcesses: SchedBrandProcess[];
  assignments: SchedAssignment[];
  holidays: SchedHoliday[];
  leaves: SchedLeave[];
  overrides: SchedOverride[];
  exceptions: SchedException[];
  lockedEntries: SchedLockedEntry[];
  rules: LaborRules;
  /** Deterministic tie-break seed. Same seed + same input => same roster. */
  seed: number;
}

export interface RosterEntry {
  employeeId: string;
  /** ISO date */
  date: string;
  status: EntryStatus;
  /** Set iff status === "working". */
  brandProcessId: string | null;
  locked: boolean;
  note?: string;
}

export interface Conflict {
  /** Stable-ish id for React keys and "acknowledge" actions. */
  id: string;
  code: ConflictCode;
  severity: Severity;
  date: string | null;
  brandProcessId?: string;
  employeeId?: string;
  message: string;
  /** Extra context shown in the conflict drawer. */
  detail?: string;
  /** Human-readable next step, e.g. "Move Priya's weekly off to 12 Mar". */
  suggestion?: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface PlanStats {
  /** Number of (brandProcess, operating day) slots that need staff. */
  operatingSlots: number;
  /** Person-days of demand that are satisfied. */
  coveredSlots: number;
  /** 0..1 */
  coverageRate: number;
  totalConflicts: number;
  blocking: number;
  warning: number;
  info: number;
  /** Total working assignments generated. */
  personDays: number;
  employeesScheduled: number;
}

export interface GenerateResult {
  entries: RosterEntry[];
  conflicts: Conflict[];
  stats: PlanStats;
}

/** Thrown only for programmer errors (bad month string), never for a bad roster. */
export class SchedulerInputError extends Error {}
