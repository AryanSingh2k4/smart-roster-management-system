import { getDb } from "@/db/client";
import type {
  CalendarType,
  EntryStatus,
  LeaveType,
  OffPattern,
  SchedAssignment,
  SchedBrandProcess,
  SchedEmployee,
  SchedException,
  SchedHoliday,
  SchedLeave,
  SchedLockedEntry,
  SchedOverride,
  SchedulingInput,
} from "@/lib/scheduler/types";

/* ------------------------------------------------------------------ */
/* row types                                                           */
/* ------------------------------------------------------------------ */

export interface PodRow {
  id: string;
  name: string;
  podLeadId: string | null;
  podLeadName: string | null;
  memberCount: number;
}

export interface EmployeeRow {
  id: string;
  name: string;
  email: string;
  podId: string;
  podName: string;
  role: string;
  active: boolean;
  offPattern: OffPattern;
  preferredOffWeekdays: number[];
  maxDaysPerWeek: number;
  joinedOn: string | null;
  isPodLead: boolean;
}

export interface BrandRow {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  processCount: number;
  employeeCount: number;
}

export interface ProcessRow {
  id: string;
  name: string;
  code: string;
  color: string;
  brandProcessCount: number;
}

export interface BrandProcessRow {
  id: string;
  brandId: string;
  brandName: string;
  processId: string;
  processName: string;
  processCode: string;
  processColor: string;
  calendarType: CalendarType;
  customWeekdays: number[];
  minStaff: number;
  shiftStart: string | null;
  shiftEnd: string | null;
  assignees: { id: string; name: string; isPrimary: boolean }[];
}

export interface AssignmentCell {
  employeeId: string;
  employeeName: string;
  podName: string;
  brandProcessId: string;
  isPrimary: boolean;
}

export interface HolidayRow {
  id: string;
  date: string;
  name: string;
  scope: string;
  scopeName: string | null;
}

export interface LeaveRow {
  id: string;
  employeeId: string;
  employeeName: string;
  podName: string;
  fromDate: string;
  toDate: string;
  type: LeaveType;
  status: "approved" | "pending" | "rejected";
  note: string | null;
}

export interface OverrideRow {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  isAvailable: boolean;
  reason: string | null;
}

export interface RosterRow {
  id: string;
  month: string;
  status: "draft" | "published" | "archived";
  version: number;
  seed: number;
  generatedAt: string;
  publishedAt: string | null;
}

export interface RosterEntryRow {
  id: string;
  rosterId: string;
  employeeId: string;
  date: string;
  status: EntryStatus;
  brandProcessId: string | null;
  locked: boolean;
  note: string | null;
}

