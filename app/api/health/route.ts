import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";
export async function GET() {
  try {
    const r = await db.query("SELECT current_database() AS database, now() AS server_time");
    const w = await db.query("SELECT worker_id, model_id, last_seen FROM worker_instances WHERE status='online' AND last_seen > now() - interval '45 seconds' ORDER BY last_seen DESC LIMIT 1");
    const worker = w.rows[0];
    return NextResponse.json({
      status: "ok",
      database: r.rows[0].database,
      databaseTime: r.rows[0].server_time,
      worker: worker ? { status: "online", id: worker.worker_id, model: worker.model_id, lastSeen: worker.last_seen } : { status: "offline" }
    });
  } catch {
    return NextResponse.json({ status: "degraded", database: "unavailable", worker: { status: "unknown" } }, { status: 503 });
  }
}