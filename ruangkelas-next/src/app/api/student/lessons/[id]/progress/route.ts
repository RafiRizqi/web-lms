import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";

async function handleSaveProgress(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "siswa") return NextResponse.json({ error: "Khusus peran siswa." }, { status: 403 });

  const { id: lessonId } = await context.params;
  const access = await verifyStudentLessonAccess(session.user.id, lessonId);
  if (!access.ok) return access.response;

  try {
    const body = await parseJsonBody(req);
    const existing = await prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: session.user.id, lessonId } },
    });

    const rawStatus = typeof body.status === "string" ? body.status.trim() : undefined;
    const nextStatus =
      rawStatus === "completed"
        ? "completed"
        : rawStatus === "in_progress"
        ? "in_progress"
        : existing?.status === "completed"
        ? "completed"
        : "in_progress";

    let nextVideoSeconds = existing?.lastVideoSeconds ?? 0;
    if (body.lastVideoSeconds !== undefined && body.lastVideoSeconds !== null) {
      const parsed = Math.floor(Number(body.lastVideoSeconds));
      if (Number.isFinite(parsed)) {
        nextVideoSeconds = Math.min(86400, Math.max(0, parsed));
      }
    }

    let nextDurationSecs = existing?.videoDurationSecs ?? null;
    if (body.videoDurationSecs !== undefined && body.videoDurationSecs !== null) {
      const parsedDur = Math.floor(Number(body.videoDurationSecs));
      if (Number.isFinite(parsedDur) && parsedDur > 0) {
        nextDurationSecs = Math.min(86400, parsedDur);
      }
    }

    const nextCompletedAt =
      nextStatus === "completed" ? existing?.completedAt ?? formatNowId() : null;

    const saved = await prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId: session.user.id, lessonId } },
      create: {
        userId: session.user.id,
        courseId: access.lesson.courseId,
        lessonId,
        status: nextStatus,
        lastVideoSeconds: nextVideoSeconds,
        videoDurationSecs: nextDurationSecs,
        completedAt: nextCompletedAt,
      },
      update: {
        status: nextStatus,
        lastVideoSeconds: nextVideoSeconds,
        videoDurationSecs: nextDurationSecs,
        completedAt: nextCompletedAt,
      },
    });

    await prisma.enrollment.update({
      where: { courseId_studentId: { courseId: access.lesson.courseId, studentId: session.user.id } },
      data: { lastLessonId: lessonId },
    });

    const statusChanged = existing?.status !== nextStatus;
    if (statusChanged) {
      emitRealtimeUpdate("progress");
    }

    return NextResponse.json({
      ok: true,
      progress: {
        status: saved.status,
        lastVideoSeconds: saved.lastVideoSeconds,
        videoDurationSecs: saved.videoDurationSecs,
        completedAt: saved.completedAt,
      },
    });
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  return handleSaveProgress(req, context);
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  return handleSaveProgress(req, context);
}
