import { AssignmentsView } from "@/components/assignments/assignments-view";
import {
  listAssignments,
  listBrandProcesses,
  listEmployees,
  listPods,
} from "@/lib/data";

export const dynamic = "force-dynamic";

export default function AssignmentsPage() {
  const brandProcesses = listBrandProcesses();
  const employees = listEmployees();
  const pods = listPods();
  const assignments = listAssignments();

  return (
    <AssignmentsView
      brandProcesses={brandProcesses}
      employees={employees}
      pods={pods}
      assignments={assignments}
    />
  );
}
