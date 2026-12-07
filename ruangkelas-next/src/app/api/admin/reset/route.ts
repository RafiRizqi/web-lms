import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { seedCleanDatabase } from "../../../../../prisma/seed";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const auth = await requirePermission("web:manage");
  if (!auth.ok) return auth.response;

  await seedCleanDatabase(prisma, true);
  emitRealtimeUpdate("reset");
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
