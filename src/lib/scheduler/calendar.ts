/**
 * Demand calendars.
 *
 * The first of the three calendars described in the build plan: does a
 * brand-process *need* cover on a given date? This deliberately knows nothing
 * about employees — supply comes later.
 */

import { weekdayOf } from "@/lib/dates";
import type { SchedBrandProcess, SchedException, SchedHoliday } from "./types";

export interface CalendarIndex {
  /** date -> holiday scopes ("global" or a brand id) */
  holidaysByDate: Map<string, Set<string>>;
  /** `${brandProcessId}|${date}` -> exception */
  exceptionsByKey: Map<string, SchedException>;
  isOperating(bp: SchedBrandProcess, date: string): boolean;
  requiredHeadcount(bp: SchedBrandProcess, date: string): number;
  /** True when the date has a global holiday or a holiday scoped to brandId. */
  hasHoliday(date: string, brandId: string): boolean;
  holidayScopes(date: string): ReadonlySet<string> | undefined;
}

export function exceptionKey(brandProcessId: string, date: string): string {
  return `${brandProcessId}|${date}`;
}

export function buildCalendarIndex(
  holidays: SchedHoliday[],
  exceptions: SchedException[],
): CalendarIndex {
  const holidaysByDate = new Map<string, Set<string>>();
  for (const holiday of holidays) {
    let scopes = holidaysByDate.get(holiday.date);
    if (!scopes) {
      scopes = new Set<string>();
      holidaysByDate.set(holiday.date, scopes);
    }
    scopes.add(holiday.scope);
  }

  const exceptionsByKey = new Map<string, SchedException>();
  for (const exception of exceptions) {
    exceptionsByKey.set(exceptionKey(exception.brandProcessId, exception.date), exception);
  }

  function holidayScopes(date: string): ReadonlySet<string> | undefined {
    return holidaysByDate.get(date);
  }

  function hasHoliday(date: string, brandId: string): boolean {
    const scopes = holidaysByDate.get(date);
    if (!scopes) return false;
    return scopes.has("global") || scopes.has(brandId);
  }

  function isOperating(bp: SchedBrandProcess, date: string): boolean {
    // A calendar exception is the strongest signal: it can open a normally
    // closed day or close a normally open one.
    const exception = exceptionsByKey.get(exceptionKey(bp.id, date));
    if (exception) return exception.isOperating;

    const holiday = hasHoliday(date, bp.brandId);

    switch (bp.calendarType) {
      case "365":
        // A truly always-on process. Public holidays do not close it.
        return true;
      case "HOLIDAY_OFF":
        return !holiday;
      case "SUN_HOLIDAY_OFF":
        return weekdayOf(date) !== 0 && !holiday;
      case "CUSTOM":
        return bp.customWeekdays.includes(weekdayOf(date)) && !holiday;
    }
  }

  function requiredHeadcount(bp: SchedBrandProcess, date: string): number {
    if (!isOperating(bp, date)) return 0;
    const exception = exceptionsByKey.get(exceptionKey(bp.id, date));
    if (exception && exception.minStaffOverride != null) {
      return Math.max(0, exception.minStaffOverride);
    }
    return Math.max(0, bp.minStaff ?? 0);
  }

  return {
    holidaysByDate,
    exceptionsByKey,
    isOperating,
    requiredHeadcount,
    hasHoliday,
    holidayScopes,
  };
}

/**
 * Contract-shaped helper. The scheduler internally reuses a `CalendarIndex`
 * so it does not rebuild these maps for every employee/date pair.
 */
export function isOperating(
  bp: SchedBrandProcess,
  date: string,
  holidays: SchedHoliday[],
  exceptions: SchedException[],
): boolean {
  return buildCalendarIndex(holidays, exceptions).isOperating(bp, date);
}

export function requiredHeadcount(
  bp: SchedBrandProcess,
  date: string,
  holidays: SchedHoliday[],
  exceptions: SchedException[],
): number {
  return buildCalendarIndex(holidays, exceptions).requiredHeadcount(bp, date);
}
