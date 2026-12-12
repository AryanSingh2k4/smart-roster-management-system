# Rosterly - Smart Roster Management System

A browser-based rostering console for an operations company that runs customer support, abandoned-cart conversion, retention and NDR processes for multiple D2C brands.

The product is built around one idea: **coverage is a computational problem, not a calendar**. Demand (when a brand-process must be staffed) and supply (who can actually work) are modelled separately, and an explainable scheduling engine reconciles them before a human publishes anything.

![Overview dashboard](assets/screenshots/overview.jpg)

| Monthly roster | Conflict centre |
|---|---|
| ![Roster](assets/screenshots/roster.jpg) | ![Conflicts](assets/screenshots/conflicts.jpg) |

| Brands & processes | Operating calendar |
|---|---|
| ![Brands](assets/screenshots/brands.jpg) | ![Calendar](assets/screenshots/calendar.jpg) |

---

## Table of contents

1. [What it does](#1-what-it-does)
2. [Quick start](#2-quick-start)
3. [Architecture](#3-architecture)
4. [Data model](#4-data-model)
5. [Scheduling engine](#5-scheduling-engine)
6. [Conflict taxonomy](#6-conflict-taxonomy)
7. [Handling change after generation](#7-handling-change-after-generation)
8. [Assumptions](#8-assumptions)
9. [Limitations & next steps](#9-limitations--next-steps)
10. [How I think about this problem](#10-how-i-think-about-this-problem)

---

## 1. What it does

| Area | Capability |
|---|---|
| **Team** | 38 employees across 5 pods, each with a pod lead; per-employee weekly-off pattern, preferred off days and max working days |
| **Brands & processes** | 28 brands, 4 processes, 51 brand-process combinations; ~82% of brands are single-resource |
| **Client rules** | Per brand-process operating calendar: 365 days, holidays off, Sundays + holidays off, or a custom weekday mask; minimum headcount per process per day |
| **Supply** | Approved leave, comp-offs, public holidays (global or brand-scoped), availability overrides, weekly offs |
| **Generation** | One-click monthly roster for the whole company, deterministic and reproducible by seed |
| **Views** | Company, pod, brand, process and individual employee |
| **Validation** | 12 conflict types split into blocking / warning / info, with a concrete suggested resolution |
| **Editing** | Click any cell to change status or reassign coverage; every manual edit is locked and revalidated |
| **Change handling** | Leave added after generation is re-scheduled around, and any resulting gap is surfaced with ranked fixes |
| **Publishing** | Blocking conflicts must be resolved or explicitly overridden; published rosters are locked and must be amended |
| **Export** | CSV export of the full month |

---

## 2. Quick start

```bash
npm install
npm run db:seed      # creates data/roster.db and loads the demo dataset
npm run dev          # http://localhost:3000
```

Useful scripts:

```bash
npm test             # scheduler unit tests (Vitest)
npm run db:reset     # wipe and reseed
npm run build        # production build
```

Requirements: Node 20+ (tested on Node 24). No external services are required — the demo uses an embedded SQLite database.

Environment variables: see `.env.example`. The only optional one is `DATABASE_PATH` (defaults to `data/roster.db`).

There is also a `/design-system` route that renders every UI primitive for visual QA.

### Deployment

`npm run build` runs a `prebuild` step that seeds the demo dataset and generates the demo roster, so any deployment starts populated. If a host runs `next build` directly and skips that step, the app seeds itself on the first request instead — an empty deployment is never possible. Two supported paths:

**Vercel** (fastest)

```bash
npx vercel deploy --prod
```

The app detects `VERCEL=1`, copies the bundled database to `/tmp` on cold start, and runs from there. `vercel.json` also pins the build command to `npm run build` so the seed step always runs. Caveat: `/tmp` is per-instance, so edits can disappear when a new function instance starts - fine for a demo, not for production. Use the Docker path below if you need durable state.

**Docker / Render** (durable for the life of the container)

```bash
docker build -t rosterly .
docker run -p 3000:3000 rosterly
```

Or push the repo to GitHub and create a Render Blueprint; `render.yaml` is already configured (health check on `/api/health`).

---

## 3. Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Next.js App Router                                         │
│                                                              │
│  Server Components            Client Components              │
│  ─────────────────            ─────────────────              │
│  read via lib/data.ts         roster grid, drawers, forms    │
│  call server actions          call server actions            │
│         │                            │                       │
│         └────────────┬───────────────┘                       │
│                      ▼                                       │
│            lib/roster-service.ts                             │
│         (load snapshot → run engine → persist)               │
│                      │                                       │
│         ┌────────────┴────────────┐                          │
│         ▼                         ▼                          │
│  lib/scheduler/*            lib/data.ts                      │
│  pure TS, no I/O            SQLite queries                   │
│  fully unit-tested                │                          │
│         └────────────┬────────────┘                          │
│                      ▼                                       │
│               better-sqlite3                                 │
└──────────────────────────────────────────────────────────────┘
```

**Why this split?** The scheduler is deliberately pure and has no knowledge of the database or React. It takes a plain `SchedulingInput` snapshot and returns `{ entries, conflicts, stats }`. This makes it deterministic, unit-testable and easy to reason about — and it means the same code validates a freshly generated roster and a manually edited one.

**Why SQLite?** The dataset is small (≈1,200 roster entries/month), the app is read-heavy, and an embedded database makes the demo zero-setup and deployable as a single container. The schema is plain SQL and ports to Postgres by swapping the driver.

---

## 4. Data model

Three calendars are kept strictly separate — this is the core modelling decision:

| Calendar | Question it answers | Stored on |
|---|---|---|
| **Demand** | Does this client need coverage on this date? | `brand_processes.calendar_type` + `calendar_exceptions` + `holidays` |
| **Supply** | Can this employee work on this date? | `leaves`, `availability_overrides`, weekly-off pattern, `holidays` |
| **Allocation** | Who is actually covering what? | `roster_entries` |

```
pods 1──* employees
pods 1──1 pod_lead (employee)
brands 1──* brand_processes *──1 processes
employees *──* brand_processes        (assignments: is_primary, effective dates)
rosters 1──* roster_entries *──1 employees
                         └──0..1 brand_processes
```

Other tables: `holidays` (global or brand-scoped), `leaves` (planned / sick / comp-off / unpaid with approval status), `availability_overrides`, `calendar_exceptions`, `org_settings`.

`roster_entries` is day-granular: an employee has at most one working assignment per day. A single working day can satisfy every brand-process of the *same brand* that the employee is assigned to — which is exactly how a single dedicated person "handles all processes" for a brand.

---

## 5. Scheduling engine

`src/lib/scheduler/` — pure TypeScript, no DB, no framework. 19 unit tests cover the tricky cases.

### Phase 0 — Structural feasibility

Before scheduling anything, compare required person-days with available person-days per brand. If a 365-day brand has one employee with one weekly off, that is arithmetically impossible and is reported as `STRUCTURAL_INFEASIBLE` immediately, with the arithmetic in the message. Failing fast here prevents a plausible-looking but impossible roster.

### Phase 1 — Freeze hard constraints

Approved leave, comp-offs and availability overrides become fixed non-working days. Locked manual edits are preserved exactly and never overwritten.

### Phase 2 — Build the demand sheet

For each `(brand_process, date)` that is operating, the required headcount is `min_staff`, unless a calendar exception overrides it.

### Phase 3 — Allocate coverage, scarcity-first

Dates are processed in order. Within a date, requirements are sorted by the **MRV heuristic** — fewest eligible available employees first, single-resource brands before multi-resource ones. For each requirement the engine scores every available employee:

```
+100  only eligible employee
+ 30  primary assignment
+ 10  continuity (covered the same process yesterday)
-  2  × (assigned days this month - team average)
- 20  would create a 7th consecutive working day
- 15  would land on a preferred weekly-off day
-  5  per extra brand already covered that week
tie-break: deterministic hash(seed, employee, date)
```

The highest-scoring employee is committed immediately. Greedy is deliberate: it is fast, explainable, and with scarcity-first ordering it resolves the cases that actually break rosters (sole resources) before the easy ones.

Coverage is counted across the brand, not the process: an employee assigned to CS and ACC of the same brand covers both with one working day. This is what makes the ~80% single-resource brand pattern representable at all.

### Phase 4 — Derive weekly offs

Weekly offs are **outputs, not inputs**. After coverage is allocated, each employee's remaining days are filled to satisfy `minWeeklyOffs` and `maxDaysPerWeek`, preferring their preferred weekday. If the preferred day is a day where they are the sole eligible resource, the off is shifted to the nearest free day and a `PREFERRED_OFF_OVERRIDDEN` info record is written. Rotating patterns use a weekend-off credit counter so Saturdays and Sundays are shared fairly.

This ordering is the concrete answer to "mandatory constraints vs preferences": **coverage is allocated before offs, so a required coverage day always beats a preferred weekly off**, and the trade-off is logged rather than silently hidden.

### Phase 5 — Validate

Independent validators run over the finished entries and produce the conflict list. Validation is also re-run after every manual edit, so the UI never shows a stale picture.

### Phase 6 — Suggest repairs

Every blocking gap gets a ranked, concrete suggestion:

1. move a teammate's weekly off off that day;
2. pull in an under-loaded teammate assigned to the same process;
3. escalate — "requires temporary cover or a new assignment".

Determinism: the same input and seed always produce the same roster, so regeneration is safe, diffable and comparable.

---

## 6. Conflict taxonomy

| Code | Severity | Meaning |
|---|---|---|
| `STRUCTURAL_INFEASIBLE` | blocking | Headcount cannot cover the month arithmetically |
| `COVERAGE_GAP` | blocking | Operating day with fewer people than required |
| `SOLE_RESOURCE_ABSENT` | blocking | The only trained person is unavailable |
| `DOUBLE_BOOKED` | blocking | Two working assignments on one day |
| `LEAVE_CONFLICT` | blocking | Scheduled on approved leave |
| `NON_OPERATING_DAY_STAFFED` | warning | Assigned on a closed day |
| `CONSECUTIVE_DAYS_EXCEEDED` | warning | Run of working days above the limit |
| `WEEKLY_OFF_VIOLATION` | warning | Fewer than the minimum weekly offs |
| `UNASSIGNED_EMPLOYEE` | warning | No working days all month |
| `PREFERRED_OFF_OVERRIDDEN` | info | Preference yielded to coverage |
| `OVERSTAFFED` | info | More people than required |
| `FAIRNESS_SKEW` | info | Weekend offs unevenly distributed |

Publishing requires every `blocking` conflict to be resolved. An operations manager can still publish with an explicit, acknowledged override — the system never publishes an invalid roster silently. Warnings and info are always advisory.

---

## 7. Handling change after generation

Rosters are living documents. The app supports the exact scenario from the brief, and the roster screen ships a **Change simulation** panel that runs it against real data:

1. Generate the month.
2. An employee who is the **sole resource** for a brand goes on approved leave.
3. Regenerate, or edit the day directly.
4. The engine reports `SOLE_RESOURCE_ABSENT` + `COVERAGE_GAP` for that brand-process and date, the roster cell turns red, and the day drawer lists the affected process, the requirement and ranked resolutions.
5. If the absent employee is one of several on a brand, the engine rebalances to the remaining teammates and confirms coverage — no false blocking conflict.

Because weekly offs are derived rather than fixed, one person's change can ripple into a teammate's off day. The engine recalculates the whole month deterministically and reports every consequence, instead of patching one cell.

---

## 8. Assumptions

- Single timezone (IST); shifts are day-level, not hour-level.
- One working assignment per employee per day; no split shifts.
- Coverage is measured in headcount per day, not per hour.
- Public holidays are global unless scoped to a brand.
- Weekly-off preference is a soft constraint; mandatory coverage wins and the override is logged.
- A single working day covers every brand-process of the same brand that the employee is assigned to.
- The demo has no authentication; it is a single-tenant operations tool.
- Seed data is fictional; names and brands are invented.

---

## 9. Limitations & next steps

- **No auth / multi-tenancy** — deliberate scope cut for the demo.
- **Greedy, not optimal** — no ILP/CP-SAT. At 30–60 employees the greedy pass is near-instant and good enough; a solver would be the next step for provably optimal fairness.
- **No shift times** — the schema has optional shift windows, but allocation is per day.
- **No notifications** — publishing doesn't email pod leads yet.

With one more week I would add the approval workflow (pod lead → ops manager) with notifications, then an optimisation pass for fairness, then Postgres + row-level multi-tenancy.

---

## 10. How I think about this problem

**1. How did you model employees, brands, processes, pods and their relationships?**
Employees belong to one pod; a pod has one lead (an employee). Brands and processes are separate entities joined by `brand_processes`, because the operating calendar and minimum headcount belong to the *combination*, not to either side. Employees connect to brand-processes through an `assignments` join table with a primary flag and effective dates, so one person can cover several brands and a brand can have several people. Rosters are a separate layer: `roster_entries` joins a roster, an employee, a date and optionally a brand-process.

**2. How does your system generate a roster and determine whether it satisfies the required constraints?**
It builds a snapshot (`SchedulingInput`) from the database and runs a six-phase pure function: structural feasibility → freeze hard constraints → build demand → allocate coverage scarcity-first → derive weekly offs → validate. Constraints are checked in two places: allocation enforces them while building, and a set of independent validators re-checks the finished result. The same validators run on manually edited rosters, so the UI and the generator agree on what "valid" means.

**3. How did you handle the difference between single-resource brands and brands with multiple employees?**
Demand is per brand-process, but coverage is counted per *eligible employee working any process of that brand*. For a single-resource brand, the one person's working day satisfies all of their processes. Scarcity-first ordering protects them: a sole resource is assigned before anyone else on that date, and their weekly offs are the ones that move. Multi-resource brands are allocated like any constraint problem — the engine can choose among eligible people and balance load.

**4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?**
The day becomes a `SOLE_RESOURCE_ABSENT` / `COVERAGE_GAP` blocking conflict. The UI shows the brand, process, date, the person and the reason, and lists ranked resolutions: move a teammate's weekly off, pull in an under-loaded person assigned to the process, or escalate for temporary cover. The roster cannot be published silently in that state; the manager either resolves it or takes an explicit, recorded override.

**5. How does your system handle conflicting requirements or insufficient staffing?**
By ordering: mandatory coverage is allocated before preferences, so the system never sacrifices a client requirement to a weekly-off preference. When even that is impossible, it does not silently produce an invalid roster — it emits a typed conflict with severity and a suggested fix, and publishing requires resolution or an explicit override. Preferences that were overridden are recorded as info so the manager can see the trade-off.

**6. Which parts did you automate, and which did you leave under human control? Why?**
Automated: demand calculation, coverage allocation, weekly-off derivation, conflict detection, repair suggestions, publishing validation. Human: approving leave, changing assignments, overriding a day, and the publish decision. Scheduling is combinatorial and repetitive — a machine is better at it. But roster changes have employment and client consequences, so the final call stays with the operations manager, and every manual override is locked and labelled.

**7. If the company doubled its team and brand count, what would you change?**
The engine is roughly `days × requirements × employees`; doubling both teams and brands is still trivial compute. The real changes would be: paginate/virtualise the grids, decompose generation by pod or week to keep it interactive, replace the greedy pass with a proper optimiser for fairness at scale, and move to Postgres with row-level tenancy. The data model already separates demand, supply and allocation, so it scales without redesign.

**8. If you had one additional week, what would you improve first?**
The approval workflow and communication layer: pod leads propose, ops managers approve, and affected employees get notified when a published roster changes. After that, an optimisation pass that minimises preference violations while preserving coverage, and a "compare plans" view that scores two generated rosters side by side.
