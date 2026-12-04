import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const { id: postId } = await context.params;
  const post = await prisma.discussionPost.findUnique({
    where: { id: postId },
    include: { course: { select: { id: true, teacherId: true } } },
  });
  if (!post) return NextResponse.json({ error: "Diskusi tidak ditemukan." }, { status: 404 });

  let allowed = session.user.role === "admin" || (session.user.role === "guru" && post.course.teacherId === session.user.id);
  if (!allowed && session.user.role === "siswa") {
    const enr = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId: post.course.id, studentId: session.user.id } },
    });
    allowed = Boolean(enr);
  }
  if (!allowed) return NextResponse.json({ error: "Anda tidak memiliki akses ke kelas ini." }, { status: 403 });

  try {
    const body = await parseJsonBody(req);
    const content = String(body.content || "").trim();
    if (!content) return NextResponse.json({ error: "Balasan tidak boleh kosong." }, { status: 400 });

    const id = `rep-${crypto.randomBytes(5).toString("hex")}`;
    await prisma.discussionReply.create({
      data: {
        id,
        postId,
        authorId: session.user.id,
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
