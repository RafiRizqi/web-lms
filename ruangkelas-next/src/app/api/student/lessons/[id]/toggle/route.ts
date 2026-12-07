import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { evaluateCourseDrip } from "@/lib/drip";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "siswa") return NextResponse.json({ error: "Khusus peran siswa." }, { status: 403 });

  const { id: lessonId } = await context.params;
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true, courseId: true } });
  if (!lesson) return NextResponse.json({ error: "Pelajaran tidak ditemukan." }, { status: 404 });

  const enrolled = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId: lesson.courseId, studentId: session.user.id } },
  });
  if (!enrolled) return NextResponse.json({ error: "Anda tidak terdaftar di kelas ini." }, { status: 403 });

  // Server-side Drip Content lock enforcement
  const [courseModules, progressRows] = await Promise.all([
    prisma.module.findMany({
      where: { courseId: lesson.courseId },
      orderBy: { sortOrder: "asc" },
      include: { lessons: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.lessonProgress.findMany({
      where: { userId: session.user.id, courseId: lesson.courseId },
      select: { lessonId: true },
    }),
  ]);
  const drip = evaluateCourseDrip(
    courseModules,
    progressRows.map((p) => p.lessonId)
  );
  const status = drip.lessonStatus.get(lessonId);
  if (status?.isLocked) {
    return NextResponse.json(
      { error: status.lockReasons[0] ?? "Pelajaran ini belum terbuka (drip content)." },
      { status: 403 }
    );
  }

  const existing = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
  });

  let completed = false;
  if (existing) {
    await prisma.lessonProgress.delete({
      where: { userId_lessonId: { userId: session.user.id, lessonId } },
    });
  } else {
    await prisma.lessonProgress.create({
      data: { userId: session.user.id, courseId: lesson.courseId, lessonId, completedAt: formatNowId() },
    });
    completed = true;
  }

  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: lesson.courseId, studentId: session.user.id } },
    data: { lastLessonId: lessonId },
  });

  emitRealtimeUpdate("progress");
  return NextResponse.json({ ok: true, completed });
}
