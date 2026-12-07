import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("progress:track_own");
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id: lessonId } = await context.params;
  const access = await verifyStudentLessonAccess(session.user.id, lessonId);
  if (!access.ok) return access.response;

  const existing = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    select: { status: true },
  });

  if (!existing) {
    await prisma.lessonProgress.create({
      data: {
        userId: session.user.id,
        courseId: access.lesson.courseId,
        lessonId,
        status: "in_progress",
        lastVideoSeconds: 0,
        completedAt: null,
      },
    });
    emitRealtimeUpdate("progress");
  }

  await prisma.enrollment.update({
    where: { courseId_studentId: { courseId: access.lesson.courseId, studentId: session.user.id } },
    data: { lastLessonId: lessonId },
  });

  return NextResponse.json({ ok: true, status: existing?.status ?? "in_progress" });
}
