import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "dr_ai_session";
const OWNER_ID = "b5a2d44c-9f20-4b5e-8a20-6b2c49d7c801";

function signature(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not configured");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function verifyPassword(candidate: string) {
  const expected = process.env.APP_PASSWORD;
  if (!expected || candidate.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(candidate), Buffer.from(expected));
}

export async function createSession() {
  const value = String(Date.now());
  const jar = await cookies();
  jar.set(COOKIE, value + "." + signature(value), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 14,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function isAuthenticated() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return false;
  const [value, sig] = token.split(".");
  if (!value || !sig || Date.now() - Number(value) > 14 * 86400_000) return false;
  const expected = signature(value);
  if (sig.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export const ownerId = OWNER_ID;
