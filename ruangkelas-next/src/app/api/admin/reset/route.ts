import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, getCurrentSession } from "@/lib/auth";
import { seedCleanDatabase } from "../../../../../prisma/seed";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Hanya admin yang dapat mereset database." }, { status: 403 });
  }

  await seedCleanDatabase(prisma, true);
  emitRealtimeUpdate("reset");
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
