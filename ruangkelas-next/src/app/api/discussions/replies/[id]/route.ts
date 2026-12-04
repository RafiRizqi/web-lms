import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const { id } = await context.params;
  const reply = await prisma.discussionReply.findUnique({
    where: { id },
    include: { post: { include: { course: { select: { teacherId: true } } } } },
  });
  if (!reply) return NextResponse.json({ error: "Balasan tidak ditemukan." }, { status: 404 });

  const canDelete =
    session.user.role === "admin" ||
    reply.authorId === session.user.id ||
    (session.user.role === "guru" && reply.post.course.teacherId === session.user.id);
  if (!canDelete) {
    return NextResponse.json({ error: "Anda tidak berhak menghapus balasan ini." }, { status: 403 });
  }

  await prisma.discussionReply.delete({ where: { id } });
  emitRealtimeUpdate("discussion");
  return NextResponse.json({ ok: true });
}
