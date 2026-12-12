/**
 * Deterministic seed data for the Smart Roster Management System.
 *
 * Usage:
 *   npx tsx src/db/seed.ts
 *   npx tsx src/db/seed.ts --reset
 *
 * The script always clears and re-inserts the demo dataset. IDs are stable so
 * screenshots, tests and links in the README remain predictable.
 *
 * Dataset shape:
 *   - 5 pods / 38 employees (every employee has at least one assignment)
 *   - 4 processes, 28 brands, 51 brand-processes
 *   - 23 single-resource brands and 5 multi-resource brands
 *   - 2 cross-brand "floater" assignments (is_primary = 0)
 *   - 8 approved leaves + 1 pending leave in the current month
 *   - 4 global holidays + 1 brand-scoped holiday in the current month
 */

import { getDb, dbPath } from "./client";
import { eachDayOfMonth, longDate, monthLabel, monthOfToday } from "../lib/dates";

type ProcessCode = "CS" | "ACC" | "RET" | "NDR";
type CalendarType = "365" | "HOLIDAY_OFF" | "SUN_HOLIDAY_OFF" | "CUSTOM";
type OffPattern = "fixed" | "rotating";
type LeaveType = "planned" | "sick" | "comp_off" | "unpaid";
type LeaveStatus = "approved" | "pending" | "rejected";

interface PodSeed {
  id: string;
  name: string;
  leadId: string;
}

interface EmployeeSeed {
  id: string;
  name: string;
  podId: string;
  role: string;
  offPattern: OffPattern;
  /** CSV, 0 = Sunday ... 6 = Saturday. */
  preferredOffWeekdays: string;
  joinedOn: string;
}