export interface SettingsRow {
  maxConsecutiveDays: number;
  minWeeklyOffs: number;
  fairnessThreshold: number;
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function csvToNumbers(value: string | null | undefined): number[] {
  if (!value) return [];
  return value
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((v) => Number.isInteger(v) && v >= 0 && v <= 6);
}

function count(query: string, ...params: unknown[]): number {
  const row = getDb().prepare(query).get(...params) as { n: number } | undefined;
  return row?.n ?? 0;
}

/* ------------------------------------------------------------------ */
/* reads                                                               */
/* ------------------------------------------------------------------ */

export function getSettings(): SettingsRow {
  const row = getDb()
    .prepare(
      "SELECT max_consecutive_days AS maxConsecutiveDays, min_weekly_offs AS minWeeklyOffs, fairness_threshold AS fairnessThreshold FROM org_settings WHERE id = 1",
    )
    .get() as SettingsRow | undefined;
  return row ?? { maxConsecutiveDays: 6, minWeeklyOffs: 1, fairnessThreshold: 1 };
}

export function listPods(): PodRow[] {
  return getDb()
    .prepare(
      `SELECT p.id, p.name, p.pod_lead_id AS podLeadId,
              lead.name AS podLeadName,
              (SELECT COUNT(*) FROM employees e WHERE e.pod_id = p.id AND e.active = 1) AS memberCount
       FROM pods p
       LEFT JOIN employees lead ON lead.id = p.pod_lead_id
       ORDER BY p.name`,
    )
    .all() as PodRow[];
}

export function listEmployees(): EmployeeRow[] {
  const rows = getDb()
    .prepare(
      `SELECT e.id, e.name, e.email, e.pod_id AS podId, p.name AS podName, e.role,
              e.active, e.off_pattern AS offPattern, e.preferred_off_weekdays AS preferredOffWeekdays,
              e.max_days_per_week AS maxDaysPerWeek, e.joined_on AS joinedOn,
              CASE WHEN p.pod_lead_id = e.id THEN 1 ELSE 0 END AS isPodLead
       FROM employees e
       JOIN pods p ON p.id = e.pod_id
       ORDER BY p.name, e.name`,
    )
    .all() as (Omit<EmployeeRow, "preferredOffWeekdays" | "isPodLead"> & {
    preferredOffWeekdays: string;
    isPodLead: number;
  })[];

  return rows.map((r) => ({
    ...r,
    preferredOffWeekdays: csvToNumbers(r.preferredOffWeekdays),
    isPodLead: Boolean(r.isPodLead),
    active: Boolean(r.active),
  }));
}

export function listBrands(): BrandRow[] {
  const rows = getDb()
    .prepare(
      `SELECT b.id, b.name, b.slug, b.active,
              (SELECT COUNT(*) FROM brand_processes bp WHERE bp.brand_id = b.id) AS processCount,
              (SELECT COUNT(DISTINCT a.employee_id)
                 FROM brand_processes bp JOIN assignments a ON a.brand_process_id = bp.id
                WHERE bp.brand_id = b.id) AS employeeCount
       FROM brands b ORDER BY b.name`,
    )
    .all() as (Omit<BrandRow, "active"> & { active: number })[];
  return rows.map((r) => ({ ...r, active: Boolean(r.active) }));
}

export function listProcesses(): ProcessRow[] {
  return getDb()
    .prepare(
      `SELECT pr.id, pr.name, pr.code, pr.color,
              (SELECT COUNT(*) FROM brand_processes bp WHERE bp.process_id = pr.id) AS brandProcessCount
       FROM processes pr ORDER BY pr.code`,
    )
    .all() as ProcessRow[];
}

export function listBrandProcesses(): BrandProcessRow[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT bp.id, bp.brand_id AS brandId, b.name AS brandName,
              bp.process_id AS processId, pr.name AS processName, pr.code AS processCode, pr.color AS processColor,
              bp.calendar_type AS calendarType, bp.custom_weekdays AS customWeekdays,
              bp.min_staff AS minStaff, bp.shift_start AS shiftStart, bp.shift_end AS shiftEnd
       FROM brand_processes bp
       JOIN brands b ON b.id = bp.brand_id
       JOIN processes pr ON pr.id = bp.process_id
       ORDER BY b.name, pr.code`,
    )
    .all() as (Omit<BrandProcessRow, "customWeekdays" | "assignees"> & {
    customWeekdays: string;
  })[];

  const assigneeStmt = db.prepare(
    `SELECT e.id, e.name, a.is_primary AS isPrimary
     FROM assignments a JOIN employees e ON e.id = a.employee_id
     WHERE a.brand_process_id = ? ORDER BY a.is_primary DESC, e.name`,
  );

  return rows.map((r) => ({
    ...r,
    customWeekdays: csvToNumbers(r.customWeekdays),
    assignees: (
      assigneeStmt.all(r.id) as { id: string; name: string; isPrimary: number }[]
    ).map((a) => ({ ...a, isPrimary: Boolean(a.isPrimary) })),
  }));
}

export function listAssignments(): AssignmentCell[] {
  return getDb()
    .prepare(
      `SELECT a.employee_id AS employeeId, e.name AS employeeName, p.name AS podName,
              a.brand_process_id AS brandProcessId, a.is_primary AS isPrimary
       FROM assignments a
       JOIN employees e ON e.id = a.employee_id
       JOIN pods p ON p.id = e.pod_id
       ORDER BY e.name`,
    )
    .all()
    .map((r) => {
      const row = r as Omit<AssignmentCell, "isPrimary"> & { isPrimary: number };
      return { ...row, isPrimary: Boolean(row.isPrimary) };
    });
}

export function listHolidays(): HolidayRow[] {
  return getDb()
    .prepare(
      `SELECT h.id, h.date, h.name, h.scope, b.name AS scopeName
       FROM holidays h LEFT JOIN brands b ON b.id = h.scope
       ORDER BY h.date`,
    )
    .all() as HolidayRow[];
}

export function listLeaves(): LeaveRow[] {
  return getDb()
    .prepare(
      `SELECT l.id, l.employee_id AS employeeId, e.name AS employeeName, p.name AS podName,
              l.from_date AS fromDate, l.to_date AS toDate, l.type, l.status, l.note
       FROM leaves l
       JOIN employees e ON e.id = l.employee_id
       JOIN pods p ON p.id = e.pod_id
       ORDER BY l.from_date DESC`,
    )
    .all() as LeaveRow[];
}

export function listOverrides(): OverrideRow[] {
  return getDb()
    .prepare(
      `SELECT o.id, o.employee_id AS employeeId, e.name AS employeeName, o.date,
              o.is_available AS isAvailable, o.reason
       FROM availability_overrides o
       JOIN employees e ON e.id = o.employee_id
       ORDER BY o.date`,
    )
    .all()
    .map((r) => {
      const row = r as Omit<OverrideRow, "isAvailable"> & { isAvailable: number };
      return { ...row, isAvailable: Boolean(row.isAvailable) };
    });
}

export interface ExceptionRow {
  id: string;
  brandProcessId: string;
  date: string;
  isOperating: boolean;
  minStaffOverride: number | null;
  reason: string | null;
}

export function listExceptions(): ExceptionRow[] {
  return getDb()
    .prepare(
      `SELECT id, brand_process_id AS brandProcessId, date, is_operating AS isOperating,
              min_staff_override AS minStaffOverride, reason
       FROM calendar_exceptions ORDER BY date`,
    )
    .all()
    .map((r) => {
      const row = r as Omit<ExceptionRow, "isOperating"> & { isOperating: number };
      return { ...row, isOperating: Boolean(row.isOperating) };
    });
}

export function listRosters(): RosterRow[] {
  return getDb()
    .prepare(
      `SELECT id, month, status, version, seed, generated_at AS generatedAt, published_at AS publishedAt
       FROM rosters ORDER BY month DESC, version DESC`,
    )
    .all() as RosterRow[];
}

export function getRosterForMonth(month: string): RosterRow | null {
  const row = getDb()
    .prepare(
      `SELECT id, month, status, version, seed, generated_at AS generatedAt, published_at AS publishedAt
       FROM rosters WHERE month = ? ORDER BY version DESC LIMIT 1`,
    )
    .get(month) as RosterRow | undefined;
  return row ?? null;
}

export function getEntries(rosterId: string): RosterEntryRow[] {
  return getDb()
    .prepare(
      `SELECT id, roster_id AS rosterId, employee_id AS employeeId, date, status,
              brand_process_id AS brandProcessId, locked, note
       FROM roster_entries WHERE roster_id = ? ORDER BY date, employee_id`,
    )
    .all(rosterId)
    .map((r) => {
      const row = r as Omit<RosterEntryRow, "locked"> & { locked: number };
      return { ...row, locked: Boolean(row.locked) };
    });
}

export function getRosterEntry(
  rosterId: string,
  employeeId: string,
  date: string,
): RosterEntryRow | null {
  const row = getDb()
    .prepare(
      `SELECT id, roster_id AS rosterId, employee_id AS employeeId, date, status,
              brand_process_id AS brandProcessId, locked, note
       FROM roster_entries WHERE roster_id = ? AND employee_id = ? AND date = ?`,
    )
    .get(rosterId, employeeId, date) as
    | (Omit<RosterEntryRow, "locked"> & { locked: number })
    | undefined;
  return row ? { ...row, locked: Boolean(row.locked) } : null;
}

/* ------------------------------------------------------------------ */
/* scheduling input assembly                                           */
/* ------------------------------------------------------------------ */

export function buildSchedulingInput(month: string, seed = 1): SchedulingInput {
  const db = getDb();

  const employees: SchedEmployee[] = (
    db
      .prepare(
        `SELECT id, name, pod_id AS podId, off_pattern AS offPattern,
                preferred_off_weekdays AS preferredOffWeekdays, max_days_per_week AS maxDaysPerWeek
         FROM employees WHERE active = 1 ORDER BY id`,
      )
      .all() as (Omit<SchedEmployee, "preferredOffWeekdays" | "offPattern"> & {
      preferredOffWeekdays: string;
      offPattern: string;
    })[]
  ).map((e) => ({
    ...e,
    offPattern: e.offPattern === "rotating" ? "rotating" : "fixed",
    preferredOffWeekdays: csvToNumbers(e.preferredOffWeekdays),
  }));

  const brandProcesses: SchedBrandProcess[] = (
    db
      .prepare(
        `SELECT bp.id, bp.brand_id AS brandId, b.name AS brandName,
                bp.process_id AS processId, pr.name AS processName, pr.code AS processCode,
                bp.calendar_type AS calendarType, bp.custom_weekdays AS customWeekdays,
                bp.min_staff AS minStaff, bp.shift_start AS shiftStart, bp.shift_end AS shiftEnd
         FROM brand_processes bp
         JOIN brands b ON b.id = bp.brand_id
         JOIN processes pr ON pr.id = bp.process_id
         ORDER BY bp.id`,
      )
      .all() as (Omit<SchedBrandProcess, "customWeekdays" | "calendarType"> & {
      customWeekdays: string;
      calendarType: string;
    })[]
  ).map((bp) => ({
    ...bp,
    calendarType: bp.calendarType as CalendarType,
    customWeekdays: csvToNumbers(bp.customWeekdays),
  }));

  const assignments: SchedAssignment[] = (
    db
      .prepare(
        `SELECT employee_id AS employeeId, brand_process_id AS brandProcessId,
                is_primary AS isPrimary, weight, effective_from AS effectiveFrom, effective_to AS effectiveTo
         FROM assignments`,
      )
      .all() as (Omit<SchedAssignment, "isPrimary"> & { isPrimary: number })[]
  ).map((a) => ({ ...a, isPrimary: Boolean(a.isPrimary) }));

  const holidays: SchedHoliday[] = db
    .prepare("SELECT date, scope FROM holidays")
    .all() as SchedHoliday[];

  const leaves: SchedLeave[] = db
    .prepare(
      `SELECT employee_id AS employeeId, from_date AS fromDate, to_date AS toDate, type, status
       FROM leaves WHERE status = 'approved'`,
    )
    .all() as SchedLeave[];

  const overrides: SchedOverride[] = db
    .prepare(
      `SELECT employee_id AS employeeId, date, is_available AS isAvailable
       FROM availability_overrides`,
    )
    .all()
    .map((r) => {
      const row = r as Omit<SchedOverride, "isAvailable"> & { isAvailable: number };
      return { ...row, isAvailable: Boolean(row.isAvailable) };
    });

  const exceptions: SchedException[] = db
    .prepare(
      `SELECT brand_process_id AS brandProcessId, date, is_operating AS isOperating,
              min_staff_override AS minStaffOverride
       FROM calendar_exceptions`,
    )
    .all()
    .map((r) => {
      const row = r as Omit<SchedException, "isOperating"> & { isOperating: number };
      return { ...row, isOperating: Boolean(row.isOperating) };
    });

  const settings = getSettings();

  return {
    month,
    employees,
    brandProcesses,
    assignments,
    holidays,
    leaves,
    overrides,
    exceptions,
    lockedEntries: [],
    rules: {
      maxConsecutiveDays: settings.maxConsecutiveDays,
      minWeeklyOffs: settings.minWeeklyOffs,
      fairnessThreshold: settings.fairnessThreshold,
    },
    seed,
  };
}

export function buildSchedulingInputWithLocks(
  month: string,
  rosterId: string,
  seed = 1,
): SchedulingInput {
  const input = buildSchedulingInput(month, seed);
  const locked: SchedLockedEntry[] = getDb()
    .prepare(
      `SELECT employee_id AS employeeId, date, status, brand_process_id AS brandProcessId
       FROM roster_entries WHERE roster_id = ? AND locked = 1`,
    )
    .all(rosterId) as SchedLockedEntry[];
  return { ...input, lockedEntries: locked };
}

/* ------------------------------------------------------------------ */
/* dashboard aggregates                                                */
/* ------------------------------------------------------------------ */

export function getDatasetCounts() {
  return {
    employees: count("SELECT COUNT(*) AS n FROM employees WHERE active = 1"),
    brands: count("SELECT COUNT(*) AS n FROM brands WHERE active = 1"),
    processes: count("SELECT COUNT(*) AS n FROM processes"),
    pods: count("SELECT COUNT(*) AS n FROM pods"),
    brandProcesses: count("SELECT COUNT(*) AS n FROM brand_processes"),
    assignments: count("SELECT COUNT(*) AS n FROM assignments"),
    approvedLeaves: count(
      "SELECT COUNT(*) AS n FROM leaves WHERE status = 'approved'",
    ),
    pendingLeaves: count("SELECT COUNT(*) AS n FROM leaves WHERE status = 'pending'"),
  };
}
