import { NextResponse } from "next/server";
import { getDatasetCounts } from "@/lib/data";
import { ensureDemoData } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDemoData();
    const counts = getDatasetCounts();
    return NextResponse.json({ ok: true, counts });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
