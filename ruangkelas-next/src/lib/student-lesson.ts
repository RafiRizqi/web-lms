import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { evaluateCourseDrip } from "@/lib/drip";

export async function verifyStudentLessonAccess(
  userId: number,
  lessonId: string
): Promise<
  | { ok: true; lesson: { id: string; courseId: string } }
  | { ok: false; response: NextResponse }
> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, courseId: true },
  });
  if (!lesson) {
    return { ok: false, response: NextResponse.json({ error: "Pelajaran tidak ditemukan." }, { status: 404 }) };
  }

  const enrolled = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId: lesson.courseId, studentId: userId } },
  });
  if (!enrolled) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Anda tidak terdaftar di kelas ini." }, { status: 403 }),
    };
  }

  const [courseModules, completedRows] = await Promise.all([
    prisma.module.findMany({
      where: { courseId: lesson.courseId },
      orderBy: { sortOrder: "asc" },
      include: { lessons: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.lessonProgress.findMany({
      where: { userId, courseId: lesson.courseId, status: "completed" },
      select: { lessonId: true },
    }),
  ]);

  const drip = evaluateCourseDrip(
    courseModules,
    completedRows.map((p) => p.lessonId)
  );
  const status = drip.lessonStatus.get(lessonId);
  if (status?.isLocked) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: status.lockReasons[0] ?? "Pelajaran ini belum terbuka (drip content)." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, lesson };
}
