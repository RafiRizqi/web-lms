import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

async function canAccessCourse(userId: number, role: string, courseId: string): Promise<boolean> {
  if (role === "admin") return true;
  if (role === "guru") {
    const cls = await prisma.course.findFirst({ where: { id: courseId, teacherId: userId }, select: { id: true } });
    return Boolean(cls);
  }
  const enr = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId, studentId: userId } },
  });
  return Boolean(enr);
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const { id: courseId } = await context.params;
  const allowed = await canAccessCourse(session.user.id, session.user.role, courseId);
  if (!allowed) return NextResponse.json({ error: "Anda tidak memiliki akses ke kelas ini." }, { status: 403 });

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    if (!title) return NextResponse.json({ error: "Judul topik diskusi wajib diisi." }, { status: 400 });
    if (!content) return NextResponse.json({ error: "Isi diskusi tidak boleh kosong." }, { status: 400 });

    const id = `dsc-${crypto.randomBytes(5).toString("hex")}`;
    await prisma.discussionPost.create({
      data: {
        id,
        courseId,
        authorId: session.user.id,
        title,
        content,
        createdAt: formatNowId(),
      },
    });
    emitRealtimeUpdate("discussion");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
