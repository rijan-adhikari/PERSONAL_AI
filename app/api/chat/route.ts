import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthenticated, ownerId } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!await isAuthenticated()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 12000) return NextResponse.json({ error: "Message must be 1–12,000 characters." }, { status: 400 });
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO app_users (id, auth_provider, display_name) VALUES ($1, 'local-password', 'Owner') ON CONFLICT (id) DO NOTHING", [ownerId]);
    const conversation = await client.query(
      "INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING id",
      [ownerId, message.slice(0, 70)]
    );
    const conversationId = conversation.rows[0].id;
    await client.query("INSERT INTO messages (conversation_id, role, content) VALUES ($1, 'user', $2)", [conversationId, message]);
    const job = await client.query(
      "INSERT INTO ai_jobs (user_id, conversation_id, job_type, request_payload) VALUES ($1, $2, 'chat', $3::jsonb) RETURNING id",
      [ownerId, conversationId, JSON.stringify({ message })]
    );
    await client.query("COMMIT");
    return NextResponse.json({ jobId: job.rows[0].id, conversationId, status: "queued" });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("chat enqueue failed", e);
    return NextResponse.json({ error: "Could not queue message." }, { status: 500 });
  } finally { client.release(); }
}