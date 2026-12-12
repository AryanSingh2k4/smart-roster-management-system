/**
 * Build-time helper: seeds the demo dataset and pre-generates a roster so the
 * deployed app opens on a populated, deterministic state instead of an empty
 * workspace.
 *
 * Runs automatically via the `prebuild` script.
 */
import { getDb } from "../src/db/client";
import { generateAndSave } from "../src/lib/roster-service";
import { monthOfToday } from "../src/lib/dates";

const month = process.env.DEMO_MONTH ?? monthOfToday();
const result = generateAndSave(month, 1);

const db = getDb();
// Fold the WAL back into the main database file so it can be copied / traced
// as a single self-contained artifact.
db.pragma("wal_checkpoint(TRUNCATE)");

console.log(
  `Demo roster generated for ${month}: ${result.entries.length} entries, ` +
    `${result.conflicts.filter((c) => c.severity === "blocking").length} blocking conflicts.`,
);
