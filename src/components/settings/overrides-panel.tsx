"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Field,
  Input,
  Select,
  Switch,
  Table,
  TableEmpty,
  TBody,
  TD,
  Textarea,
  TH,
  THead,
  TR,
} from "@/components/ui";
import {
  deleteOverride,
  saveOverride,
  type ActionResult,
} from "@/lib/actions";
import {
  DialogActions,
  InlineError,
  formatDate,
} from "@/components/settings/shared";

export interface OverrideItem {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  isAvailable: boolean;
  reason: string | null;
}

export interface OverrideEmployee {
  id: string;
  name: string;
  podName: string;
}

export function OverridesTab({
  overrides,
  employees,
}: {
  overrides: OverrideItem[];
  employees: OverrideEmployee[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const remove = (override: OverrideItem) => {
    setError(null);
    setBusyId(override.id);
    startTransition(async () => {
      const result: ActionResult = await deleteOverride(override.id);
      if (result.ok) {
        router.refresh();
      } else {
        setError(result.error);
      }
      setBusyId(null);
    });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Availability overrides</CardTitle>
            <p className="mt-0.5 text-[12.5px] text-muted">
              One-day exceptions to the weekly pattern. An override applies to a single
              employee and date.
            </p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" />
            Add override
          </Button>
        </CardHeader>

        <div className="px-5 pb-4">
          <div className="flex items-start gap-2 rounded-lg border border-line bg-canvas/60 px-3 py-2.5">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-muted" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              Mark someone <span className="font-medium text-ink-soft">unavailable</span> to
              protect a day, or <span className="font-medium text-ink-soft">available</span>{" "}
              to opt them in on a day they would normally be off. Overrides are supply rules;
              they never change brand demand.
            </p>
          </div>
        </div>

        {error && (
          <div className="px-5 pb-3">
            <InlineError>{error}</InlineError>
          </div>
        )}

        <CardContent className="border-t border-line p-0">
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH className="pl-5">Employee</TH>
                <TH>Date</TH>
                <TH>Availability</TH>
                <TH>Reason</TH>
                <TH className="w-16 pr-5 text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {overrides.length === 0 ? (
                <TableEmpty colSpan={5}>
                  No overrides. The weekly-off pattern applies to everyone without exception.
                </TableEmpty>
              ) : (
                overrides.map((override) => (
                  <TR key={override.id}>
                    <TD className="pl-5 text-[12.5px] font-medium text-ink">
                      {override.employeeName}
                    </TD>
                    <TD className="whitespace-nowrap text-[12px] tabular-nums text-ink-soft">
                      {formatDate(override.date)}
                    </TD>
                    <TD>
                      <Badge
                        variant={override.isAvailable ? "success" : "danger"}
                        dot
                        className="h-5 text-[10.5px]"
                      >
                        {override.isAvailable ? "Available" : "Unavailable"}
                      </Badge>
                    </TD>
                    <TD className="max-w-[280px]">
                      <span
                        className="block truncate text-[11.5px] text-muted"
                        title={override.reason ?? undefined}
                      >
                        {override.reason ?? "—"}
                      </span>
                    </TD>
                    <TD className="pr-5 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete override for ${override.employeeName}`}
                        title="Delete override"
                        disabled={pending}
                        onClick={() => remove(override)}
                        className="text-muted hover:text-danger"
                      >
                        {pending && busyId === override.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </Button>
                    </TD>
                  </TR>
                ))
              )}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      <AddOverrideDialog
        open={open}
        onOpenChange={setOpen}
        employees={employees}
        onSaved={() => router.refresh()}
      />
    </>
  );
}

function AddOverrideDialog({
  open,
  onOpenChange,
  employees,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: OverrideEmployee[];
  onSaved: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [isAvailable, setIsAvailable] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmployeeId(employees[0]?.id ?? "");
    setDate("");
    setIsAvailable(false);
    setReason("");
    setError(null);
  }, [open, employees]);

  const save = () => {
    if (!employeeId) {
      setError("Pick an employee.");
      return;
    }
    if (!date) {
      setError("Pick the date this override applies to.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await saveOverride({
        employeeId,
        date,
        isAvailable,
        reason: reason.trim() || undefined,
      });
      if (result.ok) {
        onOpenChange(false);
        onSaved();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add availability override"
      description="Override the weekly pattern for one employee on one date."
      footer={
        <DialogActions>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={pending}>
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Add override
          </Button>
        </DialogActions>
      }
    >
      <div className="space-y-4">
        <Field label="Employee" htmlFor="override-employee">
          <Select
            id="override-employee"
            value={employeeId}
            onChange={(event) => {
              setEmployeeId(event.target.value);
              setError(null);
            }}
          >
            {employees.length === 0 && <option value="">No active employees</option>}
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name} — {employee.podName}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Date" htmlFor="override-date">
          <Input
            id="override-date"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
          />
        </Field>

        <Field
          label="Availability"
          hint="Unavailable removes the person from supply that day. Available opts them in even if it would normally be an off day."
        >
          <div className="rounded-lg border border-line bg-canvas/50 px-3 py-2.5">
            <Switch
              checked={isAvailable}
              onCheckedChange={(checked) => setIsAvailable(checked)}
              label={isAvailable ? "Available to work" : "Unavailable to work"}
            />
          </div>
        </Field>

        <Field label="Reason" htmlFor="override-reason" hint="Optional. Helps the next planner.">
          <Textarea
            id="override-reason"
            rows={2}
            placeholder="e.g. Personal appointment"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>

        {error && <InlineError>{error}</InlineError>}
      </div>
    </Dialog>
  );
}
