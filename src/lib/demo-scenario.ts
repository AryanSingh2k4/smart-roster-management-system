import { getDb } from "@/db/client";
import { getRosterView, regenerateDraft } from "@/lib/roster-service";
import { longDate } from "@/lib/dates";

export interface ScenarioResult {
  ok: boolean;
  message: string;
  employeeName?: string;
  brandName?: string;
  processCode?: string;
  date?: string;
  blockingAfter?: number;
  introduced?: number;
}

interface Candidate {
  bpId: string;
  brandName: string;
  processCode: string;
  employeeId: string;
  employeeName: string;
}

/**
 * Demo scenario 1 — the person who covers every process of a brand calls in
 * sick on a day they are scheduled to work.
 */
export function simulateSoleResourceLeave(month: string): ScenarioResult {
  const db = getDb();
  const before = getRosterView(month)?.conflicts.filter((c) => c.severity === "blocking").length ?? 0;

  const candidates = db
    .prepare(
      `SELECT bp.id AS bpId, b.name AS brandName, pr.code AS processCode,
              a.employee_id AS employeeId, e.name AS employeeName
       FROM brand_processes bp
       JOIN brands b ON b.id = bp.brand_id
       JOIN processes pr ON pr.id = bp.process_id
       JOIN assignments a ON a.brand_process_id = bp.id
       JOIN employees e ON e.id = a.employee_id AND e.active = 1
       WHERE bp.id IN (
         SELECT brand_process_id FROM assignments
         WHERE employee_id IN (SELECT id FROM employees WHERE active = 1)
         GROUP BY brand_process_id HAVING COUNT(*) = 1
       )
       ORDER BY bp.id`,
    )
    .all() as Candidate[];

  for (const candidate of candidates) {
    // Find a working day for this person that we haven't already turned into leave.
    const entry = db
      .prepare(
        `SELECT re.date AS date
         FROM roster_entries re
         JOIN rosters r ON r.id = re.roster_id
         WHERE r.month = ? AND re.employee_id = ? AND re.status = 'working'
           AND NOT EXISTS (
             SELECT 1 FROM leaves l
             WHERE l.employee_id = re.employee_id AND l.from_date <= re.date AND l.to_date >= re.date
           )
         ORDER BY re.date
         LIMIT 1`,
      )
      .get(month, candidate.employeeId) as { date: string } | undefined;

    if (!entry) continue;

    db.prepare(
      `INSERT INTO leaves (id, employee_id, from_date, to_date, type, status, note)
       VALUES (?, ?, ?, ?, 'sick', 'approved', ?)`,
    ).run(
      `SIM-${crypto.randomUUID().slice(0, 8)}`,
      candidate.employeeId,
      entry.date,
      entry.date,
      "Demo scenario: sole resource unavailable",
    );

    const result = regenerateDraft(month);
    const blocking = result.conflicts.filter((c) => c.severity === "blocking").length;
    const introduced = Math.max(0, blocking - before);

    return {
      ok: true,
      employeeName: candidate.employeeName,
      brandName: candidate.brandName,
      processCode: candidate.processCode,
      date: entry.date,
      blockingAfter: blocking,
      introduced,
      message: `${candidate.employeeName} is the only person on ${candidate.brandName} · ${candidate.processCode}. Marked unavailable on ${longDate(entry.date)} — ${introduced} new blocking conflict${introduced === 1 ? "" : "s"} introduced.`,
    };
  }

  return {
    ok: false,
    message:
      "No single-resource working day was available to simulate. Generate a roster first.",
  };
}

/**
 * Demo scenario 2 — one of several people on a shared process is on leave.
 * The remaining assignees should absorb coverage without a blocking conflict.
 *
 * Only brand-processes with more than one assignee are candidates, and a
 * candidate is kept only if the engine actually rebalances: otherwise the leave
 * is rolled back and the next process is tried.
 */
