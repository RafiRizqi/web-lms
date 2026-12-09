import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { assertStudentEnrolled, hasPermission, requireAuth } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id } = await context.params;
  const post = await prisma.discussionPost.findUnique({
    where: { id },
    include: { course: { select: { teacherId: true } } },
  });
  if (!post) return NextResponse.json({ error: "Diskusi tidak ditemukan." }, { status: 404 });

  const isModerator =
    hasPermission(session.user.role, "courses:moderate_all") ||
    (hasPermission(session.user.role, "discussions:moderate_own") && post.course.teacherId === session.user.id);
  if (!isModerator) {
    return NextResponse.json({ error: "Hanya guru kelas atau admin yang dapat memoderasi diskusi." }, { status: 403 });
  }

  try {
    const body = await parseJsonBody(req);
    const data: { isPinned?: boolean; isResolved?: boolean } = {};
    if (typeof body.isPinned === "boolean") data.isPinned = body.isPinned;
    if (typeof body.isResolved === "boolean") data.isResolved = body.isResolved;

    await prisma.discussionPost.update({ where: { id }, data });
    emitRealtimeUpdate("discussion");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id } = await context.params;
  const post = await prisma.discussionPost.findUnique({
    where: { id },
    include: { course: { select: { id: true, teacherId: true } } },
  });
  if (!post) return NextResponse.json({ error: "Diskusi tidak ditemukan." }, { status: 404 });

  const isModerator =
    hasPermission(session.user.role, "courses:moderate_all") ||
    (hasPermission(session.user.role, "discussions:moderate_own") && post.course.teacherId === session.user.id);

  if (!isModerator) {
    if (post.authorId !== session.user.id) {
      return NextResponse.json({ error: "Anda tidak berhak menghapus diskusi ini." }, { status: 403 });
    }
    if (session.user.role === "siswa") {
      const enrolled = await assertStudentEnrolled(session.user.id, post.course.id);
      if (!enrolled.ok) return enrolled.response;
    }
  }

  await prisma.discussionPost.delete({ where: { id } });
  emitRealtimeUpdate("discussion");
  return NextResponse.json({ ok: true });
}
