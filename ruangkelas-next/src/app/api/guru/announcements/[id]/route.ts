import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id } = await context.params;
  const annId = Number(id);
  if (!Number.isInteger(annId)) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const existing = await prisma.announcement.findFirst({
    where: { id: annId, course: { teacherId: session.user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });

  await prisma.announcement.delete({ where: { id: annId } });
  emitRealtimeUpdate("announcement");
  return NextResponse.json({ ok: true });
}
