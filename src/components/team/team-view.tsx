"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  UserX,
  X,
} from "lucide-react";
import type { EmployeeRow, PodRow } from "@/lib/data";
import { setEmployeeActive } from "@/lib/actions";
import { WEEKDAYS } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  Table,
  TableEmpty,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { EmployeeDialog } from "./employee-dialog";
import { PodDialog } from "./pod-dialog";

export interface TeamCounts {
  employees: number;
  pods: number;
  brands: number;
  processes: number;
}

type Notice = { tone: "success" | "error"; message: string };

export function TeamView({
  pods,
  employees,
  counts,
}: {
  pods: PodRow[];
  employees: EmployeeRow[];
  counts: TeamCounts;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [podFilter, setPodFilter] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [employeeDialog, setEmployeeDialog] = useState<{
    employee?: EmployeeRow;
  } | null>(null);
  const [podDialog, setPodDialog] = useState<PodRow | null>(null);
  const [pending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const membersByPod = useMemo(() => {
    const map = new Map<string, EmployeeRow[]>();
    for (const pod of pods) map.set(pod.id, []);
    for (const employee of employees) {
      const list = map.get(employee.podId);
      if (list) list.push(employee);
    }
    return map;
  }, [employees, pods]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return employees.filter((employee) => {
      if (podFilter && employee.podId !== podFilter) return false;
      if (!needle) return true;
      return (
        employee.name.toLowerCase().includes(needle) ||
        employee.email.toLowerCase().includes(needle)
      );
    });
  }, [employees, podFilter, query]);

  const activeCount = employees.filter((employee) => employee.active).length;
  const inactiveCount = employees.length - activeCount;

  function notify(saved: string) {
    setNotice({ tone: "success", message: saved });
    setEmployeeDialog(null);
    setPodDialog(null);
    router.refresh();
  }

  function toggleActive(employee: EmployeeRow) {
    setNotice(null);
    setPendingId(employee.id);
    startTransition(async () => {
      const result = await setEmployeeActive(employee.id, !employee.active);
      if (result.ok) {
        setNotice({
          tone: "success",
          message: `${employee.name} ${
            employee.active ? "was deactivated" : "was reactivated"
          }.`,
        });
        router.refresh();
      } else {
        setNotice({ tone: "error", message: result.error });
      }
      setPendingId(null);
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Organisation"
        title="Team & pods"
        description={`${counts.employees} active people across ${counts.pods} pods, covering ${counts.brands} brands and ${counts.processes} processes. Each person's off pattern and weekly cap feeds the scheduler.`}
        actions={
          <Button size="sm" onClick={() => setEmployeeDialog({})}>
            <UserPlus className="size-3.5" />
            Add employee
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
            className="focus-ring -mr-1 grid size-6 shrink-0 place-items-center rounded-md opacity-70 transition-colors hover:bg-black/[0.04] hover:opacity-100"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Pods
        </h2>
        <span className="text-[11px] text-muted">
          {pods.length} squads · {activeCount} active people
        </span>
      </div>

      {pods.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersRound />}
            title="No pods yet"
            description="Pods group people for scheduling and pod-lead ownership. Seed data or create a pod from the database to get started."
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {pods.map((pod) => (
            <PodCard
              key={pod.id}
              pod={pod}
              onEdit={() => setPodDialog(pod)}
            />
          ))}
        </div>
      )}

      <Card className="mt-4 overflow-hidden">
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <CardTitle>Employees</CardTitle>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {filtered.length} of {employees.length} people shown
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <div className="relative min-w-[180px] flex-1 sm:w-[220px] sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name or email…"
                aria-label="Search employees by name or email"
                className="h-8 pl-8 text-[12.5px]"
              />
            </div>
            <div className="w-[150px]">
              <Select
                value={podFilter}
                onChange={(event) => setPodFilter(event.target.value)}
                aria-label="Filter employees by pod"
                className="h-8 text-[12.5px]"
              >
                <option value="">All pods</option>
                {pods.map((pod) => (
                  <option key={pod.id} value={pod.id}>
                    {pod.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardHeader>

        {employees.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title="No employees yet"
            description="Add the first person to a pod. Once they exist, you can assign them to brand-processes and include them in rosters."
            action={
              <Button size="sm" onClick={() => setEmployeeDialog({})}>
                <UserPlus className="size-3.5" />
                Add employee
              </Button>
            }
          />
        ) : (
          <>
            <div className="border-t border-line">
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH className="min-w-[220px] pl-5">Employee</TH>
                    <TH>Pod</TH>
                    <TH>Role</TH>
                    <TH>Weekly off</TH>
                    <TH className="text-right">Max days</TH>
                    <TH>Status</TH>
                    <TH className="pr-5 text-right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {filtered.length === 0 ? (
                    <TableEmpty colSpan={7}>
                      <div className="flex flex-col items-center gap-2">
                        <span>No employees match these filters.</span>
                        <button
                          type="button"
                          onClick={() => {
                            setQuery("");
                            setPodFilter("");
                          }}
                          className="text-[12px] font-medium text-accent hover:underline"
                        >
                          Clear filters
                        </button>
                      </div>
                    </TableEmpty>
                  ) : (
                    filtered.map((employee) => {
                      const isPending = pending && pendingId === employee.id;
                      return (
                        <TR key={employee.id}>
                          <TD className="pl-5">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={employee.name} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-[12.5px] font-medium text-ink">
                                    {employee.name}
                                  </span>
                                  {employee.isPodLead && (
                                    <Badge
                                      variant="accent"
                                      className="h-4 px-1 text-[9.5px]"
                                    >
                                      Lead
                                    </Badge>
                                  )}
                                </div>
                                <div className="max-w-[220px] truncate text-[10.5px] text-muted">
                                  {employee.email}
                                </div>
                              </div>
                            </div>
                          </TD>
                          <TD>
                            <span className="text-[12px] text-ink-soft">
                              {employee.podName}
                            </span>
                          </TD>
                          <TD>
                            <span className="text-[12px] text-muted">
                              {employee.role}
                            </span>
                          </TD>
                          <TD>
                            <div className="flex flex-wrap items-center gap-1">
                              {employee.preferredOffWeekdays.length === 0 ? (
                                <span className="text-[11px] text-muted">
                                  None set
                                </span>
                              ) : (
                                employee.preferredOffWeekdays.map((day) => (
                                  <Badge
                                    key={day}
                                    variant="neutral"
                                    className="h-5 px-1.5 text-[10px]"
                                  >
                                    {WEEKDAYS[day]}
                                  </Badge>
                                ))
                              )}
                            </div>
                            <span className="mt-1 block text-[9.5px] font-medium uppercase tracking-[0.07em] text-muted">
                              {employee.offPattern === "fixed"
                                ? "Fixed"
                                : "Rotating"}
                            </span>
                          </TD>
                          <TD className="text-right">
                            <span className="text-[12.5px] tabular-nums text-ink-soft">
                              {employee.maxDaysPerWeek}
                            </span>
                          </TD>
                          <TD>
                            <Badge
                              variant={employee.active ? "success" : "neutral"}
                              dot
                              className="h-5 px-1.5 text-[10.5px]"
                            >
                              {employee.active ? "Active" : "Inactive"}
                            </Badge>
                          </TD>
                          <TD className="pr-5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-[11.5px]"
                                onClick={() =>
                                  setEmployeeDialog({ employee })
                                }
                                disabled={pending}
                              >
                                <Pencil className="size-3" />
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={cn(
                                  "h-7 px-2 text-[11.5px]",
                                  employee.active
                                    ? "text-danger hover:bg-danger-soft hover:text-danger"
                                    : "text-success hover:bg-success-soft hover:text-success",
                                )}
                                onClick={() => toggleActive(employee)}
                                disabled={pending}
                                aria-label={
                                  employee.active
                                    ? `Deactivate ${employee.name}`
                                    : `Reactivate ${employee.name}`
                                }
                              >
                                {isPending ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : employee.active ? (
                                  <UserX className="size-3" />
                                ) : (
                                  <UserCheck className="size-3" />
                                )}
                                {employee.active ? "Deactivate" : "Reactivate"}
                              </Button>
                            </div>
                          </TD>
                        </TR>
                      );
                    })
                  )}
                </TBody>
              </Table>
            </div>
            <CardFooter className="text-[11.5px] text-muted">
              <span>
                Showing{" "}
                <span className="font-medium tabular-nums text-ink-soft">
                  {filtered.length}
                </span>{" "}
                of{" "}
                <span className="font-medium tabular-nums text-ink-soft">
                  {employees.length}
                </span>{" "}
                employees
              </span>
              <span className="tabular-nums">
                {activeCount} active · {inactiveCount} inactive
              </span>
            </CardFooter>
          </>
        )}
      </Card>

      {employeeDialog && (
        <EmployeeDialog
          key={employeeDialog.employee?.id ?? "new-employee"}
          employee={employeeDialog.employee}
          pods={pods}
          onClose={() => setEmployeeDialog(null)}
          onSaved={notify}
        />
      )}

      {podDialog && (
        <PodDialog
          key={podDialog.id}
          pod={podDialog}
          members={membersByPod.get(podDialog.id) ?? []}
          onClose={() => setPodDialog(null)}
          onSaved={notify}
        />
      )}
    </>
  );
}

function PodCard({ pod, onEdit }: { pod: PodRow; onEdit: () => void }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong/70">
      <div className="flex items-start justify-between gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-canvas text-muted ring-1 ring-line">
          <UsersRound className="size-4" />
        </span>
        <button
          type="button"
          onClick={onEdit}
          className="focus-ring -mr-1 inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          <Pencil className="size-3" />
          Edit
        </button>
      </div>

      <div className="mt-3 truncate text-[13px] font-semibold text-ink">
        {pod.name}
      </div>

      <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
        {pod.podLeadName ? (
          <Avatar name={pod.podLeadName} size="xs" />
        ) : (
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-canvas text-muted ring-1 ring-line">
            <UsersRound className="size-3" />
          </span>
        )}
        <span className="truncate text-[11.5px] text-muted">
          {pod.podLeadName ?? "No pod lead"}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-2.5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
          Members
        </span>
        <span className="text-[12.5px] font-semibold tabular-nums text-ink">
          {pod.memberCount}
        </span>
      </div>
    </div>
  );
}
