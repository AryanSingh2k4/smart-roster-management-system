import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";

/** The database shipped with the build (seeded by `npm run prebuild`). */
const BUNDLED_DB_PATH = path.join(process.cwd(), "data", "roster.db");

/**
 * Serverless platforms mount a read-only filesystem except for /tmp, so the
 * bundled database is copied there on first use. The copy is deterministic
 * because the build seeds and generates it once.
 */
const IS_SERVERLESS = Boolean(process.env.VERCEL);

const DB_PATH =
  process.env.DATABASE_PATH ??
  (IS_SERVERLESS ? path.join("/tmp", "roster.db") : BUNDLED_DB_PATH);

declare global {
  // eslint-disable-next-line no-var
  var __rosterDb: Database.Database | undefined;
}

function stageBundledDatabase(): void {
  if (!IS_SERVERLESS) return;
  try {
    if (!fs.existsSync(DB_PATH) && fs.existsSync(BUNDLED_DB_PATH)) {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
      fs.copyFileSync(BUNDLED_DB_PATH, DB_PATH);
    }
  } catch (error) {
    console.error("Could not stage the bundled roster database:", error);
  }
}

export function getDb(): Database.Database {
  if (globalThis.__rosterDb) return globalThis.__rosterDb;

  stageBundledDatabase();
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA_SQL);

  globalThis.__rosterDb = db;
  return db;
}

/** True once the seed script has populated the core tables. */
export function isSeeded(): boolean {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) AS n FROM employees").get() as { n: number };
  return row.n > 0;
}

export function dbPath(): string {
  return DB_PATH;
}
