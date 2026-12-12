"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import type { BrandProcessRow, ProcessRow } from "@/lib/data";
import type { CalendarType } from "@/lib/scheduler/types";
import { addBrandProcess, updateBrandProcess } from "@/lib/actions";
import { CALENDAR_META, PROCESS_TINT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  Badge,
  Button,
  Dialog,
  Field,
  Input,
  Select,
} from "@/components/ui";
import { WeekdayPicker } from "./weekday-picker";

export const CALENDAR_ORDER: CalendarType[] = [
  "365",
  "HOLIDAY_OFF",
  "SUN_HOLIDAY_OFF",
  "CUSTOM",
];

export type ProcessDialogState =
  | {
      mode: "add";
      brandId: string;
      brandName: string;
      availableProcesses: ProcessRow[];
    }
  | {
      mode: "edit";
      brandName: string;
      brandProcess: BrandProcessRow;
    };

export function BrandProcessDialog({
  state,
  onClose,
  onSaved,
}: {
  state: ProcessDialogState;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const existing = state.mode === "edit" ? state.brandProcess : null;
  const available = state.mode === "add" ? state.availableProcesses : [];

  const [processId, setProcessId] = useState(
    state.mode === "add" ? available[0]?.id ?? "" : existing?.processId ?? "",
  );
  const [calendarType, setCalendarType] = useState<CalendarType>(
    existing?.calendarType ?? "HOLIDAY_OFF",
  );
  const [customWeekdays, setCustomWeekdays] = useState<number[]>(
    existing?.customWeekdays.length
      ? existing.customWeekdays
      : [1, 2, 3, 4, 5, 6],
  );
  const [minStaff, setMinStaff] = useState(String(existing?.minStaff ?? 1));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selectedProcess = available.find((process) => process.id === processId);
  const canSubmit = state.mode === "edit" || available.length > 0;

  function submit() {
    if (state.mode === "add" && !processId) {
      setError("Choose the process this brand runs.");
      return;
    }
    if (calendarType === "CUSTOM" && customWeekdays.length === 0) {
      setError("Pick at least one operating weekday for a custom calendar.");
      return;
    }
    const parsedStaff = Number(minStaff);
    if (
      !Number.isInteger(parsedStaff) ||
      parsedStaff < 1 ||
      parsedStaff > 30
    ) {
      setError("Minimum staff must be a whole number between 1 and 30.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const payload = {
        calendarType,
        customWeekdays: calendarType === "CUSTOM" ? customWeekdays : [],
        minStaff: parsedStaff,
      };
      const result =
        state.mode === "add"
          ? await addBrandProcess({
              brandId: state.brandId,
              processId,
              ...payload,
            })
          : await updateBrandProcess({
              id: state.brandProcess.id,
              ...payload,
            });

      if (result.ok) {
        onSaved(
          state.mode === "add"
            ? `${selectedProcess?.name ?? "Process"} was added to ${
                state.brandName
              }.`
            : `${state.brandName} · ${state.brandProcess.processCode} was updated.`,
        );
      } else {
        setError(result.error);
      }
    });
  }

  const title =
    state.mode === "add"
      ? `Add process to ${state.brandName}`
      : `Configure ${state.brandName} · ${existing?.processCode ?? ""}`;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
      title={title}
      description="Demand is calculated per brand-process, so each process carries its own operating calendar and headcount floor."
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="brand-process-form"
            size="sm"
            disabled={pending || !canSubmit}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
            {state.mode === "add" ? "Add process" : "Save configuration"}
          </Button>
        </>
      }
    >
      <form
        id="brand-process-form"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {state.mode === "edit" && existing ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-line bg-canvas/50 p-3">
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-md px-2 text-[10.5px] font-bold ring-1 ring-inset",
                PROCESS_TINT[existing.processCode] ??
                  "bg-canvas text-ink-soft ring-line",
              )}
            >
              {existing.processCode}
            </span>
            <div className="min-w-0">
              <div className="text-[12.5px] font-medium text-ink">
                {existing.processName}
              </div>
              <div className="text-[10.5px] text-muted">
                {existing.assignees.length} assigned · needs {existing.minStaff}
              </div>
            </div>
            <Badge variant="outline" className="ml-auto">
              {CALENDAR_META[existing.calendarType].short}
            </Badge>
          </div>
        ) : (
          <Field
            label="Process"
            htmlFor="brand-process-id"
            hint={
              available.length === 0
                ? "Every process is already configured for this brand."
                : "Only processes not yet configured for this brand are listed."
            }
          >
            <Select
              id="brand-process-id"
              value={processId}
              onChange={(event) => setProcessId(event.target.value)}
              disabled={pending || available.length === 0}
            >
              {available.length === 0 && (
                <option value="">No processes available</option>
              )}
              {available.map((process) => (
                <option key={process.id} value={process.id}>
                  {process.code} — {process.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
          <Field
            label="Operating calendar"
            htmlFor="brand-process-calendar"
            hint={CALENDAR_META[calendarType].description}
          >
            <Select
              id="brand-process-calendar"
              value={calendarType}
              onChange={(event) =>
                setCalendarType(event.target.value as CalendarType)
              }
              disabled={pending}
            >
              {CALENDAR_ORDER.map((type) => (
                <option key={type} value={type}>
                  {CALENDAR_META[type].label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Min staff"
            htmlFor="brand-process-min-staff"
            hint="Per operating day."
          >
            <Input
              id="brand-process-min-staff"
              type="number"
              inputMode="numeric"
              min={1}
              max={30}
              step={1}
              value={minStaff}
              onChange={(event) => setMinStaff(event.target.value)}
              disabled={pending}
            />
          </Field>
        </div>

        {calendarType === "CUSTOM" && (
          <Field
            label="Operating weekdays"
            hint="The process only requires coverage on the selected days."
          >
            <WeekdayPicker
              value={customWeekdays}
              onChange={setCustomWeekdays}
              disabled={pending}
            />
          </Field>
        )}

        <div className="rounded-lg border border-line bg-canvas/50 px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
            Demand summary
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-soft">
            <Badge
              variant="neutral"
              className="h-5 px-1.5 text-[10.5px]"
            >
              {CALENDAR_META[calendarType].short}
            </Badge>
            <span>
              Needs {Math.max(1, Number(minStaff) || 1)} person
              {Math.max(1, Number(minStaff) || 1) === 1 ? "" : "s"} on every
              operating day
            </span>
            {calendarType === "CUSTOM" && (
              <span className="text-muted">
                · {customWeekdays.length} day
                {customWeekdays.length === 1 ? "" : "s"} a week
              </span>
            )}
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
