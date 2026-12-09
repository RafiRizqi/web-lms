import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { normalizeContentType, normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { safeJsonParse } from "@/lib/format";
import { assertTeacherOwnsLesson, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { validateSafeMediaUrl } from "@/lib/security";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("curriculum:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsLesson(auth.session.user.id, id);
  if (!owned.ok) return owned.response;
  const existing = owned.lesson;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title !== undefined ? body.title : existing.title).trim();
    const duration = String(body.duration !== undefined ? body.duration : existing.duration).trim() || "15 Menit";
    const summary = String(body.summary !== undefined ? body.summary : existing.summary).trim();
    const contentType =
      body.contentType !== undefined ? normalizeContentType(body.contentType) : normalizeContentType(existing.contentType);
    const contentBody =
      body.contentBody !== undefined ? String(body.contentBody || "").trim() : existing.contentBody;
    const mediaUrl =
      body.mediaUrl !== undefined ? String(body.mediaUrl || "").trim() : existing.mediaUrl ?? "";
    const pointsText = body.points !== undefined ? String(body.points || "").trim() : null;
    const tip = body.tip !== undefined ? String(body.tip || "").trim() : existing.tip;
    const dripMode = body.dripMode !== undefined ? normalizeDripMode(body.dripMode) : normalizeDripMode(existing.dripMode);
    const unlockAt = body.unlockAt !== undefined ? parseUnlockAt(body.unlockAt) : existing.unlockAt;
    const requirePrevious =
      body.requirePrevious !== undefined
        ? Boolean(body.requirePrevious)
        : dripMode === "prerequisite" || dripMode === "both";

    if (!title) return NextResponse.json({ error: "Judul pelajaran wajib diisi." }, { status: 400 });
    let validatedMediaUrl: string | null = null;
    if (contentType !== "markdown" || mediaUrl) {
      const urlCheck = validateSafeMediaUrl(mediaUrl, contentType);
      if (!urlCheck.ok) {
        return NextResponse.json({ error: urlCheck.error }, { status: 400 });
      }
      validatedMediaUrl = urlCheck.url;
    }

    const points =
      pointsText !== null
        ? pointsText.split(/\n+/).map((s) => s.trim()).filter(Boolean)
        : safeJsonParse<string[]>(existing.pointsJson, []);

    await prisma.lesson.update({
      where: { id },
      data: {
        title,
        duration,
        summary,
        contentType,
        contentBody,
        mediaUrl: validatedMediaUrl,
        pointsJson: JSON.stringify(points),
        tip: tip || null,
        dripMode,
        unlockAt,
        requirePrevious: dripMode === "prerequisite" || dripMode === "both" ? true : requirePrevious,
      },
    });
    emitRealtimeUpdate("lesson");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("curriculum:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsLesson(auth.session.user.id, id);
  if (!owned.ok) return owned.response;

  await prisma.lesson.delete({ where: { id } });
  emitRealtimeUpdate("lesson");
  return NextResponse.json({ ok: true });
}
