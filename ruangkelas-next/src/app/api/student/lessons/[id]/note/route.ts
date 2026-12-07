import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { requirePermission } from "@/lib/rbac";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("progress:track_own");
  if (!auth.ok) return auth.response;
  const session = auth.session;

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
