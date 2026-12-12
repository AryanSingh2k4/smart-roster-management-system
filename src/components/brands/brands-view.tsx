"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Plus,
  Search,
  Settings2,
  Waypoints,
  Workflow,
  X,
  AlertCircle,
} from "lucide-react";
import type { BrandProcessRow, BrandRow, ProcessRow } from "@/lib/data";
import type { CalendarType } from "@/lib/scheduler/types";
import { CALENDAR_META, PROCESS_TINT } from "@/lib/constants";
import { weekdayMaskLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  type BadgeVariant,
} from "@/components/ui";
import { AddBrandDialog } from "./add-brand-dialog";
import {
  BrandProcessDialog,
  type ProcessDialogState,
} from "./brand-process-dialog";

const CALENDAR_TONE: Record<CalendarType, BadgeVariant> = {
  "365": "info",
  HOLIDAY_OFF: "neutral",
  SUN_HOLIDAY_OFF: "accent",
  CUSTOM: "warning",
};

type Notice = { tone: "success" | "error"; message: string };

function monogram(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter((word) => /[a-z0-9]/i.test(word))
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
  return letters || name.slice(0, 2).toUpperCase();
}

export function BrandsView({
  brands,
  processes,
  brandProcesses,
}: {
  brands: BrandRow[];
  processes: ProcessRow[];
  brandProcesses: BrandProcessRow[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(brands[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [addBrandOpen, setAddBrandOpen] = useState(false);
  const [processDialog, setProcessDialog] =
    useState<ProcessDialogState | null>(null);
  const [pendingBrandName, setPendingBrandName] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingBrandName) return;
    const match = brands.find(
      (brand) =>
        brand.name.trim().toLowerCase() ===
        pendingBrandName.trim().toLowerCase(),
    );
    if (match) {
      setSelectedId(match.id);
      setPendingBrandName(null);
    }
  }, [brands, pendingBrandName]);

  const selectedBrand =
    brands.find((brand) => brand.id === selectedId) ?? brands[0] ?? null;
  const selectedBrandId = selectedBrand?.id ?? "";

  const filteredBrands = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return brands;
    return brands.filter(
      (brand) =>
        brand.name.toLowerCase().includes(needle) ||
        brand.slug.toLowerCase().includes(needle),
    );
  }, [brands, query]);

  const selectedProcesses = useMemo(
    () =>
      brandProcesses
        .filter((process) => process.brandId === selectedBrandId)
        .slice()
        .sort((a, b) => a.processCode.localeCompare(b.processCode)),
    [brandProcesses, selectedBrandId],
  );

  const availableProcesses = useMemo(
    () =>
      processes.filter(
        (process) =>
          !selectedProcesses.some(
            (configured) => configured.processId === process.id,
          ),
      ),
    [processes, selectedProcesses],
  );

  const singleResourceCount = brands.filter(
    (brand) => brand.employeeCount === 1,
  ).length;

  function notify(message: string, brandName?: string) {
    setNotice({ tone: "success", message });
    if (brandName) setPendingBrandName(brandName);
    setAddBrandOpen(false);
    setProcessDialog(null);
    router.refresh();
  }

  return (
    <>
      <PageHeader
        eyebrow="Portfolio"
        title="Brands & processes"
        description={`${brands.length} brands and ${brandProcesses.length} brand-processes. Configure each process's operating calendar and minimum staffing before building the roster.`}
        actions={
          <Button size="sm" onClick={() => setAddBrandOpen(true)}>
            <Plus className="size-3.5" />
            Add brand
          </Button>
        }
      />

      {notice && (
        <div
          role="status"
          className={cn(
            "mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[12px] leading-relaxed",
            notice.tone === "success"
              ? "border-success/20 bg-success-soft text-success"
              : "border-danger/20 bg-danger-soft text-danger",
          )}
        >
          {notice.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          )}
          <span className="flex-1">{notice.message}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setNotice(null)}
            className="focus-ring -mr-1 grid size-6 shrink-0 place-items-center rounded-md transition-colors hover:bg-black/[0.04]"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-accent/15 bg-accent-soft/40 p-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-accent shadow-card ring-1 ring-line">
          <CalendarRange className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-ink">
            Operating calendar is per brand-process — a brand can run CS 365
            days while NDR follows a different calendar.
          </p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
            Every process carries its own demand calendar, so coverage is
            validated independently.
          </p>
        </div>
        <Badge variant="accent" className="ml-auto hidden sm:inline-flex">
          {singleResourceCount} single-resource
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card className="self-start overflow-hidden lg:sticky lg:top-20">
          <CardHeader className="pb-3">
            <div>
              <CardTitle>Brands</CardTitle>
              <p className="mt-0.5 text-[12.5px] text-muted">
                {filteredBrands.length} of {brands.length} brands
              </p>
            </div>
            <Badge variant="neutral">{brands.length}</Badge>
          </CardHeader>
          <CardContent className="pb-3 pt-0">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search brands…"
                aria-label="Search brands"
                className="h-8 pl-8 text-[12.5px]"
              />
            </div>
          </CardContent>
          <div className="border-t border-line">
            {brands.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<Waypoints />}
                  title="No brands yet"
                  description="Add the first brand to start configuring processes."
                  className="py-8"
                  action={
                    <Button size="sm" onClick={() => setAddBrandOpen(true)}>
                      <Plus className="size-3.5" />
                      Add brand
                    </Button>
                  }
                />
              </div>
            ) : filteredBrands.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-[12px] text-muted">
                <span>No brands match “{query.trim()}”.</span>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-[12px] font-medium text-accent hover:underline"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <ul className="max-h-[calc(100dvh-330px)] overflow-y-auto p-1.5">
                {filteredBrands.map((brand) => {
                  const active = brand.id === selectedBrandId;
                  const single = brand.employeeCount === 1;
                  return (
                    <li key={brand.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedId(brand.id)}
                        className={cn(
                          "focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                          active
                            ? "bg-accent-soft ring-1 ring-inset ring-accent/15"
                            : "hover:bg-canvas/70",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-lg text-[10.5px] font-semibold ring-1 ring-inset",
                            active
                              ? "bg-surface text-accent ring-accent/20"
                              : "bg-canvas text-ink-soft ring-line",
                          )}
                        >
                          {monogram(brand.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[12.5px] font-medium text-ink">
                              {brand.name}
                            </span>
                            {single && (
                              <span
                                className="size-1.5 shrink-0 rounded-full bg-warning"
                                title="Only 1 person assigned"
                                aria-label="Single-resource brand"
                              />
                            )}
                            {!brand.active && (
                              <span className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-muted">
                                Inactive
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                            {brand.processCount} process
                            {brand.processCount === 1 ? "" : "es"} ·{" "}
                            {brand.employeeCount}{" "}
                            {brand.employeeCount === 1 ? "person" : "people"}
                          </span>
                        </span>
                        {active && (
                          <ChevronRight className="size-3.5 shrink-0 text-accent" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>

        {selectedBrand ? (
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="items-start border-b border-line/70 pb-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-canvas text-[12px] font-semibold text-ink-soft ring-1 ring-line">
                  {monogram(selectedBrand.name)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-[17px]">
                      {selectedBrand.name}
                    </CardTitle>
                    <Badge
                      variant={
                        selectedBrand.employeeCount === 1
                          ? "warning"
                          : selectedBrand.employeeCount === 0
                            ? "danger"
                            : "success"
                      }
                      dot
                    >
                      {selectedBrand.employeeCount === 1
                        ? "Single resource"
                        : `${selectedBrand.employeeCount} people`}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11.5px] text-muted">
                    {selectedProcesses.length} process
                    {selectedProcesses.length === 1 ? "" : "es"} ·{" "}
                    {selectedBrand.employeeCount} unique people assigned
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Button
                  size="sm"
                  onClick={() =>
                    setProcessDialog({
                      mode: "add",
                      brandId: selectedBrand.id,
                      brandName: selectedBrand.name,
                      availableProcesses,
                    })
                  }
                  disabled={availableProcesses.length === 0}
                  title={
                    availableProcesses.length === 0
                      ? "Every process is already configured for this brand"
                      : undefined
                  }
                >
                  <Plus className="size-3.5" />
                  Add process
                </Button>
                {availableProcesses.length === 0 && processes.length > 0 && (
                  <span className="text-[10px] text-muted">
                    All processes configured
                  </span>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5">
              {selectedProcesses.length === 0 ? (
                <EmptyState
                  icon={<Workflow />}
                  title="No processes yet"
                  description={`${selectedBrand.name} has no operating processes. Add the first one to define its calendar and minimum staffing.`}
                  action={
                    <Button
                      size="sm"
                      onClick={() =>
                        setProcessDialog({
                          mode: "add",
                          brandId: selectedBrand.id,
                          brandName: selectedBrand.name,
                          availableProcesses,
                        })
                      }
                      disabled={availableProcesses.length === 0}
                    >
                      <Plus className="size-3.5" />
                      Add process
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {selectedProcesses.map((process) => (
                    <ProcessRow
                      key={process.id}
                      process={process}
                      onConfigure={() =>
                        setProcessDialog({
                          mode: "edit",
                          brandName: selectedBrand.name,
                          brandProcess: process,
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon={<Building2 />}
              title="Select a brand"
              description="Choose a brand on the left to review its processes, calendars and assigned people."
              action={
                <Button size="sm" onClick={() => setAddBrandOpen(true)}>
                  <Plus className="size-3.5" />
                  Add brand
                </Button>
              }
            />
          </Card>
        )}
      </div>

      {addBrandOpen && (
        <AddBrandDialog
          onClose={() => setAddBrandOpen(false)}
          onSaved={notify}
        />
      )}

      {processDialog && (
        <BrandProcessDialog
          key={
            processDialog.mode === "edit"
              ? processDialog.brandProcess.id
              : `add-${processDialog.brandId}`
          }
          state={processDialog}
          onClose={() => setProcessDialog(null)}
          onSaved={notify}
        />
      )}
    </>
  );
}

function ProcessRow({
  process,
  onConfigure,
}: {
  process: BrandProcessRow;
  onConfigure: () => void;
}) {
  const calendar = CALENDAR_META[process.calendarType];
  const understaffed = process.assignees.length < process.minStaff;

  return (
    <div className="rounded-lg border border-line bg-surface p-3.5 transition-colors hover:bg-canvas/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className={cn(
              "mt-0.5 inline-flex h-6 shrink-0 items-center rounded-md px-2 text-[10.5px] font-bold ring-1 ring-inset",
              PROCESS_TINT[process.processCode] ??
                "bg-canvas text-ink-soft ring-line",
            )}
          >
            {process.processCode}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[13px] font-semibold text-ink">
                {process.processName}
              </span>
              <Badge
                variant={CALENDAR_TONE[process.calendarType]}
                className="h-5 px-1.5 text-[10.5px]"
              >
                {calendar.label}
              </Badge>
              {process.calendarType === "CUSTOM" && (
                <span className="text-[10.5px] text-muted">
                  {weekdayMaskLabel(process.customWeekdays)}
                </span>
              )}
              {understaffed && (
                <Badge
                  variant="warning"
                  className="h-5 px-1.5 text-[10px]"
                >
                  Below minimum
                </Badge>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
              <span>
                Min staff{" "}
                <span className="font-medium tabular-nums text-ink-soft">
                  {process.minStaff}
                </span>
              </span>
              <span className="text-line-strong">·</span>
              <span>
                <span className="tabular-nums">{process.assignees.length}</span>{" "}
                assigned
              </span>
              {process.calendarType === "CUSTOM" && (
                <>
                  <span className="text-line-strong">·</span>
                  <span title={calendar.description}>
                    {process.customWeekdays.length} operating days / week
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 text-[11.5px]"
          onClick={onConfigure}
        >
          <Settings2 className="size-3" />
          Configure
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5">
        <span className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Assigned
        </span>
        {process.assignees.length === 0 ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-warning">
            <CircleAlert className="size-3" />
            No one assigned —{" "}
            <Link
              href="/assignments"
              className="font-medium text-accent hover:underline"
            >
              staff this process
            </Link>
          </span>
        ) : (
          <>
            {process.assignees.slice(0, 3).map((assignee) => (
              <span
                key={assignee.id}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas/60 py-0.5 pl-0.5 pr-2 text-[10.5px] text-ink-soft"
              >
                <Avatar
                  name={assignee.name}
                  size="xs"
                  className="size-5 text-[9px]"
                />
                <span className="max-w-[120px] truncate">{assignee.name}</span>
              </span>
            ))}
            {process.assignees.length > 3 && (
              <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] text-muted">
                +{process.assignees.length - 3} more
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
