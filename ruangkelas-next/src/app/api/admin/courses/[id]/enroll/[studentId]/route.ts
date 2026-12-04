import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; studentId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Khusus peran admin." }, { status: 403 });

  const { id: courseId, studentId } = await context.params;
  const stId = Number(studentId);
  if (!Number.isInteger(stId)) return NextResponse.json({ error: "ID siswa tidak valid." }, { status: 400 });

  await prisma.enrollment
    .delete({ where: { courseId_studentId: { courseId, studentId: stId } } })
    .catch(() => null);
  emitRealtimeUpdate("enrollment");
  return NextResponse.json({ ok: true });
}
