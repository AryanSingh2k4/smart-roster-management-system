/**
 * Canonical schema. Kept as a template string (not a .sql file) so it can be
 * bundled into the Next.js server runtime without filesystem reads.
 */
export const SCHEMA_SQL = /* sql */ `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS pods (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  pod_lead_id TEXT
);

CREATE TABLE IF NOT EXISTS employees (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL,
  email                  TEXT NOT NULL,
  pod_id                 TEXT NOT NULL REFERENCES pods(id),
  role                   TEXT NOT NULL DEFAULT 'Associate',
  active                 INTEGER NOT NULL DEFAULT 1,
  off_pattern            TEXT NOT NULL DEFAULT 'fixed',
  preferred_off_weekdays TEXT NOT NULL DEFAULT '0',
  max_days_per_week      INTEGER NOT NULL DEFAULT 6,
  joined_on              TEXT
);

CREATE TABLE IF NOT EXISTS brands (
  id     TEXT PRIMARY KEY,
  name   TEXT NOT NULL,
  slug   TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS processes (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  code  TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'slate'
);

CREATE TABLE IF NOT EXISTS brand_processes (
  id              TEXT PRIMARY KEY,
  brand_id        TEXT NOT NULL REFERENCES brands(id),
  process_id      TEXT NOT NULL REFERENCES processes(id),
  calendar_type   TEXT NOT NULL DEFAULT '365',
  custom_weekdays TEXT NOT NULL DEFAULT '',
  min_staff       INTEGER NOT NULL DEFAULT 1,
  shift_start     TEXT,
  shift_end       TEXT
);

CREATE TABLE IF NOT EXISTS calendar_exceptions (
  id                 TEXT PRIMARY KEY,
  brand_process_id   TEXT NOT NULL REFERENCES brand_processes(id),
  date               TEXT NOT NULL,
  is_operating       INTEGER NOT NULL DEFAULT 1,
  min_staff_override INTEGER,
  reason             TEXT
);

CREATE TABLE IF NOT EXISTS assignments (
  id               TEXT PRIMARY KEY,
  employee_id      TEXT NOT NULL REFERENCES employees(id),
  brand_process_id TEXT NOT NULL REFERENCES brand_processes(id),
  is_primary       INTEGER NOT NULL DEFAULT 1,
  weight           INTEGER NOT NULL DEFAULT 1,
  effective_from   TEXT,
  effective_to     TEXT
);

CREATE TABLE IF NOT EXISTS holidays (
  id    TEXT PRIMARY KEY,
  date  TEXT NOT NULL,
  name  TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'global'
);

CREATE TABLE IF NOT EXISTS leaves (
  id          TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id),
  from_date   TEXT NOT NULL,
  to_date     TEXT NOT NULL,
  type        TEXT NOT NULL DEFAULT 'planned',
  status      TEXT NOT NULL DEFAULT 'approved',
  note        TEXT
);

CREATE TABLE IF NOT EXISTS availability_overrides (
  id           TEXT PRIMARY KEY,
  employee_id  TEXT NOT NULL REFERENCES employees(id),
  date         TEXT NOT NULL,
  is_available INTEGER NOT NULL DEFAULT 0,
  reason       TEXT
);

CREATE TABLE IF NOT EXISTS rosters (
  id           TEXT PRIMARY KEY,
  month        TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'draft',
  version      INTEGER NOT NULL DEFAULT 1,
  seed         INTEGER NOT NULL DEFAULT 1,
  generated_at TEXT NOT NULL,
  published_at TEXT
);

CREATE TABLE IF NOT EXISTS roster_entries (
  id               TEXT PRIMARY KEY,
  roster_id        TEXT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  employee_id      TEXT NOT NULL REFERENCES employees(id),
  date             TEXT NOT NULL,
  status           TEXT NOT NULL,
  brand_process_id TEXT REFERENCES brand_processes(id),
  locked           INTEGER NOT NULL DEFAULT 0,
  note             TEXT,
  UNIQUE (roster_id, employee_id, date)
);

CREATE TABLE IF NOT EXISTS org_settings (
  id                   INTEGER PRIMARY KEY CHECK (id = 1),
  max_consecutive_days INTEGER NOT NULL DEFAULT 6,
  min_weekly_offs      INTEGER NOT NULL DEFAULT 1,
  fairness_threshold   INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_assignments_bp ON assignments(brand_process_id);
CREATE INDEX IF NOT EXISTS idx_assignments_emp ON assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_bp_brand ON brand_processes(brand_id);
CREATE INDEX IF NOT EXISTS idx_entries_roster ON roster_entries(roster_id);
CREATE INDEX IF NOT EXISTS idx_entries_date ON roster_entries(roster_id, date);
CREATE INDEX IF NOT EXISTS idx_leaves_emp ON leaves(employee_id, from_date);
CREATE INDEX IF NOT EXISTS idx_holidays_date ON holidays(date);

INSERT OR IGNORE INTO org_settings (id) VALUES (1);
`;
