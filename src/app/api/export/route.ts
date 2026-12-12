import { NextResponse } from "next/server";
import { listBrandProcesses, listEmployees, listPods } from "@/lib/data";
import { getRosterView } from "@/lib/roster-service";
import { ensureDemoData } from "@/lib/bootstrap";
import { monthOfToday, WEEKDAYS, weekdayOf } from "@/lib/dates";
import { ENTRY_STATUS_META } from "@/lib/constants";

function escape(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const month = url.searchParams.get("month") ?? monthOfToday();

  await ensureDemoData();

  const view = getRosterView(month);
  if (!view) {
    return NextResponse.json({ error: `No roster for ${month}` }, { status: 404 });
  }

  const employees = new Map(listEmployees().map((e) => [e.id, e]));
  const pods = new Map(listPods().map((p) => [p.id, p]));
  const bps = new Map(listBrandProcesses().map((bp) => [bp.id, bp]));

  const rows: string[] = [
    ["Date", "Weekday", "Employee", "Email", "Pod", "Status", "Brand", "Process", "Locked"]
      .map(escape)
      .join(","),
  ];

  for (const entry of [...view.entries].sort(
    (a, b) => a.date.localeCompare(b.date) || a.employeeId.localeCompare(b.employeeId),
  )) {
    const emp = employees.get(entry.employeeId);
    const bp = entry.brandProcessId ? bps.get(entry.brandProcessId) : null;
    rows.push(
      [
        entry.date,
        WEEKDAYS[weekdayOf(entry.date)],
        emp?.name ?? entry.employeeId,
        emp?.email ?? "",
        emp ? pods.get(emp.podId)?.name ?? "" : "",
        ENTRY_STATUS_META[entry.status].label,
        bp?.brandName ?? "",
        bp?.processCode ?? "",
        entry.locked ? "yes" : "no",
      ]
        .map(escape)
        .join(","),
    );
  }

  const csv = `\uFEFF${rows.join("\r\n")}`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="roster-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
