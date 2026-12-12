import { getDb } from "@/db/client";
import { monthOfToday } from "@/lib/dates";

declare global {
  // eslint-disable-next-line no-var
  var __rosterBootstrap: Promise<void> | undefined;
}

const DEMO_SEED = 1;

function employeeCount(): number {
  try {
    const row = getDb()
      .prepare("SELECT COUNT(*) AS n FROM employees")
      .get() as { n: number };
    return row.n;
  } catch {
    return 0;
  }
}

/**
 * Some hosts run `next build` directly and never execute the `prebuild`
 * lifecycle script, so the seeded database never reaches the deployment and
 * the app opens on an empty workspace. Rather than depend on build ordering,
 * seed the deterministic demo dataset on first use and generate the same
 * roster the build would have produced.
 *
 * This is a no-op once the database has data, and it is idempotent per
 * process (the promise is cached globally).
 */
export function ensureDemoData(): Promise<void> {
  if (globalThis.__rosterBootstrap) return globalThis.__rosterBootstrap;

  globalThis.__rosterBootstrap = (async () => {
    if (employeeCount() > 0) return;

    // The seed module is self-contained: it clears and re-inserts the demo data.
    await import("@/db/seed");
    if (employeeCount() === 0) return;

    const { generateAndSave } = await import("@/lib/roster-service");
    try {
      generateAndSave(monthOfToday(), DEMO_SEED);
    } catch (error) {
      console.error("Could not pre-generate the demo roster:", error);
    }
  })().catch((error) => {
    console.error("Could not bootstrap the demo dataset:", error);
  });

  return globalThis.__rosterBootstrap;
}
