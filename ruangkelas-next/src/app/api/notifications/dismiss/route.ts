import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await parseJsonBody(req);
    const rawKeys = Array.isArray(body.keys) ? body.keys : [];
    const normalized = rawKeys
      .map((k) => (typeof k === "string" ? k.trim() : ""))
      .filter((k) => k.length > 0 && k.length <= 200);
    const uniqueKeys = Array.from(new Set(normalized));

    if (uniqueKeys.length === 0 || uniqueKeys.length > 200) {
      return NextResponse.json({ error: "Daftar kunci notifikasi tidak valid." }, { status: 400 });
    }

    await prisma.$transaction(
      uniqueKeys.map((notifKey) =>
        prisma.notificationDismissal.upsert({
          where: { userId_notifKey: { userId: session.user.id, notifKey } },
          update: {},
          create: { userId: session.user.id, notifKey },
        })
      )
    );

    emitRealtimeUpdate("notifications");
    return NextResponse.json({ ok: true, dismissedCount: uniqueKeys.length });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  await prisma.notificationDismissal.deleteMany({
    where: { userId: session.user.id },
  });

  emitRealtimeUpdate("notifications");
  return NextResponse.json({ ok: true });
}
