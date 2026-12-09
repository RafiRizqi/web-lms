import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidRole } from "@/lib/rbac-policy";
import { MAX_JSON_BODY_BYTES, MAX_PASSWORD_LENGTH, stripDangerousKeys } from "@/lib/security";
import type { AuthUser, Role } from "@/types/lms";

export const SESSION_COOKIE_NAME = "rk_session";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

// Constant-time dummy hash for unknown login emails to prevent user enumeration
export const DUMMY_PASSWORD_HASH = `00112233445566778899aabbccddeeff:${crypto
  .scryptSync("dummy-constant-time-probe", "00112233445566778899aabbccddeeff", 64)
  .toString("hex")}`;

// Bounded in-memory login rate limiter (max 10 failures per 5 minutes per IP / email)
const loginAttempts = new Map<string, { count: number; firstAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const MAX_RATE_LIMIT_ENTRIES = 5000;

function getRateLimitKeys(ip: string, email?: string): string[] {
  const keys = [`ip:${ip || "local"}`];
  const normalizedEmail = email?.trim().toLowerCase();
  if (normalizedEmail) {
    keys.push(`email:${normalizedEmail}`);
  }
  return keys;
}

function pruneRateLimitStore(now: number): void {
  if (loginAttempts.size < MAX_RATE_LIMIT_ENTRIES) return;
  for (const [k, rec] of loginAttempts.entries()) {
    if (now - rec.firstAt > LOGIN_WINDOW_MS) {
      loginAttempts.delete(k);
    }
  }
  while (loginAttempts.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = loginAttempts.keys().next().value;
    if (!oldestKey) break;
    loginAttempts.delete(oldestKey);
  }
}

export function hashPassword(password: string): string {
  if (!password || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("PASSWORD_LENGTH_INVALID");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || password.length > MAX_PASSWORD_LENGTH) return false;
  const parts = String(storedHash || "").split(":");
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex || hex.length !== 128) return false;
  try {
    const expected = Buffer.from(hex, "hex");
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function isLoginRateLimited(ip: string, email?: string): boolean {
  const now = Date.now();
  for (const key of getRateLimitKeys(ip, email)) {
    const rec = loginAttempts.get(key);
    if (!rec) continue;
    if (now - rec.firstAt > LOGIN_WINDOW_MS) {
      loginAttempts.delete(key);
      continue;
    }
    if (rec.count >= LOGIN_MAX_FAILURES) {
      return true;
    }
  }
  return false;
}

export function recordLoginFailure(ip: string, email?: string): void {
  const now = Date.now();
  pruneRateLimitStore(now);
  for (const key of getRateLimitKeys(ip, email)) {
    const rec = loginAttempts.get(key);
    if (!rec || now - rec.firstAt > LOGIN_WINDOW_MS) {
      loginAttempts.set(key, { count: 1, firstAt: now });
    } else {
      rec.count += 1;
    }
  }
}

export function clearLoginFailures(ip: string, email?: string): void {
  for (const key of getRateLimitKeys(ip, email)) {
    loginAttempts.delete(key);
  }
}

export interface SessionContext {
  user: AuthUser;
  token: string;
}

export async function getCurrentSession(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token || !/^[0-9a-f]{64}$/i.test(token)) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session) return null;
  if (Number(session.expiresAt) < Date.now()) {
    await prisma.session.delete({ where: { token } }).catch(() => {});
    return null;
  }
  if (!isValidRole(session.user.role)) return null;

  return {
    token,
    user: {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role as Role,
      name: session.user.name,
      fullName: session.user.fullName,
      title: session.user.title,
    },
  };
}

export async function createSession(userId: number): Promise<string> {
  await prisma.session.deleteMany({
    where: { expiresAt: { lt: BigInt(Date.now()) } },
  });

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = BigInt(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.session.create({
    data: { token, userId, expiresAt },
  });

  return token;
}

function isHttpsRequest(req?: Request): boolean {
  if (!req) return false;
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export function attachSessionCookie(res: NextResponse, token: string, req?: Request): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse, req?: Request): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 0,
  });
}

export async function parseJsonBody(req: Request): Promise<Record<string, unknown>> {
  const lenHeader = req.headers.get("content-length");
  if (lenHeader) {
    const contentLen = Number(lenHeader);
    if (Number.isFinite(contentLen) && contentLen > MAX_JSON_BODY_BYTES) {
      throw new Error("PAYLOAD_TOO_LARGE");
    }
  }

  const raw = await req.text();
  if (!raw) return {};
  if (Buffer.byteLength(raw, "utf8") > MAX_JSON_BODY_BYTES) {
    throw new Error("PAYLOAD_TOO_LARGE");
  }

  const parsed = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("INVALID_JSON_OBJECT");
  }
  return stripDangerousKeys(parsed) as Record<string, unknown>;
}
