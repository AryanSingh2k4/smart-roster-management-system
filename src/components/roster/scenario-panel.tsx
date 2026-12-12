"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Loader2, UserMinus, Users } from "lucide-react";
import { runScenarioAction } from "@/lib/actions";
import { cn } from "@/lib/utils";

export function ScenarioPanel({ month }: { month: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<"sole" | "multi" | null>(null);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    introduced?: number;
  } | null>(null);

  const run = (next: "sole" | "multi") => {
    setKind(next);
    setResult(null);
    startTransition(async () => {
      const res = await runScenarioAction(month, next);
      if (res.ok) {
        setResult({
          ok: true,
          message: res.message ?? "Scenario applied.",
          introduced: res.introduced,
        });
        router.refresh();
      } else {
        setResult({ ok: false, message: res.error });
      }
      setKind(null);
    });
  };

  return (
    <div className="mb-3 rounded-xl border border-line bg-surface p-3 shadow-card">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-7 place-items-center rounded-md bg-accent-soft text-accent ring-1 ring-inset ring-accent/15">
            <FlaskConical className="size-3.5" />
          </div>
          <div>
            <div className="text-[12.5px] font-semibold text-ink">Change simulation</div>
            <div className="text-[11px] text-muted">
              Apply a real absence and watch the engine re-validate the month.
            </div>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => run("sole")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-soft transition-colors hover:bg-canvas disabled:opacity-50"
          >
            {pending && kind === "sole" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <UserMinus className="size-3.5" />
            )}
            Sole resource absent
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("multi")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-soft transition-colors hover:bg-canvas disabled:opacity-50"
          >
            {pending && kind === "multi" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Users className="size-3.5" />
            )}
            One of three absent
          </button>
        </div>
      </div>

      {result && (
        <div
          className={cn(
            "mt-3 rounded-lg border px-2.5 py-2 text-[11.5px] leading-relaxed",
            !result.ok
              ? "border-danger/20 bg-danger-soft/60 text-danger"
              : (result.introduced ?? 0) > 0
                ? "border-warning/20 bg-warning-soft/60 text-warning"
                : "border-success/20 bg-success-soft/60 text-success",
          )}
        >
          {result.message}
        </div>
      )}
    </div>
  );
}
