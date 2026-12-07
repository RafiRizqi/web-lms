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

  const { id: courseId } = await context.params;
  const access = await assertCanAccessCourse(session.user, courseId);
  if (!access.ok) return access.response;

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
