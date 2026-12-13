import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (typeof body.password !== "string" || !verifyPassword(body.password))
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  await createSession();
  return NextResponse.json({ ok: true });
}