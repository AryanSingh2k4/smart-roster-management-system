"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import type { LeaveType } from "@/lib/scheduler/types";
import { LEAVE_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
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
  deleteLeave,
  saveLeave,
  setLeaveStatus,
  type ActionResult,
} from "@/lib/actions";
import {
  DialogActions,
  InlineError,
  formatRange,
} from "@/components/settings/shared";

export type LeaveStatus = "approved" | "pending" | "rejected";

export interface LeaveItem {
  id: string;
  employeeId: string;
  employeeName: string;
  podName: string;
  fromDate: string;
  toDate: string;
  type: LeaveType;
  status: LeaveStatus;
  note: string | null;
}

export interface LeaveEmployee {
  id: string;
  name: string;
  podName: string;
}

export function LeaveTab({
  leaves,
  employees,
}: {
  leaves: LeaveItem[];
  employees: LeaveEmployee[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const run = (id: string, action: () => Promise<ActionResult>) => {
    setError(null);
    setBusyId(id);
    startTransition(async () => {
      const result = await action();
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
            <CardTitle>Leave &amp; comp-offs</CardTitle>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Approve requests before generating or regenerating a roster.
            </p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" />
            Add leave
          </Button>
        </CardHeader>

        <div className="px-5 pb-4">
          <div className="flex items-start gap-2 rounded-lg border border-warning/15 bg-warning-soft/60 px-3 py-2.5">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
            <p className="text-[11.5px] leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">Only approved leave blocks scheduling.</span>{" "}
              Pending requests stay advisory and do not remove anyone from coverage until you
              approve them.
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
                <TH>Dates</TH>
                <TH>Type</TH>
                <TH>Status</TH>
                <TH className="pr-5 text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {leaves.length === 0 ? (
                <TableEmpty colSpan={5}>
                  No leave recorded. Add planned leave or comp-offs to remove someone from
                  supply.
                </TableEmpty>
              ) : (
                leaves.map((leave) => {
                  const meta = LEAVE_META[leave.type];
                  const busy = pending && busyId === leave.id;
                  return (
                    <TR key={leave.id}>
                      <TD className="pl-5">
                        <div className="text-[12.5px] font-medium text-ink">
                          {leave.employeeName}
                        </div>
                        <div className="truncate text-[10.5px] text-muted">
                          {leave.podName}
                        </div>
                        {leave.note && (
                          <div
                            className="mt-0.5 max-w-[220px] truncate text-[10.5px] text-muted/90"
                            title={leave.note}
                          >
                            {leave.note}
                          </div>
                        )}
                      </TD>
                      <TD className="whitespace-nowrap text-[12px] tabular-nums text-ink-soft">
                        {formatRange(leave.fromDate, leave.toDate)}
                      </TD>
                      <TD>
                        <span
                          className={cn(
                            "inline-flex h-5 items-center rounded-full px-2 text-[10.5px] font-medium",
                            meta.className,
                          )}
                        >
                          {meta.label}
                        </span>
                      </TD>
                      <TD>
                        <StatusBadge status={leave.status} />
                      </TD>
                      <TD className="pr-5">
                        <div className="flex items-center justify-end gap-1">
                          {busy && (
                            <Loader2 className="mr-1 size-3.5 animate-spin text-muted" />
                          )}
                          {leave.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-[11.5px] text-success hover:bg-success-soft"
                                disabled={pending}
                                onClick={() =>
                                  run(leave.id, () => setLeaveStatus(leave.id, "approved"))
                                }
                              >
                                <Check className="size-3.5" />
                                Approve
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-[11.5px] text-danger hover:bg-danger-soft"
                                disabled={pending}
                                onClick={() =>
                                  run(leave.id, () => setLeaveStatus(leave.id, "rejected"))
                                }
                              >
                                <X className="size-3.5" />
                                Reject
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete leave for ${leave.employeeName}`}
                            title="Delete leave"
                            disabled={pending}
                            onClick={() => run(leave.id, () => deleteLeave(leave.id))}
                            className="text-muted hover:text-danger"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  );
                })
              )}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      <AddLeaveDialog
        open={open}
        onOpenChange={setOpen}
        employees={employees}
        onSaved={() => router.refresh()}
      />
    </>
  );
}

function StatusBadge({ status }: { status: LeaveStatus }) {
  if (status === "approved") {
    return (
      <Badge variant="success" dot className="h-5 text-[10.5px]">
        Approved
      </Badge>
    );
  }
  if (status === "pending") {
    return (
      <Badge variant="warning" dot className="h-5 text-[10.5px]">
        Pending
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" className="h-5 text-[10.5px]">
      Rejected
    </Badge>
  );
}

const LEAVE_TYPES: LeaveType[] = ["planned", "sick", "comp_off", "unpaid"];

function AddLeaveDialog({
  open,
  onOpenChange,
  employees,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: LeaveEmployee[];
  onSaved: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [type, setType] = useState<LeaveType>("planned");
  const [status, setStatus] = useState<LeaveStatus>("pending");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmployeeId(employees[0]?.id ?? "");
    setFromDate("");
    setToDate("");
    setType("planned");
    setStatus("pending");
    setNote("");
    setError(null);
  }, [open, employees]);

  const save = () => {
    if (!employeeId) {
      setError("Pick an employee.");
      return;
    }
    if (!fromDate || !toDate) {
      setError("Pick the leave start and end dates.");
      return;
    }
    if (toDate < fromDate) {
      setError("The end date must be on or after the start date.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await saveLeave({
        employeeId,
        fromDate,
        toDate,
        type,
        status,
        note: note.trim() || undefined,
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
      title="Add leave or comp-off"
      description="Only approved records are treated as unavailable by the scheduler."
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
            Add leave
          </Button>
        </DialogActions>
      }
    >
      <div className="space-y-4">
        <Field label="Employee" htmlFor="leave-employee">
          <Select
            id="leave-employee"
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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From" htmlFor="leave-from">
            <Input
              id="leave-from"
              type="date"
              value={fromDate}
              onChange={(event) => {
                const value = event.target.value;
                setFromDate(value);
                if (toDate && value && toDate < value) setToDate(value);
                setError(null);
              }}
            />
          </Field>
          <Field label="To" htmlFor="leave-to">
            <Input
              id="leave-to"
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
                setError(null);
              }}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" htmlFor="leave-type">
            <Select
              id="leave-type"
              value={type}
              onChange={(event) => setType(event.target.value as LeaveType)}
            >
              {LEAVE_TYPES.map((value) => (
                <option key={value} value={value}>
                  {LEAVE_META[value].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Status"
            htmlFor="leave-status"
            hint="Approved removes the person from supply. Pending stays advisory."
          >
            <Select
              id="leave-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as LeaveStatus)}
            >
              <option value="pending">Pending approval</option>
              <option value="approved">Approved — blocks scheduling</option>
            </Select>
          </Field>
        </div>

        <Field label="Note" htmlFor="leave-note" hint="Optional context for the approver.">
          <Textarea
            id="leave-note"
            rows={2}
            placeholder="e.g. Family function"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>

        {error && <InlineError>{error}</InlineError>}
      </div>
    </Dialog>
  );
}
