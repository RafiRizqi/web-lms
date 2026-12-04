import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "siswa") return NextResponse.json({ error: "Khusus peran siswa." }, { status: 403 });

  const { id: moduleId } = await context.params;
  const mod = await prisma.module.findUnique({ where: { id: moduleId }, select: { id: true, courseId: true } });
  if (!mod) return NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 });

  const enrolled = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId: mod.courseId, studentId: session.user.id } },
  });
  if (!enrolled) return NextResponse.json({ error: "Anda tidak terdaftar di kelas ini." }, { status: 403 });

  const existing = await prisma.moduleProgress.findUnique({
    where: { userId_moduleId: { userId: session.user.id, moduleId } },
  });

  let completed = false;
  if (existing) {
    await prisma.moduleProgress.delete({
      where: { userId_moduleId: { userId: session.user.id, moduleId } },
    });
  } else {
    await prisma.moduleProgress.create({
      data: { userId: session.user.id, courseId: mod.courseId, moduleId, completedAt: formatNowId() },
    });
    completed = true;
  }

  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: mod.courseId, studentId: session.user.id } },
    data: { lastModuleId: moduleId },
  });

  emitRealtimeUpdate("progress");
  return NextResponse.json({ ok: true, completed });
}
