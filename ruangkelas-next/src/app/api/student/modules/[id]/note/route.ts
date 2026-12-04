import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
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

  try {
    const body = await parseJsonBody(req);
    const note = String(body.note || "");
    await prisma.lessonNote.upsert({
      where: { userId_moduleId: { userId: session.user.id, moduleId } },
      create: { userId: session.user.id, moduleId, note, updatedAt: formatNowId() },
      update: { note, updatedAt: formatNowId() },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }
}
