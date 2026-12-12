"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import type { EmployeeRow, PodRow } from "@/lib/data";
import { saveEmployee } from "@/lib/actions";
import { cn } from "@/lib/utils";
import {
  Badge,
  Button,
  Dialog,
  Field,
  Input,
  Select,
} from "@/components/ui";
import { WeekdayChips } from "./weekday-chips";

const MAX_DAYS = [5, 6, 7] as const;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EmployeeDialog({
  employee,
  pods,
  onClose,
  onSaved,
}: {
  employee?: EmployeeRow;
  pods: PodRow[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(employee?.name ?? "");
  const [email, setEmail] = useState(employee?.email ?? "");
  const [podId, setPodId] = useState(employee?.podId ?? pods[0]?.id ?? "");
  const [role, setRole] = useState(employee?.role ?? "Associate");
  const [offPattern, setOffPattern] = useState<"fixed" | "rotating">(
    employee?.offPattern ?? "fixed",
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    employee?.preferredOffWeekdays ?? [0],
  );
  const [maxDays, setMaxDays] = useState(String(employee?.maxDaysPerWeek ?? 6));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isEdit = Boolean(employee);

  function submit() {
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanRole = role.trim();

    if (!cleanName) {
      setError("Enter the employee's full name.");
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError("Enter a valid work email, for example priya@company.com.");
      return;
    }
    if (!podId) {
      setError("Choose the pod this person belongs to.");
      return;
    }
    if (!cleanRole) {
      setError("Enter a role or job title.");
      return;
    }
    if (weekdays.length === 0) {
      setError("Pick at least one preferred weekly-off day.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await saveEmployee({
        ...(employee ? { id: employee.id } : {}),
        name: cleanName,
        email: cleanEmail,
        podId,
        role: cleanRole,
        offPattern,
        preferredOffWeekdays: weekdays,
        maxDaysPerWeek: Number(maxDays),
      });
      if (result.ok) {
        onSaved(
          isEdit
            ? `${cleanName} was updated.`
            : `${cleanName} was added to the team.`,
        );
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
      title={isEdit ? "Edit employee" : "Add employee"}
      description={
        isEdit
          ? "Update pod, role and weekly availability preferences."
          : "Add someone to a pod so they can be assigned to brand-processes."
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="employee-form"
            size="sm"
            disabled={pending}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
            {isEdit ? "Save changes" : "Add employee"}
          </Button>
        </>
      }
    >
      <form
        id="employee-form"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="employee-name">
            <Input
              id="employee-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Priya Nair"
              autoComplete="off"
              disabled={pending}
            />
          </Field>
          <Field label="Work email" htmlFor="employee-email">
            <Input
              id="employee-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="priya@company.com"
              autoComplete="off"
              disabled={pending}
            />
          </Field>
          <Field label="Pod" htmlFor="employee-pod">
            <Select
              id="employee-pod"
              value={podId}
              onChange={(event) => setPodId(event.target.value)}
              disabled={pending}
            >
              <option value="">Select a pod…</option>
              {pods.map((pod) => (
                <option key={pod.id} value={pod.id}>
                  {pod.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Role" htmlFor="employee-role">
            <Input
              id="employee-role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="e.g. Senior Associate"
              autoComplete="off"
              disabled={pending}
            />
          </Field>
          <Field
            label="Off pattern"
            htmlFor="employee-off-pattern"
            hint={
              offPattern === "fixed"
                ? "The same weekday off every week, coverage permitting."
                : "Preferences rotate so weekend offs are shared fairly."
            }
          >
            <Select
              id="employee-off-pattern"
              value={offPattern}
              onChange={(event) =>
                setOffPattern(event.target.value as "fixed" | "rotating")
              }
              disabled={pending}
            >
              <option value="fixed">Fixed weekday</option>
              <option value="rotating">Rotating</option>
            </Select>
          </Field>
          <Field
            label="Max days per week"
            htmlFor="employee-max-days"
            hint="Upper bound the scheduler may use in a week."
          >
            <Select
              id="employee-max-days"
              value={maxDays}
              onChange={(event) => setMaxDays(event.target.value)}
              disabled={pending}
            >
              {MAX_DAYS.map((days) => (
                <option key={days} value={days}>
                  {days} days
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Preferred off weekdays"
          hint="Preferences, not hard blocks — mandatory coverage can override them."
        >
          <WeekdayChips
            value={weekdays}
            onChange={setWeekdays}
            disabled={pending}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-canvas/50 px-3 py-2 text-[11.5px] text-muted">
          <Badge variant="neutral" className="h-5 px-1.5 text-[10.5px]">
            {offPattern === "fixed" ? "Fixed" : "Rotating"}
          </Badge>
          <span>
            {weekdays.length} preferred off day
            {weekdays.length === 1 ? "" : "s"} · up to {maxDays} working days
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className={cn(
              "flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5",
              "text-[12px] leading-relaxed text-danger",
            )}
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Dialog>
  );
}
