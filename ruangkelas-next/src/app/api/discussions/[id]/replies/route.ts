import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { assertCanAccessCourse, requireAuth } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id: postId } = await context.params;
  const post = await prisma.discussionPost.findUnique({
    where: { id: postId },
    include: { course: { select: { id: true } } },
  });
  if (!post) return NextResponse.json({ error: "Diskusi tidak ditemukan." }, { status: 404 });

  const access = await assertCanAccessCourse(session.user, post.course.id);
  if (!access.ok) return access.response;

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
