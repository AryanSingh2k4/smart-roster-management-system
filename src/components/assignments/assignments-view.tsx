"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  AssignmentCell,
  BrandProcessRow,
  EmployeeRow,
  PodRow,
} from "@/lib/data";
import { toggleAssignment } from "@/lib/actions";
import { PageHeader } from "@/components/shared/page-header";
import { AssignmentDetail } from "./assignment-detail";
import { ProcessList } from "./process-list";

function assignmentsByProcess(
  assignments: AssignmentCell[],
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const assignment of assignments) {
    const list = map[assignment.brandProcessId] ?? [];
    if (!list.includes(assignment.employeeId)) list.push(assignment.employeeId);
    map[assignment.brandProcessId] = list;
  }
  return map;
}

export function AssignmentsView({
  brandProcesses,
  employees,
  pods,
  assignments,
}: {
  brandProcesses: BrandProcessRow[];
  employees: EmployeeRow[];
  pods: PodRow[];
  assignments: AssignmentCell[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(brandProcesses[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [assigneeMap, setAssigneeMap] = useState<Record<string, string[]>>(
    () => assignmentsByProcess(assignments),
  );
  const [error, setError] = useState<string | null>(null);
  const [pendingEmployeeId, setPendingEmployeeId] = useState<string | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  const assignmentSignature = useMemo(
    () =>
      assignments
        .map((assignment) => `${assignment.brandProcessId}:${assignment.employeeId}`)
        .sort()
        .join("|"),
    [assignments],
  );
  const signatureRef = useRef(assignmentSignature);

  useEffect(() => {
    if (signatureRef.current === assignmentSignature) return;
    signatureRef.current = assignmentSignature;
    setAssigneeMap(assignmentsByProcess(assignments));
  }, [assignmentSignature, assignments]);

  const processCodes = useMemo(
    () =>
      Array.from(new Set(brandProcesses.map((process) => process.processCode))).sort(),
    [brandProcesses],
  );

  const filteredProcesses = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return brandProcesses.filter((process) => {
      if (processFilter && process.processCode !== processFilter) return false;
      if (!needle) return true;
      return (
        process.brandName.toLowerCase().includes(needle) ||
        process.processName.toLowerCase().includes(needle) ||
        process.processCode.toLowerCase().includes(needle) ||
        `${process.brandName} ${process.processCode}`
          .toLowerCase()
          .includes(needle)
      );
    });
  }, [brandProcesses, processFilter, query]);

  const counts = useMemo(() => {
    const next: Record<string, number> = {};
    for (const process of brandProcesses) {
      next[process.id] = assigneeMap[process.id]?.length ?? 0;
    }
    return next;
  }, [assigneeMap, brandProcesses]);

  const selected =
    brandProcesses.find((process) => process.id === selectedId) ??
    brandProcesses[0] ??
    null;
  const assignedIds = selected ? assigneeMap[selected.id] ?? [] : [];

  function toggle(employeeId: string) {
    if (!selected || pending) return;
    const brandProcessId = selected.id;
    const previous = assigneeMap[brandProcessId] ?? [];
    const isAssigned = previous.includes(employeeId);
    const next = isAssigned
      ? previous.filter((id) => id !== employeeId)
      : [...previous, employeeId];

    setError(null);
    setPendingEmployeeId(employeeId);
    setAssigneeMap((current) => ({ ...current, [brandProcessId]: next }));

    startTransition(async () => {
      const result = await toggleAssignment(employeeId, brandProcessId);
      if (result.ok) {
        router.refresh();
      } else {
        setAssigneeMap((current) => ({ ...current, [brandProcessId]: previous }));
        setError(result.error);
      }
      setPendingEmployeeId(null);
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Resource allocation"
        title="Assignments"
        description={`${brandProcesses.length} brand-processes and ${assignments.length} cover links. Assign people to the processes they can work — one working day covers every process they hold within the same brand.`}
      />

      <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
        <ProcessList
          brandProcesses={filteredProcesses}
          totalCount={brandProcesses.length}
          counts={counts}
          selectedId={selected?.id ?? ""}
          onSelect={(id) => {
            setSelectedId(id);
            setError(null);
          }}
          query={query}
          onQueryChange={setQuery}
          processFilter={processFilter}
          onProcessFilterChange={setProcessFilter}
          processCodes={processCodes}
        />

        <AssignmentDetail
          key={selected?.id ?? "none"}
          brandProcess={selected}
          employees={employees}
          pods={pods}
          assignedIds={assignedIds}
          pendingEmployeeId={pendingEmployeeId}
          pending={pending}
          error={error}
          onToggle={toggle}
        />
      </div>
    </>
  );
}