export function simulateMultiResourceLeave(month: string): ScenarioResult {
  const db = getDb();
  const before = getRosterView(month)?.conflicts.filter((c) => c.severity === "blocking").length ?? 0;

  const processes = db
    .prepare(
      `SELECT bp.id AS bpId, b.name AS brandName, pr.code AS processCode,
              COUNT(DISTINCT a.employee_id) AS people
       FROM brand_processes bp
       JOIN brands b ON b.id = bp.brand_id
       JOIN processes pr ON pr.id = bp.process_id
       JOIN assignments a ON a.brand_process_id = bp.id
       JOIN employees e ON e.id = a.employee_id AND e.active = 1
       GROUP BY bp.id
       HAVING people >= 2
       ORDER BY people DESC, b.name
       LIMIT 12`,
    )
    .all() as { bpId: string; brandName: string; processCode: string; people: number }[];

  const fallback: ScenarioResult = {
    ok: false,
    message:
      "No multi-resource brand with a scheduled working day was found. Generate a roster first.",
  };

  for (const process of processes) {
    const workingDays = db
      .prepare(
        `SELECT re.employee_id AS employeeId, e.name AS employeeName, re.date AS date
         FROM roster_entries re
         JOIN rosters r ON r.id = re.roster_id
         JOIN employees e ON e.id = re.employee_id
         WHERE r.month = ? AND re.status = 'working' AND re.brand_process_id = ?
           AND NOT EXISTS (
             SELECT 1 FROM leaves l
             WHERE l.employee_id = re.employee_id AND l.from_date <= re.date AND l.to_date >= re.date
           )
         ORDER BY re.date`,
      )
      .all(month, process.bpId) as { employeeId: string; employeeName: string; date: string }[];

    for (const day of workingDays) {
      // A teammate must actually be free on that date, otherwise the absence is
      // not a "one of several" case at all.
      const backup = db
        .prepare(
          `SELECT COUNT(*) AS n
           FROM assignments a
           JOIN employees e ON e.id = a.employee_id AND e.active = 1
           WHERE a.brand_process_id = ? AND a.employee_id <> ?
             AND NOT EXISTS (
               SELECT 1 FROM leaves l
               WHERE l.employee_id = a.employee_id AND l.from_date <= ? AND l.to_date >= ?
             )
             AND NOT EXISTS (
               SELECT 1 FROM availability_overrides o
               WHERE o.employee_id = a.employee_id AND o.date = ? AND o.is_available = 0
             )`,
        )
        .get(process.bpId, day.employeeId, day.date, day.date, day.date) as { n: number };

      if (backup.n === 0) continue;

      const leaveId = `SIM-${crypto.randomUUID().slice(0, 8)}`;
      db.prepare(
        `INSERT INTO leaves (id, employee_id, from_date, to_date, type, status, note)
         VALUES (?, ?, ?, ?, 'planned', 'approved', ?)`,
      ).run(
        leaveId,
        day.employeeId,
        day.date,
        day.date,
        "Demo scenario: multi-resource leave",
      );

      const result = regenerateDraft(month);
      const blocking = result.conflicts.filter((c) => c.severity === "blocking").length;
      const introduced = Math.max(0, blocking - before);

      if (introduced === 0) {
        return {
          ok: true,
          employeeName: day.employeeName,
          brandName: process.brandName,
          processCode: process.processCode,
          date: day.date,
          blockingAfter: blocking,
          introduced,
          message: `${day.employeeName} took leave on ${longDate(day.date)} at ${process.brandName} · ${process.processCode}. The remaining assignees absorbed coverage - no new blocking conflict.`,
        };
      }

      // Not absorbable (the teammate is already committed elsewhere). Roll the
      // simulation back and try the next process rather than show a misleading
      // result.
      db.prepare("DELETE FROM leaves WHERE id = ?").run(leaveId);
      regenerateDraft(month);
    }
  }

  return fallback;
}
