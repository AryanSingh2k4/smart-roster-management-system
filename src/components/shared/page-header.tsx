export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <div className="mb-2 flex items-center gap-2">
            <span className="h-[2px] w-5 rounded-full bg-accent" />
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
              {eyebrow}
            </div>
          </div>
        )}
        <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-[24px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
