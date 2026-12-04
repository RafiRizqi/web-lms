import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id } = await context.params;
  const existing = await prisma.schedule.findFirst({
    where: { id, course: { teacherId: session.user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });

  await prisma.schedule.delete({ where: { id } });
  emitRealtimeUpdate("schedule");
  return NextResponse.json({ ok: true });
}
