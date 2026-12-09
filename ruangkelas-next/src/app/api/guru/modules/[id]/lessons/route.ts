import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { normalizeContentType, normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { assertTeacherOwnsModule, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { validateSafeMediaUrl } from "@/lib/security";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("curriculum:manage_own");
  if (!auth.ok) return auth.response;

  const { id: moduleId } = await context.params;
  const owned = await assertTeacherOwnsModule(auth.session.user.id, moduleId);
  if (!owned.ok) return owned.response;
  const mod = owned.module;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const duration = String(body.duration || "").trim() || "15 Menit";
    const summary = String(body.summary || "").trim() || "Ringkasan pelajaran.";
    const contentType = normalizeContentType(body.contentType);
    const contentBody = String(body.contentBody || "").trim();
    const mediaUrl = String(body.mediaUrl || "").trim();
    const pointsText = String(body.points || "").trim();
    const tip = String(body.tip || "").trim();
    const dripMode = normalizeDripMode(body.dripMode);
    const unlockAt = parseUnlockAt(body.unlockAt);
    const requirePrevious = Boolean(body.requirePrevious);

    if (!title) return NextResponse.json({ error: "Judul pelajaran wajib diisi." }, { status: 400 });
    let validatedMediaUrl: string | null = null;
    if (contentType !== "markdown" || mediaUrl) {
      const urlCheck = validateSafeMediaUrl(mediaUrl, contentType);
      if (!urlCheck.ok) {
        return NextResponse.json({ error: urlCheck.error }, { status: 400 });
      }
      validatedMediaUrl = urlCheck.url;
    }

    const agg = await prisma.lesson.aggregate({ where: { moduleId }, _max: { sortOrder: true } });
    const nextOrder = (agg._max.sortOrder ?? 0) + 1;
    const lessonId = `ls-${crypto.randomBytes(5).toString("hex")}`;
    const points = pointsText
      ? pointsText.split(/\n+/).map((s) => s.trim()).filter(Boolean)
      : [];

    await prisma.lesson.create({
      data: {
        id: lessonId,
        moduleId,
        courseId: mod.courseId,
        sortOrder: nextOrder,
        title,
        duration,
        summary,
        contentType,
        contentBody: contentBody || summary,
        mediaUrl: validatedMediaUrl,
        pointsJson: JSON.stringify(points),
        tip: tip || null,
        dripMode,
        unlockAt,
        requirePrevious: dripMode === "prerequisite" || dripMode === "both" ? true : requirePrevious,
      },
    });

    emitRealtimeUpdate("lesson");
    return NextResponse.json({ ok: true, id: lessonId }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
