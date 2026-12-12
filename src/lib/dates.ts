/** Small, dependency-free date helpers. All dates are ISO `YYYY-MM-DD` strings. */

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const WEEKDAYS_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(iso: string): number {
  return fromISO(iso).getDay();
}

export function monthOfToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function parseMonth(month: string): { year: number; monthIndex: number } {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) {
    throw new Error(`Invalid month "${month}", expected YYYY-MM`);
  }
  return { year: y, monthIndex: m - 1 };
}

export function daysInMonth(month: string): number {
  const { year, monthIndex } = parseMonth(month);
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function eachDayOfMonth(month: string): string[] {
  const { year, monthIndex } = parseMonth(month);
  const total = daysInMonth(month);
  return Array.from({ length: total }, (_, i) => `${year}-${pad(monthIndex + 1)}-${pad(i + 1)}`);
}

export function monthLabel(month: string): string {
  const { year, monthIndex } = parseMonth(month);
  return `${MONTHS[monthIndex]} ${year}`;
}

export function shortMonthLabel(month: string): string {
  const { year, monthIndex } = parseMonth(month);
  return `${MONTHS[monthIndex].slice(0, 3)} ${year}`;
}

export function dayLabel(iso: string): string {
  const d = fromISO(iso);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()}`;
}

export function longDate(iso: string): string {
  const d = fromISO(iso);
  return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function addMonths(month: string, n: number): string {
  const { year, monthIndex } = parseMonth(month);
  const d = new Date(year, monthIndex + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function inRange(iso: string, from: string, to: string): boolean {
  return iso >= from && iso <= to;
}

export function weekdayMaskLabel(weekdays: number[]): string {
  if (weekdays.length === 7) return "Every day";
  if (weekdays.length === 0) return "No days";
  return weekdays
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAYS[d])
    .join(", ");
}

/** ISO week number, used for "weekly offs per week" checks. */
export function isoWeekKey(iso: string): string {
  const d = fromISO(iso);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayNr = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const diff = target.getTime() - firstThursday.getTime();
  const week = 1 + Math.round(diff / (7 * 24 * 3600 * 1000));
  return `${target.getFullYear()}-W${pad(week)}`;
}
