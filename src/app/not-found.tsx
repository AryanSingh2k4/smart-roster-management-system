import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-xl border border-line bg-surface shadow-card">
          <Compass className="size-5 text-muted" />
        </div>
        <h1 className="mt-4 text-[22px] font-semibold tracking-tight">Page not found</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          The page you were looking for doesn&apos;t exist. Head back to the operations overview.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-[13px] font-medium text-white shadow-card transition-colors hover:bg-primary-hover"
        >
          Back to overview
        </Link>
      </div>
    </div>
  );
}
