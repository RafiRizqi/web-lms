import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertStudentEnrolled, hasPermission, requireAuth } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id } = await context.params;
  const reply = await prisma.discussionReply.findUnique({
    where: { id },
    include: { post: { include: { course: { select: { id: true, teacherId: true } } } } },
  });
  if (!reply) return NextResponse.json({ error: "Balasan tidak ditemukan." }, { status: 404 });

  const isModerator =
    hasPermission(session.user.role, "courses:moderate_all") ||
    (hasPermission(session.user.role, "discussions:moderate_own") && reply.post.course.teacherId === session.user.id);

  if (!isModerator) {
    if (reply.authorId !== session.user.id) {
      return NextResponse.json({ error: "Anda tidak berhak menghapus balasan ini." }, { status: 403 });
    }
    if (session.user.role === "siswa") {
      const enrolled = await assertStudentEnrolled(session.user.id, reply.post.course.id);
      if (!enrolled.ok) return enrolled.response;
    }
  }

  await prisma.discussionReply.delete({ where: { id } });
  emitRealtimeUpdate("discussion");
  return NextResponse.json({ ok: true });
}
