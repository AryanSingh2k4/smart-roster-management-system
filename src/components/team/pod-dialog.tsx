"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2, UsersRound } from "lucide-react";
import type { EmployeeRow, PodRow } from "@/lib/data";
import { savePod } from "@/lib/actions";
import { Avatar, Button, Dialog, Field, Input, Select } from "@/components/ui";

export function PodDialog({
  pod,
  members,
  onClose,
  onSaved,
}: {
  pod: PodRow;
  members: EmployeeRow[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(pod.name);
  const [podLeadId, setPodLeadId] = useState(pod.podLeadId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const lead = members.find((member) => member.id === podLeadId);

  function submit() {
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Enter a pod name.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await savePod({
        id: pod.id,
        name: cleanName,
        podLeadId: podLeadId || null,
      });
      if (result.ok) {
        onSaved(`${cleanName} was updated.`);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
      title="Edit pod"
      description="Rename the pod and choose who leads its roster conversations."
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="pod-form" size="sm" disabled={pending}>
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
            Save pod
          </Button>
        </>
      }
    >
      <form
        id="pod-form"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label="Pod name" htmlFor="pod-name">
          <Input
            id="pod-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Pod Aurora"
            autoComplete="off"
            disabled={pending}
          />
        </Field>

        <Field
          label="Pod lead"
          htmlFor="pod-lead"
          hint="The lead is an employee inside this pod and can still carry brand work."
        >
          <Select
            id="pod-lead"
            value={podLeadId}
            onChange={(event) => setPodLeadId(event.target.value)}
            disabled={pending}
          >
            <option value="">No pod lead</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
                {member.active ? "" : " (inactive)"}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex items-center gap-2.5 rounded-lg border border-line bg-canvas/50 p-3">
          {lead ? (
            <Avatar name={lead.name} size="sm" />
          ) : (
            <span className="grid size-7 place-items-center rounded-full bg-surface text-muted ring-1 ring-line">
              <UsersRound className="size-3.5" />
            </span>
          )}
          <div className="min-w-0">
            <div className="text-[12.5px] font-medium text-ink">
              {lead?.name ?? "No lead assigned"}
            </div>
            <div className="text-[11px] text-muted">
              {members.length} {members.length === 1 ? "member" : "members"} ·{" "}
              {members.filter((member) => member.active).length} active
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[12px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Dialog>
  );
}
