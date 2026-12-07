import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "siswa") return NextResponse.json({ error: "Khusus peran siswa." }, { status: 403 });

  const { id: lessonId } = await context.params;
  const access = await verifyStudentLessonAccess(session.user.id, lessonId);
  if (!access.ok) return access.response;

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
