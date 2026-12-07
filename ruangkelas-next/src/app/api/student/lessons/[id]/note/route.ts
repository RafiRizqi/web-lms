import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { evaluateCourseDrip } from "@/lib/drip";
import { formatNowId } from "@/lib/format";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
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

  try {
    const body = await parseJsonBody(req);
    const note = String(body.note || "");
    await prisma.lessonNote.upsert({
      where: { userId_lessonId: { userId: session.user.id, lessonId } },
      create: { userId: session.user.id, lessonId, note, updatedAt: formatNowId() },
      update: { note, updatedAt: formatNowId() },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }
}
