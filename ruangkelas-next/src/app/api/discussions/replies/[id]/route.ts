import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id } = await context.params;
  const reply = await prisma.discussionReply.findUnique({
    where: { id },
    include: { post: { include: { course: { select: { teacherId: true } } } } },
  });
  if (!reply) return NextResponse.json({ error: "Balasan tidak ditemukan." }, { status: 404 });

  const canDelete =
    hasPermission(session.user.role, "courses:moderate_all") ||
    reply.authorId === session.user.id ||
    (hasPermission(session.user.role, "discussions:moderate_own") && reply.post.course.teacherId === session.user.id);
  if (!canDelete) {
    return NextResponse.json({ error: "Anda tidak berhak menghapus balasan ini." }, { status: 403 });
  }

  await prisma.discussionReply.delete({ where: { id } });
  emitRealtimeUpdate("discussion");
  return NextResponse.json({ ok: true });
}
