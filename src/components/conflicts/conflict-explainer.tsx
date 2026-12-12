import Link from "next/link";
import { ArrowRight, Info, LockKeyhole, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";

export function ConflictExplainer({
  month,
  infoCount,
}: {
  month: string;
  infoCount: number;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Mandatory vs preference</CardTitle>
          <p className="mt-0.5 text-[12.5px] text-muted">
            How the scheduler resolves competing constraints.
          </p>
        </div>
        <Scale className="size-4 text-muted" />
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg border border-danger/15 bg-danger-soft/40 p-3">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-md bg-surface text-danger ring-1 ring-danger/15">
              <LockKeyhole className="size-3.5" />
            </span>
            <span className="text-[12px] font-semibold text-ink">Mandatory</span>
            <span className="ml-auto text-[10px] font-semibold uppercase tracking-[0.07em] text-danger">
              Coverage
            </span>
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            Every operating day must meet its minimum headcount. A gap here blocks publishing.
          </p>
        </div>

        <div className="rounded-lg border border-line bg-canvas/60 p-3">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-md bg-surface text-muted ring-1 ring-line">
              <Scale className="size-3.5" />
            </span>
            <span className="text-[12px] font-semibold text-ink">Preference</span>
            <span className="ml-auto text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
              Weekly off
            </span>
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            Preferred off weekdays yield when they collide with coverage. The trade-off is
            recorded as an info issue, never silently dropped.
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-info-soft/60 p-2.5">
          <Info className="mt-0.5 size-3.5 shrink-0 text-info" />
          <p className="text-[11px] leading-relaxed text-ink-soft">
            {infoCount > 0
              ? `${infoCount} informational issue${infoCount === 1 ? "" : "s"} below show where a preference was sacrificed for coverage.`
              : "No preferences were sacrificed in this roster."}
          </p>
        </div>

        <Link
          href={`/calendar?month=${month}`}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline"
        >
          Review operating calendars <ArrowRight className="size-3" />
        </Link>
      </CardContent>
    </Card>
  );
}
