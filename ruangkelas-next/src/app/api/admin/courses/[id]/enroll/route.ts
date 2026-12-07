import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Khusus peran admin." }, { status: 403 });

  const { id: courseId } = await context.params;
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const studentId = Number(body.studentId);
    const student = await prisma.user.findFirst({ where: { id: studentId, role: "siswa" } });
    if (!student) return NextResponse.json({ error: "Pilih siswa yang valid." }, { status: 400 });

    const firstLesson = await prisma.lesson.findFirst({
      where: { courseId },
      orderBy: [{ module: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      select: { id: true },
    });

    await prisma.enrollment.upsert({
      where: { courseId_studentId: { courseId, studentId } },
      create: { courseId, studentId, lastLessonId: firstLesson?.id ?? null },
      update: {},
    });
    emitRealtimeUpdate("enrollment");
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
