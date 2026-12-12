import { describe, expect, it } from "vitest";
import { eachDayOfMonth, weekdayOf } from "@/lib/dates";
import { generateRoster } from "../index";
import type {
  CalendarType,
  RosterEntry,
  SchedAssignment,
  SchedBrandProcess,
  SchedEmployee,
  SchedException,
  SchedHoliday,
  SchedLeave,
  SchedLockedEntry,
  SchedOverride,
  SchedulingInput,
} from "../types";

const MONTH = "2026-01"; // 31 days
const DAYS = eachDayOfMonth(MONTH);

function employee(
  id: string,
  overrides: Partial<SchedEmployee> = {},
): SchedEmployee {
  return {
    id,
    name: id,
    podId: "pod-1",
    offPattern: "fixed",
    preferredOffWeekdays: [0],
    maxDaysPerWeek: 7,
    ...overrides,
  };
}

function brandProcess(
  id: string,
  overrides: Partial<SchedBrandProcess> = {},
): SchedBrandProcess {
  return {
    id,
    brandId: "brand-1",
    brandName: "Brand One",
    processId: "process-1",
    processName: "CS",
    processCode: "CS",
    calendarType: "365",
    customWeekdays: [],
    minStaff: 1,
    ...overrides,
  };
}

function assignment(
  employeeId: string,
  brandProcessId: string,
  overrides: Partial<SchedAssignment> = {},
): SchedAssignment {
  return {
    employeeId,
    brandProcessId,
    isPrimary: false,
    weight: 1,
    ...overrides,
  };
}

function baseInput(overrides: Partial<SchedulingInput> = {}): SchedulingInput {
  return {
    month: MONTH,
    employees: [],
    brandProcesses: [],
    assignments: [],
    holidays: [],
    leaves: [],
    overrides: [],
    exceptions: [],
    lockedEntries: [],
    rules: { maxConsecutiveDays: 6, minWeeklyOffs: 0, fairnessThreshold: 99 },
    seed: 7,
    ...overrides,
  };
}

function entriesFor(
  entries: RosterEntry[],
  employeeId: string,
  date: string,
): RosterEntry[] {
  return entries.filter(
    (entry) => entry.employeeId === employeeId && entry.date === date,
  );
}

function blocking(result: ReturnType<typeof generateRoster>) {
  return result.conflicts.filter((conflict) => conflict.severity === "blocking");
}

