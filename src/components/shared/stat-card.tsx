import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "danger" | "accent";
  className?: string;
}) {
  const tones = {
    default: "bg-canvas text-ink-soft ring-line",
    success: "bg-success-soft text-success ring-success/15",
    warning: "bg-warning-soft text-warning ring-warning/15",
    danger: "bg-danger-soft text-danger ring-danger/15",
    accent: "bg-accent-soft text-accent ring-accent/15",
  } as const;

  // A soft flat tint keeps the cards from reading as flat white.
  const surfaces = {
    default: "bg-surface",
    success: "bg-success-soft/60",
    warning: "bg-warning-soft/70",
    danger: "bg-danger-soft/60",
    accent: "bg-accent-soft/60",
  } as const;

  return (
    <div
      className={cn(
        "rounded-xl border border-line p-4 shadow-card",
        surfaces[tone],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-[12px] font-medium text-muted">{label}</div>
        {icon && (
          <div
            className={cn(
              "grid size-7 place-items-center rounded-md ring-1 ring-inset",
              tones[tone],
            )}
          >
            {icon}
          </div>
        )}
      </div>
      <div className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink">
        {value}
      </div>
      {sub && <div className="mt-2 text-[11.5px] leading-relaxed text-muted">{sub}</div>}
    </div>
  );
}
