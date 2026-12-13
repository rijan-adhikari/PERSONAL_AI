import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";
export async function GET() {
  try {
    const r = await db.query("SELECT current_database() AS database, now() AS server_time");
    return NextResponse.json({ status: "ok", database: r.rows[0].database, databaseTime: r.rows[0].server_time, worker: "not_checked" });
  } catch {
    return NextResponse.json({ status: "degraded", database: "unavailable" }, { status: 503 });
  }
}