describe("scheduling engine", () => {
  it("covers every day on a 365 calendar with a single-resource brand", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [employee("alice", { maxDaysPerWeek: 7 })],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id, { isPrimary: true })],
      }),
    );

    expect(result.stats.coverageRate).toBe(1);
    expect(blocking(result)).toEqual([]);
    for (const date of DAYS) {
      const entries = entriesFor(result.entries, "alice", date);
      expect(entries).toHaveLength(1);
      expect(entries[0].status).toBe("working");
      expect(entries[0].brandProcessId).toBe(bp.id);
    }
  });

  it("keeps 100% coverage while a backup lets employees take weekly offs", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [
          employee("alice", { maxDaysPerWeek: 6, preferredOffWeekdays: [0] }),
          employee("bob", { maxDaysPerWeek: 6, preferredOffWeekdays: [6] }),
        ],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id), assignment("bob", bp.id)],
        rules: { maxConsecutiveDays: 6, minWeeklyOffs: 1, fairnessThreshold: 99 },
      }),
    );

    expect(result.stats.coverageRate).toBe(1);
    expect(blocking(result)).toEqual([]);
    for (const employeeId of ["alice", "bob"]) {
      expect(
        result.entries.some(
          (entry) =>
            entry.employeeId === employeeId && entry.status === "weekly_off",
        ),
      ).toBe(true);
    }
  });

  it("flags a structurally infeasible single-resource 7-day process", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [employee("alice", { maxDaysPerWeek: 6 })],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id)],
        rules: { maxConsecutiveDays: 6, minWeeklyOffs: 1, fairnessThreshold: 99 },
      }),
    );

    const structural = result.conflicts.find(
      (conflict) => conflict.code === "STRUCTURAL_INFEASIBLE",
    );
    expect(structural).toBeDefined();
    expect(structural?.severity).toBe("blocking");
    expect(structural?.message).toContain("Needs 31");
    expect(structural?.message).toContain("26");
  });

  it("covers a multi-employee brand when one employee is on leave", () => {
    const bp = brandProcess("bp-1");
    const leave: SchedLeave = {
      employeeId: "bob",
      fromDate: "2026-01-06",
      toDate: "2026-01-08",
      type: "planned",
      status: "approved",
    };
    const result = generateRoster(
      baseInput({
        employees: [employee("alice"), employee("bob")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id), assignment("bob", bp.id)],
        leaves: [leave],
      }),
    );

    expect(result.stats.coverageRate).toBe(1);
    expect(blocking(result)).toEqual([]);
    for (const date of ["2026-01-06", "2026-01-07", "2026-01-08"]) {
      expect(entriesFor(result.entries, "bob", date)[0].status).toBe("leave");
      expect(
        entriesFor(result.entries, "alice", date).some(
          (entry) => entry.status === "working",
        ),
      ).toBe(true);
    }
  });

  it("never overwrites approved leave with a working entry", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [employee("alice"), employee("bob")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id), assignment("bob", bp.id)],
        leaves: [
          {
            employeeId: "bob",
            fromDate: "2026-01-06",
            toDate: "2026-01-08",
            type: "planned",
            status: "approved",
          },
        ],
      }),
    );

    for (const date of ["2026-01-06", "2026-01-07", "2026-01-08"]) {
      const entries = entriesFor(result.entries, "bob", date);
      expect(entries).toHaveLength(1);
      expect(entries[0].status).toBe("leave");
      expect(entries[0].brandProcessId).toBeNull();
    }
  });

  it("respects a holiday for HOLIDAY_OFF but ignores it for 365", () => {
    const holidayOff = brandProcess("bp-holiday", {
      brandId: "brand-holiday",
      brandName: "Holiday Brand",
      calendarType: "HOLIDAY_OFF",
    });
    const alwaysOn = brandProcess("bp-365", {
      brandId: "brand-365",
      brandName: "Always On",
      calendarType: "365",
    });
    const holiday: SchedHoliday = { date: "2026-01-15", scope: "global" };

    const result = generateRoster(
      baseInput({
        employees: [employee("holiday-worker"), employee("always-worker")],
        brandProcesses: [holidayOff, alwaysOn],
        assignments: [
          assignment("holiday-worker", holidayOff.id),
          assignment("always-worker", alwaysOn.id),
        ],
        holidays: [holiday],
      }),
    );

    expect(entriesFor(result.entries, "holiday-worker", "2026-01-15")[0].status).toBe(
      "holiday",
    );
    expect(entriesFor(result.entries, "always-worker", "2026-01-15")[0]).toMatchObject({
      status: "working",
      brandProcessId: alwaysOn.id,
    });
  });

  it("never schedules a Sunday for a SUN_HOLIDAY_OFF process", () => {
    const bp = brandProcess("bp-sun", {
      calendarType: "SUN_HOLIDAY_OFF" as CalendarType,
    });
    const result = generateRoster(
      baseInput({
        employees: [employee("alice")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id)],
      }),
    );

    const sundays = DAYS.filter((date) => weekdayOf(date) === 0);
    expect(sundays.length).toBeGreaterThan(0);
    for (const date of sundays) {
      expect(
        entriesFor(result.entries, "alice", date).some(
          (entry) => entry.status === "working",
        ),
      ).toBe(false);
    }
    expect(result.stats.coverageRate).toBe(1);
  });

  it("is deterministic for the same input and seed", () => {
    const bp1 = brandProcess("bp-1", { brandName: "Alpha" });
    const bp2 = brandProcess("bp-2", {
      brandId: "brand-2",
      brandName: "Beta",
      calendarType: "HOLIDAY_OFF",
    });
    const input = baseInput({
      employees: [
        employee("alice", { preferredOffWeekdays: [0, 6] }),
        employee("bob", { offPattern: "rotating", preferredOffWeekdays: [0] }),
        employee("carol"),
      ],
      brandProcesses: [bp1, bp2],
      assignments: [
        assignment("alice", bp1.id, { isPrimary: true }),
        assignment("bob", bp1.id),
        assignment("bob", bp2.id),
        assignment("carol", bp2.id, { isPrimary: true }),
      ],
      holidays: [{ date: "2026-01-15", scope: "global" }],
      leaves: [
        {
          employeeId: "carol",
          fromDate: "2026-01-20",
          toDate: "2026-01-21",
          type: "sick",
          status: "approved",
        },
      ],
      overrides: [{ employeeId: "alice", date: "2026-01-22", isAvailable: false }],
      lockedEntries: [
        {
          employeeId: "alice",
          date: "2026-01-10",
          status: "working",
          brandProcessId: bp1.id,
        },
      ],
      exceptions: [
        { brandProcessId: bp2.id, date: "2026-01-12", isOperating: false },
      ],
      rules: { maxConsecutiveDays: 6, minWeeklyOffs: 1, fairnessThreshold: 2 },
      seed: 12345,
    });

    const first = generateRoster(input);
    const second = generateRoster(input);

    expect(second).toEqual(first);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it("preserves a locked working entry exactly", () => {
    const bp = brandProcess("bp-1");
    const locked: SchedLockedEntry = {
      employeeId: "alice",
      date: "2026-01-10",
      status: "working",
      brandProcessId: bp.id,
    };
    const result = generateRoster(
      baseInput({
        employees: [employee("alice")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id)],
        lockedEntries: [locked],
      }),
    );

    const entries = entriesFor(result.entries, "alice", "2026-01-10").filter(
      (entry) => entry.status === "working",
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      status: "working",
      brandProcessId: bp.id,
      locked: true,
    });
  });

  it("reports COVERAGE_GAP when min_staff=2 but only one employee is assigned", () => {
    const bp = brandProcess("bp-1", { minStaff: 2 });
    const result = generateRoster(
      baseInput({
        employees: [employee("alice")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id)],
      }),
    );

    const gap = result.conflicts.find(
      (conflict) => conflict.code === "COVERAGE_GAP",
    );
    expect(gap).toBeDefined();
    expect(gap?.severity).toBe("blocking");
    expect(gap?.brandProcessId).toBe(bp.id);
    expect(gap?.suggestion).toContain("No in-system resolution");
    expect(result.stats.coverageRate).toBe(0.5);
  });

  it("preserves a locked working entry and flags LEAVE_CONFLICT", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [employee("alice")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id)],
        leaves: [
          {
            employeeId: "alice",
            fromDate: "2026-01-14",
            toDate: "2026-01-14",
            type: "planned",
            status: "approved",
          },
        ],
        lockedEntries: [
          {
            employeeId: "alice",
            date: "2026-01-14",
            status: "working",
            brandProcessId: bp.id,
          },
        ],
      }),
    );

    const locked = entriesFor(result.entries, "alice", "2026-01-14").find(
      (entry) => entry.status === "working",
    );
    expect(locked?.locked).toBe(true);
    expect(
      result.conflicts.some(
        (conflict) => conflict.code === "LEAVE_CONFLICT" && conflict.severity === "blocking",
      ),
    ).toBe(true);
  });

  it("flags DOUBLE_BOOKED when locked entries put one employee on two processes", () => {
    const bp1 = brandProcess("bp-1", { brandName: "Alpha" });
    const bp2 = brandProcess("bp-2", { brandName: "Beta" });
    const result = generateRoster(
      baseInput({
        employees: [employee("alice")],
        brandProcesses: [bp1, bp2],
        assignments: [assignment("alice", bp1.id), assignment("alice", bp2.id)],
        lockedEntries: [
          {
            employeeId: "alice",
            date: "2026-01-10",
            status: "working",
            brandProcessId: bp1.id,
          },
          {
            employeeId: "alice",
            date: "2026-01-10",
            status: "working",
            brandProcessId: bp2.id,
          },
        ],
      }),
    );

    expect(
      result.conflicts.some(
        (conflict) => conflict.code === "DOUBLE_BOOKED" && conflict.severity === "blocking",
      ),
    ).toBe(true);
  });

  it("reports OVERSTAFFED when locked entries exceed min_staff", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [employee("alice"), employee("bob")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id), assignment("bob", bp.id)],
        lockedEntries: [
          {
            employeeId: "alice",
            date: "2026-01-10",
            status: "working",
            brandProcessId: bp.id,
          },
          {
            employeeId: "bob",
            date: "2026-01-10",
            status: "working",
            brandProcessId: bp.id,
          },
        ],
      }),
    );

    expect(
      result.conflicts.some(
        (conflict) =>
          conflict.code === "OVERSTAFFED" &&
          conflict.severity === "info" &&
          conflict.date === "2026-01-10",
      ),
    ).toBe(true);
  });

  it("reports SOLE_RESOURCE_ABSENT when the only resource is on leave", () => {
    const bp = brandProcess("bp-1");
    const result = generateRoster(
      baseInput({
        employees: [employee("Solo")],
        brandProcesses: [bp],
        assignments: [assignment("Solo", bp.id)],
        leaves: [
          {
            employeeId: "Solo",
            fromDate: "2026-01-14",
            toDate: "2026-01-14",
            type: "planned",
            status: "approved",
          },
        ],
      }),
    );

    const sole = result.conflicts.find(
      (conflict) => conflict.code === "SOLE_RESOURCE_ABSENT",
    );
    expect(sole).toBeDefined();
    expect(sole?.severity).toBe("blocking");
    expect(sole?.message).toContain("Solo");
    expect(sole?.message.toLowerCase()).toContain("leave");
  });

  it("lets one employee cover two processes of the same brand without a gap", () => {
    const cs = brandProcess("bp-cs", {
      brandId: "shared-brand",
      brandName: "Shared Brand",
      processId: "cs",
      processName: "CS",
    });
    const acc = brandProcess("bp-acc", {
      brandId: "shared-brand",
      brandName: "Shared Brand",
      processId: "acc",
      processName: "ACC",
    });
    const result = generateRoster(
      baseInput({
        employees: [employee("alice", { maxDaysPerWeek: 7 })],
        brandProcesses: [cs, acc],
        assignments: [
          assignment("alice", cs.id, { isPrimary: true }),
          assignment("alice", acc.id),
        ],
        rules: { maxConsecutiveDays: 40, minWeeklyOffs: 0, fairnessThreshold: 99 },
      }),
    );

    expect(
      result.conflicts.filter(
        (conflict) =>
          conflict.code === "COVERAGE_GAP" ||
          conflict.code === "SOLE_RESOURCE_ABSENT",
      ),
    ).toEqual([]);
    expect(result.stats.personDays).toBe(DAYS.length);
    expect(result.stats.coverageRate).toBe(1);
    for (const date of DAYS) {
      expect(entriesFor(result.entries, "alice", date)).toHaveLength(1);
      expect(entriesFor(result.entries, "alice", date)[0].status).toBe("working");
    }
  });

  it("needs both people when two same-brand processes have disjoint assignees", () => {
    const cs = brandProcess("bp-cs", {
      brandId: "split-brand",
      brandName: "Split Brand",
      processName: "CS",
    });
    const acc = brandProcess("bp-acc", {
      brandId: "split-brand",
      brandName: "Split Brand",
      processName: "ACC",
    });
    const result = generateRoster(
      baseInput({
        employees: [employee("alice"), employee("bob")],
        brandProcesses: [cs, acc],
        assignments: [assignment("alice", cs.id), assignment("bob", acc.id)],
        rules: { maxConsecutiveDays: 40, minWeeklyOffs: 0, fairnessThreshold: 99 },
      }),
    );

    expect(
      result.conflicts.filter((conflict) => conflict.code === "COVERAGE_GAP"),
    ).toEqual([]);
    expect(result.stats.coverageRate).toBe(1);
    for (const date of DAYS) {
      expect(entriesFor(result.entries, "alice", date)[0].status).toBe("working");
      expect(entriesFor(result.entries, "bob", date)[0].status).toBe("working");
    }
    expect(result.stats.personDays).toBe(DAYS.length * 2);
  });

  it("puts both employees on shift when a shared process has min_staff=2", () => {
    const bp = brandProcess("bp-1", { minStaff: 2 });
    const result = generateRoster(
      baseInput({
        employees: [employee("alice"), employee("bob")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id), assignment("bob", bp.id)],
        rules: { maxConsecutiveDays: 40, minWeeklyOffs: 0, fairnessThreshold: 99 },
      }),
    );

    expect(
      result.conflicts.filter((conflict) => conflict.code === "COVERAGE_GAP"),
    ).toEqual([]);
    expect(result.stats.coverageRate).toBe(1);
    for (const date of DAYS) {
      expect(entriesFor(result.entries, "alice", date)[0].status).toBe("working");
      expect(entriesFor(result.entries, "bob", date)[0].status).toBe("working");
    }
    expect(result.stats.personDays).toBe(DAYS.length * 2);
  });

  it("checks structural feasibility per brand, not per process", () => {
    const soloCs = brandProcess("solo-cs", {
      brandId: "solo-brand",
      brandName: "Solo Brand",
      processName: "CS",
    });
    const soloAcc = brandProcess("solo-acc", {
      brandId: "solo-brand",
      brandName: "Solo Brand",
      processName: "ACC",
    });
    const teamCs = brandProcess("team-cs", {
      brandId: "team-brand",
      brandName: "Team Brand",
      processName: "CS",
    });
    const teamAcc = brandProcess("team-acc", {
      brandId: "team-brand",
      brandName: "Team Brand",
      processName: "ACC",
    });

    const result = generateRoster(
      baseInput({
        employees: [
          employee("solo", { maxDaysPerWeek: 6 }),
          employee("team-a", { maxDaysPerWeek: 6 }),
          employee("team-b", { maxDaysPerWeek: 6 }),
        ],
        brandProcesses: [soloCs, soloAcc, teamCs, teamAcc],
        assignments: [
          assignment("solo", soloCs.id),
          assignment("solo", soloAcc.id),
          assignment("team-a", teamCs.id),
          assignment("team-a", teamAcc.id),
          assignment("team-b", teamCs.id),
          assignment("team-b", teamAcc.id),
        ],
        rules: { maxConsecutiveDays: 40, minWeeklyOffs: 1, fairnessThreshold: 99 },
      }),
    );

    const structural = result.conflicts.filter(
      (conflict) => conflict.code === "STRUCTURAL_INFEASIBLE",
    );
    expect(structural).toHaveLength(1);
    expect(structural[0].id).toBe("STRUCTURAL_INFEASIBLE:solo-brand");
    expect(structural[0].message).toContain("Solo Brand");
    expect(structural[0].message).toContain("31");
    expect(structural[0].message).toContain("26");
  });

  it("honours calendar exceptions for closing and min-staff overrides", () => {
    const bp = brandProcess("bp-1");
    const exceptions: SchedException[] = [
      {
        brandProcessId: bp.id,
        date: "2026-01-12",
        isOperating: true,
        minStaffOverride: 2,
      },
      {
        brandProcessId: bp.id,
        date: "2026-01-13",
        isOperating: false,
        minStaffOverride: null,
      },
    ];
    const result = generateRoster(
      baseInput({
        employees: [employee("alice"), employee("bob")],
        brandProcesses: [bp],
        assignments: [assignment("alice", bp.id), assignment("bob", bp.id)],
        exceptions,
      }),
    );

    expect(entriesFor(result.entries, "alice", "2026-01-12")[0].status).toBe("working");
    expect(entriesFor(result.entries, "bob", "2026-01-12")[0].status).toBe("working");

    expect(
      entriesFor(result.entries, "alice", "2026-01-13").some(
        (entry) => entry.status === "working",
      ),
    ).toBe(false);
    expect(
      entriesFor(result.entries, "bob", "2026-01-13").some(
        (entry) => entry.status === "working",
      ),
    ).toBe(false);

    expect(result.stats.coverageRate).toBe(1);
  });
});
