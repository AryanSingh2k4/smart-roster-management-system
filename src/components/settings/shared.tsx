import { AlertCircle, CheckCircle2 } from "lucide-react";
import { fromISO, MONTHS, WEEKDAYS } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function formatDate(iso: string): string {
  const date = fromISO(iso);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()].slice(
    0,
    3,
  )} ${date.getFullYear()}`;
}

export function formatRange(from: string, to: string): string {
  if (from === to) return formatDate(from);

  const start = fromISO(from);
  const end = fromISO(to);
  if (
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth()
  ) {
    return `${start.getDate()}–${end.getDate()} ${MONTHS[start.getMonth()].slice(
      0,
      3,
    )} ${start.getFullYear()}`;
  }
  return `${formatDate(from)} – ${formatDate(to)}`;
}

export function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-1.5 rounded-lg border border-danger/15 bg-danger-soft px-2.5 py-2 text-[11.5px] leading-relaxed text-danger"
    >
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function InlineSuccess({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-[11.5px] font-medium text-success",
        className,
      )}
    >
      <CheckCircle2 className="size-3.5 shrink-0" />
      {children}
    </div>
  );
}

export function DialogActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-2">
      {children}
    </div>
  );
}
