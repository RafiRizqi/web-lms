import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeContentType } from "@/lib/drip";
import { safeJsonParse } from "@/lib/format";
import { resolveProtectedMediaForUser } from "@/lib/media-protection";
import { requirePermission } from "@/lib/rbac";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("progress:track_own");
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id: lessonId } = await context.params;
  const access = await verifyStudentLessonAccess(session.user.id, lessonId);
  if (!access.ok) return access.response;

  const [lesson, progress, note] = await Promise.all([
    prisma.lesson.findUnique({ where: { id: lessonId } }),
    prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: session.user.id, lessonId } },
    }),
    prisma.lessonNote.findUnique({
      where: { userId_lessonId: { userId: session.user.id, lessonId } },
    }),
  ]);

  if (!lesson) {
    return NextResponse.json({ error: "Pelajaran tidak ditemukan." }, { status: 404 });
  }

  const contentType = normalizeContentType(lesson.contentType);
  const { playbackUrl, protection } = resolveProtectedMediaForUser({
    userId: session.user.id,
    lessonId: lesson.id,
    contentType,
    rawMediaUrl: lesson.mediaUrl,
  });

  return NextResponse.json(
    {
      ok: true,
      lesson: {
        id: lesson.id,
        moduleId: lesson.moduleId,
        courseId: lesson.courseId,
        title: lesson.title,
        duration: lesson.duration,
        summary: lesson.summary,
        contentType,
        contentBody: lesson.contentBody,
        mediaUrl: playbackUrl,
        mediaProtection: protection,
        points: safeJsonParse<string[]>(lesson.pointsJson, []),
        tip: lesson.tip,
      },
      progress: progress
        ? {
            status: progress.status,
            lastVideoSeconds: progress.lastVideoSeconds,
            videoDurationSecs: progress.videoDurationSecs,
            completedAt: progress.completedAt,
          }
        : null,
      note: note?.note ?? "",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
