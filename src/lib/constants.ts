import type { CalendarType, ConflictCode, EntryStatus, LeaveType, Severity } from "@/lib/scheduler/types";

export const CALENDAR_META: Record<
  CalendarType,
  { label: string; short: string; description: string }
> = {
  "365": {
    label: "365 days",
    short: "365",
    description: "Operates every day, including Sundays and public holidays.",
  },
  HOLIDAY_OFF: {
    label: "Closed on holidays",
    short: "Holiday off",
    description: "Operates daily but closes on public holidays.",
  },
  SUN_HOLIDAY_OFF: {
    label: "Sundays & holidays off",
    short: "Sun + hol off",
    description: "Operates Monday to Saturday, closed Sundays and public holidays.",
  },
  CUSTOM: {
    label: "Custom weekdays",
    short: "Custom",
    description: "Operates only on the selected weekdays.",
  },
};

export const ENTRY_STATUS_META: Record<
  EntryStatus,
  { label: string; short: string; className: string; dot: string }
> = {
  working: {
    label: "Working",
    short: "W",
    className: "bg-success-soft text-success border-success/20",
    dot: "bg-success",
  },
  weekly_off: {
    label: "Weekly off",
    short: "WO",
    className: "bg-canvas text-muted border-line",
    dot: "bg-line-strong",
  },
  leave: {
    label: "Planned leave",
    short: "L",
    className: "bg-warning-soft text-warning border-warning/20",
    dot: "bg-warning",
  },
  comp_off: {
    label: "Comp off",
    short: "CO",
    className: "bg-accent-soft text-accent border-accent/20",
    dot: "bg-accent",
  },
  holiday: {
    label: "Public holiday",
    short: "H",
    className: "bg-info-soft text-info border-info/20",
    dot: "bg-info",
  },
  unavailable: {
    label: "Unavailable",
    short: "UA",
    className: "bg-danger-soft text-danger border-danger/20",
    dot: "bg-danger",
  },
};

export const LEAVE_META: Record<LeaveType, { label: string; className: string }> = {
  planned: { label: "Planned leave", className: "bg-warning-soft text-warning" },
  sick: { label: "Sick leave", className: "bg-danger-soft text-danger" },
  comp_off: { label: "Comp off", className: "bg-accent-soft text-accent" },
  unpaid: { label: "Unpaid leave", className: "bg-canvas text-muted" },
};

export const SEVERITY_META: Record<
  Severity,
  { label: string; className: string; dot: string; order: number }
> = {
  blocking: {
    label: "Blocking",
    className: "bg-danger-soft text-danger border-danger/20",
    dot: "bg-danger",
    order: 0,
  },
  warning: {
    label: "Warning",
    className: "bg-warning-soft text-warning border-warning/20",
    dot: "bg-warning",
    order: 1,
  },
  info: {
    label: "Info",
    className: "bg-info-soft text-info border-info/20",
    dot: "bg-info",
    order: 2,
  },
};

export const CONFLICT_META: Record<ConflictCode, { label: string; explanation: string }> = {
  STRUCTURAL_INFEASIBLE: {
    label: "Structurally infeasible",
    explanation: "The assigned headcount cannot mathematically cover the month.",
  },
  COVERAGE_GAP: {
    label: "Coverage gap",
    explanation: "A required operating day has fewer available people than needed.",
  },
  SOLE_RESOURCE_ABSENT: {
    label: "Sole resource absent",
    explanation: "The only person trained for this brand-process is unavailable.",
  },
  DOUBLE_BOOKED: {
    label: "Double booked",
    explanation: "An employee is scheduled in two places on the same day.",
  },
  LEAVE_CONFLICT: {
    label: "Leave conflict",
    explanation: "An employee is scheduled to work on approved leave.",
  },
  NON_OPERATING_DAY_STAFFED: {
    label: "Staffed on a closed day",
    explanation: "Someone is assigned when the brand-process is not operating.",
  },
  CONSECUTIVE_DAYS_EXCEEDED: {
    label: "Consecutive days exceeded",
    explanation: "A run of working days is longer than the configured limit.",
  },
  WEEKLY_OFF_VIOLATION: {
    label: "Weekly off missing",
    explanation: "An employee has fewer weekly offs than the rule requires.",
  },
  PREFERRED_OFF_OVERRIDDEN: {
    label: "Preferred off moved",
    explanation: "The employee's preferred weekly off was shifted to protect coverage.",
  },
  OVERSTAFFED: {
    label: "Overstaffed",
    explanation: "More people are assigned than the requirement calls for.",
  },
  FAIRNESS_SKEW: {
    label: "Weekend fairness",
    explanation: "Weekend offs are unevenly distributed across the team.",
  },
  UNASSIGNED_EMPLOYEE: {
    label: "Unassigned employee",
    explanation: "An employee has no working days in the month.",
  },
};

export const PROCESS_TINT: Record<string, string> = {
  CS: "bg-info-soft text-info ring-info/15",
  ACC: "bg-accent-soft text-accent ring-accent/15",
  RET: "bg-success-soft text-success ring-success/15",
  NDR: "bg-warning-soft text-warning ring-warning/15",
  blue: "bg-info-soft text-info ring-info/15",
  violet: "bg-accent-soft text-accent ring-accent/15",
  emerald: "bg-success-soft text-success ring-success/15",
  amber: "bg-warning-soft text-warning ring-warning/15",
};
