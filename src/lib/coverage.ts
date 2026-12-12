import type { CalendarType } from "@/lib/scheduler/types";
import { weekdayOf } from "@/lib/dates";

export interface OperatingRule {
  id: string;
  brandId: string;
  calendarType: CalendarType;
  customWeekdays: number[];
  minStaff: number;
}

export interface ExceptionRule {
  brandProcessId: string;
  date: string;
  isOperating: boolean;
  minStaffOverride?: number | null;
}

export interface HolidayRule {
  date: string;
  scope: string;
}

/**
 * Mirrors the engine's calendar logic so the UI can render demand without
 * running the scheduler. Kept intentionally small and pure.
 */
export function demandFor(
  bp: OperatingRule,
  date: string,
  holidays: HolidayRule[],
  exceptions: ExceptionRule[],
): { operating: boolean; required: number } {
  const exception = exceptions.find((e) => e.brandProcessId === bp.id && e.date === date);
  const holiday = holidays.some(
    (h) => h.date === date && (h.scope === "global" || h.scope === bp.brandId),
  );

  let operating: boolean;
  if (exception) {
    operating = exception.isOperating;
  } else {
    const wd = weekdayOf(date);
    switch (bp.calendarType) {
      case "365":
        operating = true;
        break;
      case "HOLIDAY_OFF":
        operating = !holiday;
        break;
      case "SUN_HOLIDAY_OFF":
        operating = wd !== 0 && !holiday;
        break;
      case "CUSTOM":
        operating = bp.customWeekdays.includes(wd) && !holiday;
        break;
      default:
        operating = true;
    }
  }

  const required = exception?.minStaffOverride ?? bp.minStaff;
  return { operating, required: operating ? required : 0 };
}
