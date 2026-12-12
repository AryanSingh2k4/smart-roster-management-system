import { getDb } from "@/db/client";
import {
  buildSchedulingInput,
  buildSchedulingInputWithLocks,
  getEntries,
  getRosterForMonth,
  getSettings,
  type RosterEntryRow,
  type RosterRow,
} from "@/lib/data";
import { generateRoster, computeStats, validateRoster } from "@/lib/scheduler";
import type {
  Conflict,
  EntryStatus,
  GenerateResult,
  PlanStats,
  RosterEntry,
} from "@/lib/scheduler/types";

function toEngineEntries(rows: RosterEntryRow[]): RosterEntry[] {
  return rows.map((r) => ({
    employeeId: r.employeeId,
    date: r.date,
    status: r.status,
    brandProcessId: r.brandProcessId,
    locked: r.locked,
    note: r.note ?? undefined,
  }));
}

export interface RosterView {
  roster: RosterRow;
  entries: RosterEntryRow[];
  conflicts: Conflict[];
  stats: PlanStats;
}

export function generateAndSave(month: string, seed = 1): GenerateResult {
  const input = buildSchedulingInput(month, seed);
  const result = generateRoster(input);

  const db = getDb();
  const now = new Date().toISOString();
  const previous = getRosterForMonth(month);
  const version = (previous?.version ?? 0) + 1;
  const id = `R-${month}-${version}`;

  const insertEntries = db.prepare(
    `INSERT INTO roster_entries (id, roster_id, employee_id, date, status, brand_process_id, locked, note)
     VALUES (@id, @rosterId, @employeeId, @date, @status, @brandProcessId, @locked, @note)`,
  );

  db.transaction(() => {
    if (previous) {
      db.prepare("DELETE FROM roster_entries WHERE roster_id = ?").run(previous.id);
      db.prepare("DELETE FROM rosters WHERE id = ?").run(previous.id);
    }
    db.prepare(
      `INSERT INTO rosters (id, month, status, version, seed, generated_at, published_at)
       VALUES (?, ?, 'draft', ?, ?, ?, NULL)`,
    ).run(id, month, version, seed, now);

    result.entries.forEach((entry, index) => {
      insertEntries.run({
        id: `${id}-${index + 1}`,
        rosterId: id,
        employeeId: entry.employeeId,
        date: entry.date,
        status: entry.status,
        brandProcessId: entry.brandProcessId,
        locked: entry.locked ? 1 : 0,
        note: entry.note ?? null,
      });
    });
  })();

  return result;
}

/** Re-run scheduling on an existing draft, preserving manually locked cells. */
export function regenerateDraft(month: string, seed?: number): GenerateResult {
  const previous = getRosterForMonth(month);
  if (!previous) return generateAndSave(month, seed ?? 1);

  const input = buildSchedulingInputWithLocks(month, previous.id, seed ?? previous.seed);
  const result = generateRoster(input);

  const db = getDb();
  const version = previous.version + 1;
  const id = `R-${month}-${version}`;
  const now = new Date().toISOString();

  const insertEntries = db.prepare(
    `INSERT INTO roster_entries (id, roster_id, employee_id, date, status, brand_process_id, locked, note)
     VALUES (@id, @rosterId, @employeeId, @date, @status, @brandProcessId, @locked, @note)`,
  );

  db.transaction(() => {
    db.prepare("DELETE FROM roster_entries WHERE roster_id = ?").run(previous.id);
    db.prepare("DELETE FROM rosters WHERE id = ?").run(previous.id);
    db.prepare(
      `INSERT INTO rosters (id, month, status, version, seed, generated_at, published_at)
       VALUES (?, ?, 'draft', ?, ?, ?, NULL)`,
    ).run(id, month, version, seed ?? previous.seed, now);
    result.entries.forEach((entry, index) => {
      insertEntries.run({
        id: `${id}-${index + 1}`,
        rosterId: id,
        employeeId: entry.employeeId,
        date: entry.date,
        status: entry.status,
        brandProcessId: entry.brandProcessId,
        locked: entry.locked ? 1 : 0,
        note: entry.note ?? null,
      });
    });
  })();

  return result;
}

export function getRosterView(month: string): RosterView | null {
  const roster = getRosterForMonth(month);
  if (!roster) return null;

  const entries = getEntries(roster.id);
  const input = buildSchedulingInput(month, roster.seed);
  const engineEntries = toEngineEntries(entries);
  const conflicts = validateRoster(input, engineEntries);
  const stats = computeStats(input, engineEntries);

  return { roster, entries, conflicts, stats };
}

export function updateEntry(
  rosterId: string,
  employeeId: string,
  date: string,
  status: EntryStatus,
  brandProcessId: string | null,
  note?: string,
): { ok: true } | { ok: false; error: string } {
  const db = getDb();
  const roster = db
    .prepare("SELECT id, status FROM rosters WHERE id = ?")
    .get(rosterId) as { id: string; status: string } | undefined;
  if (!roster) return { ok: false, error: "Roster not found" };
  if (roster.status === "published") {
    return { ok: false, error: "This roster is published. Amend it to make changes." };
  }
  if (status === "working" && !brandProcessId) {
    return { ok: false, error: "Pick a brand and process for a working day." };
  }

  const id = `${rosterId}-${employeeId}-${date}`;
  db.prepare(
    `INSERT INTO roster_entries (id, roster_id, employee_id, date, status, brand_process_id, locked, note)
     VALUES (@id, @rosterId, @employeeId, @date, @status, @brandProcessId, 1, @note)
     ON CONFLICT(roster_id, employee_id, date) DO UPDATE SET
       status = excluded.status,
       brand_process_id = excluded.brand_process_id,
       locked = 1,
       note = excluded.note`,
  ).run({
    id,
    rosterId,
    employeeId,
    date,
    status,
    brandProcessId: status === "working" ? brandProcessId : null,
    note: note ?? null,
  });

  return { ok: true };
}

export function publishRoster(
  rosterId: string,
  acknowledgeBlocking = false,
): { ok: boolean; error?: string } {
  const db = getDb();
  const row = db
    .prepare("SELECT month FROM rosters WHERE id = ?")
    .get(rosterId) as { month: string } | undefined;
  if (!row) return { ok: false, error: "Roster not found" };

  const view = getRosterView(row.month);
  const blocking = view?.conflicts.filter((c) => c.severity === "blocking") ?? [];
  // Publishing an invalid roster requires an explicit, deliberate override;
  // the system never does it silently.
  if (blocking.length > 0 && !acknowledgeBlocking) {
    return {
      ok: false,
      error: `Resolve ${blocking.length} blocking conflict${blocking.length === 1 ? "" : "s"} before publishing, or publish with an explicit override.`,
    };
  }

  db.prepare(
    "UPDATE rosters SET status = 'published', published_at = ? WHERE id = ?",
  ).run(new Date().toISOString(), rosterId);
  return { ok: true };
}

export function amendRoster(rosterId: string): { ok: boolean; error?: string } {
  const db = getDb();
  const row = db
    .prepare("SELECT month FROM rosters WHERE id = ?")
    .get(rosterId) as { month: string } | undefined;
  if (!row) return { ok: false, error: "Roster not found" };
  db.prepare("UPDATE rosters SET status = 'draft' WHERE id = ?").run(rosterId);
  return { ok: true };
}

export function getMonthRules() {
  return getSettings();
}
