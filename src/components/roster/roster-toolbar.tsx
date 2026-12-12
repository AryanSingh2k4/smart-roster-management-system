"use client";

import { useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  LockKeyhole,
  PencilLine,
  ShieldAlert,
} from "lucide-react";
import { amendRosterAction, publishRosterAction } from "@/lib/actions";
import { Button, Dialog } from "@/components/ui";

export function RosterToolbar({
  rosterId,
  month,
  status,
  blocking,
}: {
  rosterId: string;
  month: string;
  status: "draft" | "published" | "archived";
  blocking: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const publish = (acknowledge: boolean) => {
    setError(null);
    startTransition(async () => {
      const result = await publishRosterAction(rosterId, acknowledge);
      if (result.ok) setConfirmOpen(false);
      else setError(result.error);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <span className="text-[11.5px] text-danger">{error}</span>}

      <a
        href={`/api/export?month=${month}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-ink-soft shadow-card transition-colors hover:bg-canvas"
      >
        <Download className="size-3.5" />
        CSV
      </a>

      {status === "published" ? (
        <>
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-success-soft px-2.5 text-[12px] font-medium text-success ring-1 ring-inset ring-success/15">
            <LockKeyhole className="size-3.5" />
            Published
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await amendRosterAction(rosterId);
                if (!result.ok) setError(result.error);
              })
            }
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <PencilLine className="size-4" />}
            Amend
          </Button>
        </>
      ) : (
        <Button
          size="sm"
          variant={blocking > 0 ? "outline" : "primary"}
          disabled={pending}
          onClick={() => (blocking > 0 ? setConfirmOpen(true) : publish(false))}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : blocking > 0 ? (
            <ShieldAlert className="size-4 text-warning" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          Publish
        </Button>
      )}

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Publish with unresolved conflicts?"
        description="This roster still has blocking coverage problems."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirmOpen(false)}>
              Keep editing
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={pending}
              onClick={() => publish(true)}
            >
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Publish anyway
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-2.5 rounded-lg border border-warning/20 bg-warning-soft/60 p-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <div className="text-[12.5px] leading-relaxed text-ink-soft">
            <span className="font-medium text-ink">
              {blocking} blocking conflict{blocking === 1 ? "" : "s"}
            </span>{" "}
            will remain on the published roster. They stay visible in the conflict centre and can
            be fixed in a later amendment. Publishing anyway is an explicit override, recorded
            against this version.
          </div>
        </div>
      </Dialog>
    </div>
  );
}
