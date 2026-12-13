import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthenticated, ownerId } from "@/lib/auth";
export const runtime = "nodejs";
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!await isAuthenticated()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const r = await db.query("SELECT status, result_payload, error_message FROM ai_jobs WHERE id=$1 AND user_id=$2", [id, ownerId]);
  if (!r.rowCount) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  const row = r.rows[0];
  return NextResponse.json({ status: row.status, answer: row.result_payload?.answer ?? null, error: row.error_message });
}