interface BrandSeed {
  id: string;
  name: string;
  slug: string;
  processes: ProcessCode[];
  calendarType: CalendarType;
  /** Only used when calendarType === "CUSTOM". CSV of operating weekdays. */
  customWeekdays?: string;
  /** Per-process calendar overrides, e.g. CS is 365 while RET is SUN_HOLIDAY_OFF. */
  calendarByProcess?: Partial<Record<ProcessCode, CalendarType>>;
  /** Per-process min_staff overrides. Defaults to 1. */
  minStaff?: Partial<Record<ProcessCode, number>>;
  /** Single-resource brands: one employee owns every process of the brand. */
  owner?: string;
  /** Multi-resource brands: process -> primary assignees. */
  team?: Partial<Record<ProcessCode, string[]>>;
  /** Expected unique primary resources, used as a data-quality assertion. */
  expectedResources: number;
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

const PODS: PodSeed[] = [
  { id: "POD-01", name: "Aurora", leadId: "E01" },
  { id: "POD-02", name: "Blaze", leadId: "E09" },
  { id: "POD-03", name: "Cobalt", leadId: "E17" },
  { id: "POD-04", name: "Drift", leadId: "E24" },
  { id: "POD-05", name: "Ember", leadId: "E31" },
];

const EMPLOYEES: EmployeeSeed[] = [
  { id: "E01", name: "Aarav Mehta", podId: "POD-01", role: "Pod Lead", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2021-11-15" },
  { id: "E02", name: "Ananya Iyer", podId: "POD-01", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2022-03-07" },
  { id: "E03", name: "Rohan Kapoor", podId: "POD-01", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2023-06-12" },
  { id: "E04", name: "Priya Nair", podId: "POD-01", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2021-08-23" },
  { id: "E05", name: "Karan Malhotra", podId: "POD-01", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "1", joinedOn: "2023-01-16" },
  { id: "E06", name: "Sneha Reddy", podId: "POD-01", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2024-02-05" },
  { id: "E07", name: "Vikram Joshi", podId: "POD-01", role: "Senior Associate", offPattern: "rotating", preferredOffWeekdays: "0,6", joinedOn: "2022-09-19" },
  { id: "E08", name: "Divya Menon", podId: "POD-01", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "2", joinedOn: "2024-07-01" },

  { id: "E09", name: "Ishaan Banerjee", podId: "POD-02", role: "Pod Lead", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2021-04-12" },
  { id: "E10", name: "Meera Kulkarni", podId: "POD-02", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2022-01-10" },
  { id: "E11", name: "Aditya Rao", podId: "POD-02", role: "Associate", offPattern: "rotating", preferredOffWeekdays: "0,6", joinedOn: "2023-09-04" },
  { id: "E12", name: "Nisha Agarwal", podId: "POD-02", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2024-03-18" },
  { id: "E13", name: "Arjun Desai", podId: "POD-02", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "1", joinedOn: "2022-06-27" },
  { id: "E14", name: "Kavya Pillai", podId: "POD-02", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2023-11-13" },
  { id: "E15", name: "Siddharth Ghosh", podId: "POD-02", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2024-05-20" },
  { id: "E16", name: "Ritika Sharma", podId: "POD-02", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2024-08-12" },

  { id: "E17", name: "Nikhil Verma", podId: "POD-03", role: "Pod Lead", offPattern: "rotating", preferredOffWeekdays: "0,6", joinedOn: "2021-07-05" },
  { id: "E18", name: "Pooja Bhatt", podId: "POD-03", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2022-02-14" },
  { id: "E19", name: "Rahul Mishra", podId: "POD-03", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2023-04-10" },
  { id: "E20", name: "Tanvi Shah", podId: "POD-03", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2024-01-08" },
  { id: "E21", name: "Manish Gupta", podId: "POD-03", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "1", joinedOn: "2022-10-17" },
  { id: "E22", name: "Shreya Chauhan", podId: "POD-03", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2023-12-11" },
  { id: "E23", name: "Abhishek Singh", podId: "POD-03", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2024-06-03" },

  { id: "E24", name: "Riya Sen", podId: "POD-04", role: "Pod Lead", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2021-09-27" },
  { id: "E25", name: "Dev Patel", podId: "POD-04", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2022-05-16" },
  { id: "E26", name: "Aisha Khan", podId: "POD-04", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2023-08-21" },
  { id: "E27", name: "Kunal Bansal", podId: "POD-04", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "1", joinedOn: "2024-02-26" },
  { id: "E28", name: "Neha Trivedi", podId: "POD-04", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2022-12-05" },
  { id: "E29", name: "Sanket More", podId: "POD-04", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2023-10-09" },
  { id: "E30", name: "Ishita Das", podId: "POD-04", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "2", joinedOn: "2024-04-15" },

  { id: "E31", name: "Varun Hegde", podId: "POD-05", role: "Pod Lead", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2021-12-06" },
  { id: "E32", name: "Simran Kaur", podId: "POD-05", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2022-07-18" },
  { id: "E33", name: "Yash Thakur", podId: "POD-05", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "1", joinedOn: "2023-03-27" },
  { id: "E34", name: "Anjali Bose", podId: "POD-05", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2024-09-02" },
  { id: "E35", name: "Harish Kumar", podId: "POD-05", role: "Senior Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2022-04-25" },
  { id: "E36", name: "Diya Chandra", podId: "POD-05", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "2", joinedOn: "2023-07-31" },
  { id: "E37", name: "Omkar Patil", podId: "POD-05", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "6", joinedOn: "2024-11-11" },
  { id: "E38", name: "Zoya Ali", podId: "POD-05", role: "Associate", offPattern: "fixed", preferredOffWeekdays: "0", joinedOn: "2025-01-20" },
];

const EMPLOYEE_IDS = new Set(EMPLOYEES.map((e) => e.id));

// ---------------------------------------------------------------------------
// Processes and brands
// ---------------------------------------------------------------------------

const PROCESSES: { id: ProcessCode; name: string; color: string }[] = [
  { id: "CS", name: "Customer Support", color: "blue" },
  { id: "ACC", name: "Abandoned Cart Conversion", color: "violet" },
  { id: "RET", name: "Retention", color: "emerald" },
  { id: "NDR", name: "Non-Delivery Report", color: "amber" },
];

const SHIFTS: Record<ProcessCode, { start: string; end: string }> = {
  CS: { start: "09:00", end: "18:00" },
  ACC: { start: "10:00", end: "19:00" },
  RET: { start: "09:30", end: "18:30" },
  NDR: { start: "11:00", end: "20:00" },
};

const BRANDS: BrandSeed[] = [
  // --- 23 single-resource brands -------------------------------------------------
  // All single-resource brands except B09 use a 24-ish-day calendar (SUN_HOLIDAY_OFF
  // or a Mon–Sat / Tue–Sun CUSTOM mask). B09 stays on 365 as the intentional demo risk.
  { id: "B01", name: "Nocturne Skincare", slug: "nocturne-skincare", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E01", expectedResources: 1 },
  { id: "B02", name: "Kettle & Co", slug: "kettle-and-co", processes: ["CS", "RET"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E02", expectedResources: 1 },
  { id: "B03", name: "Verdant Home", slug: "verdant-home", processes: ["CS", "RET"], calendarType: "SUN_HOLIDAY_OFF", owner: "E03", expectedResources: 1 },
  { id: "B04", name: "Pace Athletics", slug: "pace-athletics", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E04", expectedResources: 1 },
  { id: "B05", name: "Loom & Lake", slug: "loom-and-lake", processes: ["CS", "ACC"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E05", expectedResources: 1 },
  { id: "B06", name: "Saffron Threads", slug: "saffron-threads", processes: ["CS", "NDR"], calendarType: "SUN_HOLIDAY_OFF", owner: "E06", expectedResources: 1 },
  { id: "B07", name: "Ember & Oak", slug: "ember-and-oak", processes: ["ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E07", expectedResources: 1 },
  { id: "B08", name: "Mango Muddle", slug: "mango-muddle", processes: ["CS", "ACC"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E08", expectedResources: 1 },
  // B09 is deliberately infeasible: single-resource, 365 days, and a leave on 16 Dec.
  { id: "B09", name: "Bluewing Coffee", slug: "bluewing-coffee", processes: ["CS", "ACC"], calendarType: "365", owner: "E10", expectedResources: 1 },
  { id: "B10", name: "Terra Bloom", slug: "terra-bloom", processes: ["CS", "RET"], calendarType: "SUN_HOLIDAY_OFF", owner: "E11", expectedResources: 1 },
  { id: "B11", name: "Copper Kettle", slug: "copper-kettle", processes: ["CS", "ACC"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E12", expectedResources: 1 },
  { id: "B12", name: "Moonlit Mills", slug: "moonlit-mills", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E13", expectedResources: 1 },
  { id: "B13", name: "Fern & Fable", slug: "fern-and-fable", processes: ["CS"], calendarType: "SUN_HOLIDAY_OFF", owner: "E14", expectedResources: 1 },
  { id: "B14", name: "Barefoot Botanics", slug: "barefoot-botanics", processes: ["CS", "NDR"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E15", expectedResources: 1 },
  { id: "B15", name: "Juniper Jar", slug: "juniper-jar", processes: ["ACC"], calendarType: "CUSTOM", customWeekdays: "2,3,4,5,6", owner: "E16", expectedResources: 1 },
  { id: "B16", name: "Studio Serein", slug: "studio-serein", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E18", expectedResources: 1 },
  { id: "B17", name: "The Daily Grind", slug: "the-daily-grind", processes: ["CS"], calendarType: "SUN_HOLIDAY_OFF", owner: "E19", expectedResources: 1 },
  { id: "B18", name: "Willow & Wren", slug: "willow-and-wren", processes: ["CS", "RET"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E20", expectedResources: 1 },
  { id: "B19", name: "Clay Confidential", slug: "clay-confidential", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E21", expectedResources: 1 },
  { id: "B20", name: "Hush Hush Hair", slug: "hush-hush-hair", processes: ["CS"], calendarType: "SUN_HOLIDAY_OFF", owner: "E22", expectedResources: 1 },
  { id: "B21", name: "Alto Aromas", slug: "alto-aromas", processes: ["CS", "NDR"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", owner: "E23", expectedResources: 1 },
  { id: "B22", name: "Puff & Petal", slug: "puff-and-petal", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", owner: "E25", expectedResources: 1 },
  { id: "B23", name: "Northstar Nutrition", slug: "northstar-nutrition", processes: ["CS"], calendarType: "SUN_HOLIDAY_OFF", owner: "E26", expectedResources: 1 },

  // --- 5 multi-resource brands ---------------------------------------------------
  // B24: two people, processes split by person.
  { id: "B24", name: "Copperline Gear", slug: "copperline-gear", processes: ["CS", "ACC"], calendarType: "SUN_HOLIDAY_OFF", team: { CS: ["E09"], ACC: ["E17"] }, expectedResources: 2 },
  // B25: three people. CS runs 365 while ACC/RET follow the Sunday/holiday-off schedule.
  // This is the explicitly graded per-process calendar case.
  { id: "B25", name: "Paper Boat Pantry", slug: "paper-boat-pantry", processes: ["CS", "ACC", "RET"], calendarType: "365", calendarByProcess: { ACC: "SUN_HOLIDAY_OFF", RET: "SUN_HOLIDAY_OFF" }, team: { CS: ["E24"], ACC: ["E31"], RET: ["E32"] }, expectedResources: 3 },
  // B26: three people, CS has two assignees (shared coverage); ACC follows a shorter week.
  { id: "B26", name: "Solace Sleep", slug: "solace-sleep", processes: ["CS", "ACC"], calendarType: "HOLIDAY_OFF", calendarByProcess: { ACC: "SUN_HOLIDAY_OFF" }, team: { CS: ["E27", "E28"], ACC: ["E29"] }, expectedResources: 3 },
  // B27: four people. CS requires two staff on operating days, so it uses the shorter
  // Sunday/holiday-off calendar; ACC stays on HOLIDAY_OFF with two assigned people.
  { id: "B27", name: "Riverstone Ritual", slug: "riverstone-ritual", processes: ["CS", "ACC"], calendarType: "HOLIDAY_OFF", calendarByProcess: { CS: "SUN_HOLIDAY_OFF" }, minStaff: { CS: 2 }, team: { CS: ["E33", "E34"], ACC: ["E35", "E36"] }, expectedResources: 4 },
  // B28: three people, CS has two assignees.
  { id: "B28", name: "Wildgrain Foods", slug: "wildgrain-foods", processes: ["CS", "ACC"], calendarType: "CUSTOM", customWeekdays: "1,2,3,4,5,6", team: { CS: ["E37", "E38"], ACC: ["E30"] }, expectedResources: 3 },
];

/**
 * Secondary assignments create deliberate cross-brand contention. The
 * primary-resource counts above stay exact; these are backups (is_primary = 0)
 * for a sole-resource brand owner.
 */
const CROSS_BRAND_ASSIGNMENTS: { employeeId: string; brandProcessId: string }[] = [
  { employeeId: "E02", brandProcessId: "BP-B25-CS" },
  { employeeId: "E03", brandProcessId: "BP-B26-CS" },
];

function assigneesFor(brand: BrandSeed, code: ProcessCode): string[] {
  const team = brand.team?.[code];
  if (team && team.length > 0) return team;
  if (brand.owner) return [brand.owner];
  throw new Error(`seed: no assignee configured for ${brand.id}/${code}`);
}

const brandProcessRows = BRANDS.flatMap((brand) =>
  brand.processes.map((code) => {
    const calendarType = brand.calendarByProcess?.[code] ?? brand.calendarType;

    return {
      id: `BP-${brand.id}-${code}`,
      brandId: brand.id,
      processId: code,
      calendarType,
      customWeekdays: calendarType === "CUSTOM" ? brand.customWeekdays ?? "" : "",
      minStaff: brand.minStaff?.[code] ?? 1,
      shiftStart: SHIFTS[code].start,
      shiftEnd: SHIFTS[code].end,
    };
  }),
);

const brandProcessIds = new Set(brandProcessRows.map((bp) => bp.id));

// Data-quality checks that fail loudly rather than producing a broken demo.
for (const brand of BRANDS) {
  const unique = new Set(brand.processes.flatMap((code) => assigneesFor(brand, code)));
  if (unique.size !== brand.expectedResources) {
    throw new Error(
      `seed: ${brand.id} expects ${brand.expectedResources} resources but has ${unique.size}`,
    );
  }
  if (brand.owner && brand.processes.some((code) => assigneesFor(brand, code).some((id) => id !== brand.owner))) {
    throw new Error(`seed: ${brand.id} is single-resource but has more than one assignee`);
  }
}

const primaryAssignmentRows = BRANDS.flatMap((brand) =>
  brand.processes.flatMap((code) =>
    assigneesFor(brand, code).map((employeeId) => ({
      employeeId,
      brandProcessId: `BP-${brand.id}-${code}`,
      isPrimary: 1 as const,
      weight: 1,
      effectiveFrom: null as string | null,
    })),
  ),
);

let assignmentSequence = 0;
const assignmentRows = [
  ...primaryAssignmentRows,
  ...CROSS_BRAND_ASSIGNMENTS.map((row) => ({
    employeeId: row.employeeId,
    brandProcessId: row.brandProcessId,
    isPrimary: 0 as const,
    weight: 1,
    effectiveFrom: null as string | null,
  })),
].map((row) => ({
  id: `ASG-${String(++assignmentSequence).padStart(3, "0")}`,
  ...row,
}));

for (const row of assignmentRows) {
  if (!EMPLOYEE_IDS.has(row.employeeId)) throw new Error(`seed: unknown employee ${row.employeeId}`);
  if (!brandProcessIds.has(row.brandProcessId)) throw new Error(`seed: unknown brand-process ${row.brandProcessId}`);
}

const assignedEmployeeIds = new Set(assignmentRows.map((row) => row.employeeId));
const unassignedEmployees = EMPLOYEES.filter((employee) => !assignedEmployeeIds.has(employee.id));
if (unassignedEmployees.length > 0) {
  throw new Error(`seed: unassigned employees: ${unassignedEmployees.map((e) => e.id).join(", ")}`);
}

// ---------------------------------------------------------------------------
// Current-month scenario data
// ---------------------------------------------------------------------------

const month = monthOfToday();
const days = eachDayOfMonth(month);

function dayOf(day: number): string {
  const iso = days[day - 1];
  if (!iso) throw new Error(`seed: day ${day} is outside ${month}`);
  return iso;
}

/**
 * Four global holidays in the current month. December (the demo month) gets
 * the real Indian holiday cluster around Christmas; other months get a
 * deterministic company-holiday fallback so the script remains runnable.
 */
function buildGlobalHolidays(monthValue: string, monthDays: string[]): { name: string; date: string }[] {
  const monthNumber = Number(monthValue.slice(5, 7));
  const pick = (day: number) => monthDays[Math.min(day, monthDays.length) - 1]!;

  if (monthNumber === 12) {
    return [
      { name: "Christmas Eve", date: pick(24) },
      { name: "Christmas Day", date: pick(25) },
      { name: "Guru Gobind Singh Jayanti", date: pick(27) },
      { name: "New Year's Eve", date: pick(31) },
    ];
  }

  return [
    { name: "New Year's Day", date: pick(1) },
    { name: "Company Wellness Day", date: pick(10) },
    { name: "Annual Town Hall", date: pick(18) },
    { name: "Community Service Day", date: pick(26) },
  ];
}

const GLOBAL_HOLIDAYS = buildGlobalHolidays(month, days);
const HOLIDAYS = [
  ...GLOBAL_HOLIDAYS.map((holiday, index) => ({
    id: `HOL-${String(index + 1).padStart(2, "0")}`,
    date: holiday.date,
    name: holiday.name,
    scope: "global",
  })),
  {
    id: `HOL-${String(GLOBAL_HOLIDAYS.length + 1).padStart(2, "0")}`,
    date: days[Math.min(30, days.length) - 1]!,
    name: "Annual stock count — Solace Sleep",
    scope: "B26",
  },
];

interface LeaveSeed {
  id: string;
  employeeId: string;
  fromDay: number;
  toDay: number;
  type: LeaveType;
  status: LeaveStatus;
  note: string;
}

const LEAVES: LeaveSeed[] = [
  // Demo gap: B09 is a 365-calendar single-resource brand and E10 is its only resource.
  { id: "LV-01", employeeId: "E10", fromDay: 16, toDay: 16, type: "planned", status: "approved", note: "Family function — no backup for Bluewing Coffee (B09)" },
  // Demo coverage: B26 CS has two assignees, so one leave is absorbed by the other.
  { id: "LV-02", employeeId: "E27", fromDay: 17, toDay: 17, type: "planned", status: "approved", note: "Personal day — Neha Trivedi covers Solace Sleep CS" },
  // The rest deliberately target shared processes so they do not create extra gaps.
  { id: "LV-03", employeeId: "E28", fromDay: 10, toDay: 10, type: "sick", status: "approved", note: "Viral fever — Kunal Bansal covers Solace Sleep CS" },
  { id: "LV-04", employeeId: "E36", fromDay: 11, toDay: 11, type: "comp_off", status: "approved", note: "Comp-off for weekend launch — Harish Kumar covers Riverstone ACC" },
  { id: "LV-05", employeeId: "E37", fromDay: 14, toDay: 15, type: "planned", status: "approved", note: "Travel to hometown — Zoya Ali covers Wildgrain CS" },
  { id: "LV-06", employeeId: "E38", fromDay: 22, toDay: 22, type: "unpaid", status: "approved", note: "Personal errand — Omkar Patil covers Wildgrain CS" },
  { id: "LV-07", employeeId: "E35", fromDay: 23, toDay: 23, type: "sick", status: "approved", note: "Food poisoning — Diya Chandra covers Riverstone ACC" },
  { id: "LV-08", employeeId: "E35", fromDay: 29, toDay: 29, type: "comp_off", status: "approved", note: "Comp-off for quarter-end support — Diya Chandra covers Riverstone ACC" },
  // Pending leave: the scheduler must ignore this row.
  { id: "LV-09", employeeId: "E12", fromDay: 21, toDay: 21, type: "planned", status: "pending", note: "Awaiting manager approval" },
];

interface ExceptionSeed {
  id: string;
  brandProcessId: string;
  day: number;
  isOperating: boolean;
  minStaffOverride: number | null;
  reason: string;
}

const CALENDAR_EXCEPTIONS: ExceptionSeed[] = [
  // A brand that normally operates is closed for an internal event.
  { id: "CE-01", brandProcessId: "BP-B17-CS", day: 18, isOperating: false, minStaffOverride: null, reason: "Annual inventory & team offsite" },
  // A brand that normally closes on Monday opens for an extended sale.
  { id: "CE-02", brandProcessId: "BP-B15-ACC", day: 14, isOperating: true, minStaffOverride: null, reason: "Extended Cyber Week sale" },
  // A staffing override on an already-operating day (weekend demand is lower).
  { id: "CE-03", brandProcessId: "BP-B27-CS", day: 19, isOperating: true, minStaffOverride: 1, reason: "Reduced weekend demand" },
];

interface OverrideSeed {
  id: string;
  employeeId: string;
  day: number;
  isAvailable: boolean;
  reason: string;
}

const AVAILABILITY_OVERRIDES: OverrideSeed[] = [
  { id: "OV-01", employeeId: "E28", day: 18, isAvailable: false, reason: "Personal appointment — unavailable all day; Kunal Bansal covers CS" },
  { id: "OV-02", employeeId: "E01", day: 20, isAvailable: true, reason: "Opted in to cover Sunday CS backlog" },
];

// ---------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------

const deleteOrder = [
  "roster_entries",
  "rosters",
  "availability_overrides",
  "leaves",
  "holidays",
  "assignments",
  "calendar_exceptions",
  "brand_processes",
  "processes",
  "brands",
  "employees",
  "pods",
] as const;

const db = getDb();
const reset = process.argv.includes("--reset");

const seed = db.transaction(() => {
  // Clear everything in FK-safe order. This is what makes the script idempotent.
  for (const table of deleteOrder) {
    db.prepare(`DELETE FROM ${table}`).run();
  }

  const insertPod = db.prepare("INSERT INTO pods (id, name, pod_lead_id) VALUES (?, ?, ?)");
  const updatePodLead = db.prepare("UPDATE pods SET pod_lead_id = ? WHERE id = ?");
  const insertEmployee = db.prepare(`
    INSERT INTO employees
      (id, name, email, pod_id, role, active, off_pattern, preferred_off_weekdays, max_days_per_week, joined_on)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertBrand = db.prepare("INSERT INTO brands (id, name, slug, active) VALUES (?, ?, ?, ?)");
  const insertProcess = db.prepare("INSERT INTO processes (id, name, code, color) VALUES (?, ?, ?, ?)");
  const insertBrandProcess = db.prepare(`
    INSERT INTO brand_processes
      (id, brand_id, process_id, calendar_type, custom_weekdays, min_staff, shift_start, shift_end)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAssignment = db.prepare(`
    INSERT INTO assignments
      (id, employee_id, brand_process_id, is_primary, weight, effective_from, effective_to)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertException = db.prepare(`
    INSERT INTO calendar_exceptions
      (id, brand_process_id, date, is_operating, min_staff_override, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertHoliday = db.prepare("INSERT INTO holidays (id, date, name, scope) VALUES (?, ?, ?, ?)");
  const insertLeave = db.prepare(`
    INSERT INTO leaves (id, employee_id, from_date, to_date, type, status, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertOverride = db.prepare(`
    INSERT INTO availability_overrides (id, employee_id, date, is_available, reason)
    VALUES (?, ?, ?, ?, ?)
  `);
  const upsertSettings = db.prepare(`
    INSERT INTO org_settings (id, max_consecutive_days, min_weekly_offs, fairness_threshold)
    VALUES (1, 6, 1, 1)
    ON CONFLICT(id) DO UPDATE SET
      max_consecutive_days = excluded.max_consecutive_days,
      min_weekly_offs = excluded.min_weekly_offs,
      fairness_threshold = excluded.fairness_threshold
  `);

  // Pods are inserted with a null lead because employees do not exist yet.
  for (const pod of PODS) {
    insertPod.run(pod.id, pod.name, null);
  }

  for (const employee of EMPLOYEES) {
    const email = `${employee.name.toLowerCase().replace(/\s+/g, ".")}@datastraw.example`;
    insertEmployee.run(
      employee.id,
      employee.name,
      email,
      employee.podId,
      employee.role,
      1,
      employee.offPattern,
      employee.preferredOffWeekdays,
      6,
      employee.joinedOn,
    );
  }

  for (const pod of PODS) {
    updatePodLead.run(pod.leadId, pod.id);
  }

  for (const brand of BRANDS) {
    insertBrand.run(brand.id, brand.name, brand.slug, 1);
  }

  for (const process of PROCESSES) {
    insertProcess.run(process.id, process.name, process.id, process.color);
  }

  for (const bp of brandProcessRows) {
    insertBrandProcess.run(
      bp.id,
      bp.brandId,
      bp.processId,
      bp.calendarType,
      bp.customWeekdays,
      bp.minStaff,
      bp.shiftStart,
      bp.shiftEnd,
    );
  }

  for (const assignment of assignmentRows) {
    insertAssignment.run(
      assignment.id,
      assignment.employeeId,
      assignment.brandProcessId,
      assignment.isPrimary,
      assignment.weight,
      assignment.effectiveFrom,
      null,
    );
  }

  for (const exception of CALENDAR_EXCEPTIONS) {
    insertException.run(
      exception.id,
      exception.brandProcessId,
      dayOf(exception.day),
      exception.isOperating ? 1 : 0,
      exception.minStaffOverride,
      exception.reason,
    );
  }

  for (const holiday of HOLIDAYS) {
    insertHoliday.run(holiday.id, holiday.date, holiday.name, holiday.scope);
  }

  for (const leave of LEAVES) {
    insertLeave.run(
      leave.id,
      leave.employeeId,
      dayOf(leave.fromDay),
      dayOf(leave.toDay),
      leave.type,
      leave.status,
      leave.note,
    );
  }

  for (const override of AVAILABILITY_OVERRIDES) {
    insertOverride.run(
      override.id,
      override.employeeId,
      dayOf(override.day),
      override.isAvailable ? 1 : 0,
      override.reason,
    );
  }

  upsertSettings.run();
});

seed();

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

const count = (table: string): number => {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number };
  return row.n;
};

const summaryTables = [
  "pods",
  "employees",
  "brands",
  "processes",
  "brand_processes",
  "assignments",
  "calendar_exceptions",
  "holidays",
  "leaves",
  "availability_overrides",
  "rosters",
  "roster_entries",
];

const employeeById = new Map(EMPLOYEES.map((employee) => [employee.id, employee]));
const employeeName = (id: string) => employeeById.get(id)?.name ?? id;
const christmas = GLOBAL_HOLIDAYS.find((holiday) => holiday.name === "Christmas Day") ?? GLOBAL_HOLIDAYS[0]!;
const brandHoliday = HOLIDAYS.find((holiday) => holiday.scope !== "global")!;

console.log("");
console.log(`Seed complete — ${monthLabel(month)}${reset ? " (reset mode)" : ""}`);
console.log(`Database: ${dbPath()}`);
console.log("");
console.log("Row counts");
const width = Math.max(...summaryTables.map((table) => table.length));
for (const table of summaryTables) {
  console.log(`  ${table.padEnd(width)}  ${String(count(table)).padStart(3)}`);
}
console.log("");
console.log("Demo scenarios");
console.log(`  Sole-resource gap    ${longDate(dayOf(16))} — ${employeeName("E10")} (E10) on approved planned leave; Bluewing Coffee (B09, 365-day) has no backup.`);
console.log(`  Multi-resource cover ${longDate(dayOf(17))} — ${employeeName("E27")} (E27) on leave; Solace Sleep (B26) CS is still covered by ${employeeName("E28")} (E28).`);
console.log(`  Public holiday       ${longDate(christmas.date)} — ${christmas.name} (global).`);
console.log(`  Brand holiday        ${longDate(brandHoliday.date)} — ${brandHoliday.name} (scope ${brandHoliday.scope}).`);
console.log(`  Pending leave        ${longDate(dayOf(21))} — ${employeeName("E12")} (E12); must be ignored by the scheduler.`);
console.log("");
