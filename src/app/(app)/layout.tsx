import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { getDatasetCounts } from "@/lib/data";
import { ensureDemoData } from "@/lib/bootstrap";
import { Database, Settings2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // A deployment can start without the build-time snapshot; seed on first use.
  await ensureDemoData();

  let counts: ReturnType<typeof getDatasetCounts> | null = null;
  try {
    counts = getDatasetCounts();
  } catch {
    counts = null;
  }

  return (
    <AppShell
      footer={
        <div className="rounded-lg border border-accent/15 bg-accent-soft/50 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
            <Database className="size-3.5 text-accent" />
            Workspace data
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
            <span className="tabular-nums">{counts?.employees ?? 0} people</span>
            <span className="text-line-strong">·</span>
            <span className="tabular-nums">{counts?.brands ?? 0} brands</span>
            <span className="text-line-strong">·</span>
            <span className="tabular-nums">{counts?.pods ?? 0} pods</span>
          </div>
          <Link
            href="/settings"
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
          >
            <Settings2 className="size-3" />
            Manage rules
          </Link>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
