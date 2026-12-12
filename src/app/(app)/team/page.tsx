import { TeamView } from "@/components/team/team-view";
import { getDatasetCounts, listEmployees, listPods } from "@/lib/data";

export const dynamic = "force-dynamic";

export default function TeamPage() {
  const pods = listPods();
  const employees = listEmployees();
  const counts = getDatasetCounts();

  return (
    <TeamView
      pods={pods}
      employees={employees}
      counts={{
        employees: counts.employees,
        pods: counts.pods,
        brands: counts.brands,
        processes: counts.processes,
      }}
    />
  );
}
