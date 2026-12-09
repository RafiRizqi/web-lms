import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeContentType } from "@/lib/drip";
import { resolveProtectedMediaForUser } from "@/lib/media-protection";
import { requireAuth, verifyRoleLessonMediaAccess } from "@/lib/rbac";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id: lessonId } = await context.params;
  const access = await verifyRoleLessonMediaAccess(session.user, lessonId);
  if (!access.ok) return access.response;

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, contentType: true, mediaUrl: true },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Pelajaran tidak ditemukan." }, { status: 404 });
  }

  const contentType = normalizeContentType(lesson.contentType);
  const { playbackUrl, protection } = resolveProtectedMediaForUser({
    userId: session.user.id,
    lessonId: lesson.id,
    contentType,
    rawMediaUrl: lesson.mediaUrl,
  });

  return NextResponse.json(
    {
      ok: true,
      mediaUrl: playbackUrl,
      mediaProtection: protection,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
