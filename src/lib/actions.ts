"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { generateAndSave, regenerateDraft, updateEntry, publishRoster, amendRoster } from "@/lib/roster-service";
import type { EntryStatus } from "@/lib/scheduler/types";
import { slugify } from "@/lib/utils";

export type ActionResult = { ok: true } | { ok: false; error: string };

function fail(error: unknown): ActionResult {
  const message =
    error instanceof Error ? error.message : "Something went wrong. Please try again.";
  return { ok: false, error: message };
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/roster");
  revalidatePath("/conflicts");
  revalidatePath("/team");
  revalidatePath("/brands");
  revalidatePath("/assignments");
  revalidatePath("/calendar");
  revalidatePath("/settings");
}

/* ------------------------------------------------------------------ */
/* employees & pods                                                    */
/* ------------------------------------------------------------------ */

export async function saveEmployee(input: {
  id?: string;
  name: string;
  email: string;
  podId: string;
  role: string;
  offPattern: "fixed" | "rotating";
  preferredOffWeekdays: number[];
  maxDaysPerWeek: number;
}): Promise<ActionResult> {
  try {
    if (!input.name.trim()) return { ok: false, error: "Name is required." };
    if (!input.email.includes("@")) return { ok: false, error: "A valid email is required." };
    if (!input.podId) return { ok: false, error: "Pick a pod." };

    const db = getDb();
    const weekdays = input.preferredOffWeekdays.join(",") || "0";
    if (input.id) {
      db.prepare(
        `UPDATE employees SET name=@name, email=@email, pod_id=@podId, role=@role,
           off_pattern=@offPattern, preferred_off_weekdays=@weekdays, max_days_per_week=@maxDays
         WHERE id=@id`,
      ).run({
        id: input.id,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        podId: input.podId,
        role: input.role,
        offPattern: input.offPattern,
        weekdays,
        maxDays: Math.min(7, Math.max(1, input.maxDaysPerWeek)),
      });
    } else {
      db.prepare(
        `INSERT INTO employees (id, name, email, pod_id, role, active, off_pattern,
           preferred_off_weekdays, max_days_per_week, joined_on)
         VALUES (@id, @name, @email, @podId, @role, 1, @offPattern, @weekdays, @maxDays, @joined)`,
      ).run({
        id: makeId("E"),
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        podId: input.podId,
        role: input.role,
        offPattern: input.offPattern,
        weekdays,
        maxDays: Math.min(7, Math.max(1, input.maxDaysPerWeek)),
        joined: new Date().toISOString().slice(0, 10),
      });
    }
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setEmployeeActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    getDb().prepare("UPDATE employees SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function savePod(input: {
  id?: string;
  name: string;
  podLeadId?: string | null;
}): Promise<ActionResult> {
  try {
    if (!input.name.trim()) return { ok: false, error: "Pod name is required." };
    const db = getDb();
    if (input.id) {
      db.prepare("UPDATE pods SET name = ?, pod_lead_id = ? WHERE id = ?").run(
        input.name.trim(),
        input.podLeadId ?? null,
        input.id,
      );
    } else {
      db.prepare("INSERT INTO pods (id, name, pod_lead_id) VALUES (?, ?, ?)").run(
        makeId("POD"),
        input.name.trim(),
        input.podLeadId ?? null,
      );
    }
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/* ------------------------------------------------------------------ */
/* brands & processes                                                  */
/* ------------------------------------------------------------------ */

export async function saveBrand(input: {
  id?: string;
  name: string;
}): Promise<ActionResult> {
  try {
    if (!input.name.trim()) return { ok: false, error: "Brand name is required." };
    const db = getDb();
    if (input.id) {
      db.prepare("UPDATE brands SET name = ?, slug = ? WHERE id = ?").run(
        input.name.trim(),
        slugify(input.name),
        input.id,
      );
    } else {
      db.prepare(
        "INSERT INTO brands (id, name, slug, active) VALUES (?, ?, ?, 1)",
      ).run(makeId("B"), input.name.trim(), slugify(input.name));
    }
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function addBrandProcess(input: {
  brandId: string;
  processId: string;
  calendarType: string;
  customWeekdays: number[];
  minStaff: number;
}): Promise<ActionResult> {
  try {
    const db = getDb();
    const exists = db
      .prepare("SELECT id FROM brand_processes WHERE brand_id = ? AND process_id = ?")
      .get(input.brandId, input.processId);
    if (exists) return { ok: false, error: "That process is already set up for this brand." };

    db.prepare(
      `INSERT INTO brand_processes (id, brand_id, process_id, calendar_type, custom_weekdays, min_staff)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      makeId("BP"),
      input.brandId,
      input.processId,
      input.calendarType,
      input.customWeekdays.join(","),
      Math.max(1, input.minStaff),
    );
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function updateBrandProcess(input: {
  id: string;
  calendarType: string;
  customWeekdays: number[];
  minStaff: number;
}): Promise<ActionResult> {
  try {
    getDb()
      .prepare(
        `UPDATE brand_processes SET calendar_type = ?, custom_weekdays = ?, min_staff = ? WHERE id = ?`,
      )
      .run(
        input.calendarType,
        input.customWeekdays.join(","),
        Math.max(1, input.minStaff),
        input.id,
      );
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function toggleAssignment(
  employeeId: string,
  brandProcessId: string,
): Promise<ActionResult> {
  try {
    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM assignments WHERE employee_id = ? AND brand_process_id = ?")
      .get(employeeId, brandProcessId) as { id: string } | undefined;
    if (existing) {
      db.prepare("DELETE FROM assignments WHERE id = ?").run(existing.id);
    } else {
      db.prepare(
        "INSERT INTO assignments (id, employee_id, brand_process_id, is_primary, weight) VALUES (?, ?, ?, 1, 1)",
      ).run(makeId("ASG"), employeeId, brandProcessId);
    }
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/* ------------------------------------------------------------------ */
/* leave, holidays, availability                                       */
/* ------------------------------------------------------------------ */

export async function saveLeave(input: {
  employeeId: string;
  fromDate: string;
  toDate: string;
  type: string;
  status: string;
  note?: string;
}): Promise<ActionResult> {
  try {
    if (!input.employeeId) return { ok: false, error: "Pick an employee." };
    if (!input.fromDate || !input.toDate) return { ok: false, error: "Pick a date range." };
    if (input.toDate < input.fromDate) {
      return { ok: false, error: "The end date must be on or after the start date." };
    }
    getDb()
      .prepare(
        `INSERT INTO leaves (id, employee_id, from_date, to_date, type, status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        makeId("LV"),
        input.employeeId,
        input.fromDate,
        input.toDate,
        input.type,
        input.status,
        input.note ?? null,
      );
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setLeaveStatus(id: string, status: string): Promise<ActionResult> {
  try {
    getDb().prepare("UPDATE leaves SET status = ? WHERE id = ?").run(status, id);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteLeave(id: string): Promise<ActionResult> {
  try {
    getDb().prepare("DELETE FROM leaves WHERE id = ?").run(id);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function saveHoliday(input: {
  date: string;
  name: string;
  scope: string;
}): Promise<ActionResult> {
  try {
    if (!input.date || !input.name.trim()) {
      return { ok: false, error: "Holiday name and date are required." };
    }
    getDb()
      .prepare("INSERT INTO holidays (id, date, name, scope) VALUES (?, ?, ?, ?)")
      .run(makeId("HOL"), input.date, input.name.trim(), input.scope || "global");
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteHoliday(id: string): Promise<ActionResult> {
  try {
    getDb().prepare("DELETE FROM holidays WHERE id = ?").run(id);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function saveOverride(input: {
  employeeId: string;
  date: string;
  isAvailable: boolean;
  reason?: string;
}): Promise<ActionResult> {
  try {
    if (!input.employeeId || !input.date) {
      return { ok: false, error: "Employee and date are required." };
    }
    getDb()
      .prepare(
        `INSERT INTO availability_overrides (id, employee_id, date, is_available, reason)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        makeId("AV"),
        input.employeeId,
        input.date,
        input.isAvailable ? 1 : 0,
        input.reason ?? null,
      );
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteOverride(id: string): Promise<ActionResult> {
  try {
    getDb().prepare("DELETE FROM availability_overrides WHERE id = ?").run(id);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function saveSettings(input: {
  maxConsecutiveDays: number;
  minWeeklyOffs: number;
  fairnessThreshold: number;
}): Promise<ActionResult> {
  try {
    getDb()
      .prepare(
        `UPDATE org_settings SET max_consecutive_days = ?, min_weekly_offs = ?, fairness_threshold = ? WHERE id = 1`,
      )
      .run(input.maxConsecutiveDays, input.minWeeklyOffs, input.fairnessThreshold);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/* ------------------------------------------------------------------ */
/* roster                                                              */
/* ------------------------------------------------------------------ */

export async function generateRosterAction(
  month: string,
  seed = 1,
): Promise<ActionResult> {
  try {
    generateAndSave(month, seed);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function regenerateRosterAction(
  month: string,
  seed?: number,
): Promise<ActionResult> {
  try {
    regenerateDraft(month, seed);
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function updateEntryAction(input: {
  rosterId: string;
  employeeId: string;
  date: string;
  status: EntryStatus;
  brandProcessId: string | null;
  note?: string;
}): Promise<ActionResult> {
  try {
    const result = updateEntry(
      input.rosterId,
      input.employeeId,
      input.date,
      input.status,
      input.brandProcessId,
      input.note,
    );
    if (result.ok) revalidateAll();
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  } catch (error) {
    return fail(error);
  }
}

export async function runScenarioAction(
  month: string,
  kind: "sole" | "multi",
): Promise<ActionResult & { message?: string; introduced?: number }> {
  try {
    const { simulateSoleResourceLeave, simulateMultiResourceLeave } = await import(
      "@/lib/demo-scenario"
    );
    const result =
      kind === "sole" ? simulateSoleResourceLeave(month) : simulateMultiResourceLeave(month);
    revalidateAll();
    return result.ok
      ? { ok: true, message: result.message, introduced: result.introduced }
      : { ok: false, error: result.message };
  } catch (error) {
    return fail(error);
  }
}

export async function publishRosterAction(
  rosterId: string,
  acknowledgeBlocking = false,
): Promise<ActionResult> {
  try {
    const result = publishRoster(rosterId, acknowledgeBlocking);
    if (!result.ok) return { ok: false, error: result.error ?? "Could not publish." };
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function amendRosterAction(rosterId: string): Promise<ActionResult> {
  try {
    const result = amendRoster(rosterId);
    if (!result.ok) return { ok: false, error: result.error ?? "Could not amend." };
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
