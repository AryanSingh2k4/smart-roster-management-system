import Link from "next/link";
import { ArrowUpRight, UserRound } from "lucide-react";
import { Sidebar } from "./sidebar";
import { MobileNav } from "./mobile-nav";

export function AppShell({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar footer={footer} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <MobileNav />
            <div className="hidden items-center gap-2 text-[13px] text-muted sm:flex md:hidden">
              <span className="font-semibold text-ink">Rosterly</span>
              <span className="text-line-strong">/</span>
              <span>Operations</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink-soft sm:flex">
              <span className="size-1.5 rounded-full bg-success" />
              Demo workspace
            </span>
            <Link
              href="/roster"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-[12.5px] font-medium text-white shadow-card transition-colors hover:bg-primary-hover"
            >
              Open roster
              <ArrowUpRight className="size-3.5" />
            </Link>
            <div className="flex items-center gap-2 border-l border-line pl-2.5">
              <div className="grid size-7 place-items-center rounded-full bg-accent-soft text-accent ring-1 ring-accent/15">
                <UserRound className="size-3.5" strokeWidth={2} />
              </div>
              <div className="hidden leading-tight md:block">
                <div className="text-[12px] font-medium">Ops Manager</div>
                <div className="text-[10.5px] text-muted">Full access</div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
