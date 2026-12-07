import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "siswa") return NextResponse.json({ error: "Khusus peran siswa." }, { status: 403 });

  const { id: lessonId } = await context.params;
  const access = await verifyStudentLessonAccess(session.user.id, lessonId);
  if (!access.ok) return access.response;

  const existing = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
  });

  const isCurrentlyCompleted = existing?.status === "completed";
  const nextStatus = isCurrentlyCompleted ? "in_progress" : "completed";
  const completed = nextStatus === "completed";

  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    create: {
      userId: session.user.id,
      courseId: access.lesson.courseId,
      lessonId,
      status: nextStatus,
      lastVideoSeconds: 0,
      completedAt: completed ? formatNowId() : null,
    },
    update: {
      status: nextStatus,
      completedAt: completed ? formatNowId() : null,
    },
  });

  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: access.lesson.courseId, studentId: session.user.id } },
    data: { lastLessonId: lessonId },
  });

  emitRealtimeUpdate("progress");
  return NextResponse.json({ ok: true, completed, status: nextStatus });
}
