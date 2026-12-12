import { cn } from "@/lib/utils";

export type ProgressTone = "accent" | "success" | "warning" | "danger";

export interface ProgressProps {
  value: number;
  tone?: ProgressTone;
  showLabel?: boolean;
  className?: string;
}

const tones: Record<ProgressTone, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function Progress({
  value,
  tone = "accent",
  showLabel = false,
  className,
}: ProgressProps) {
  const clamped = Math.min(
    100,
    Math.max(0, Number.isFinite(value) ? value : 0),
  );

  const track = (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-canvas ring-1 ring-inset ring-line/60",
        !showLabel && className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500 ease-out",
          tones[tone],
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );

  if (!showLabel) return track;

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {track}
      <span className="tabular w-9 shrink-0 text-right text-xs text-ink-soft">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}
