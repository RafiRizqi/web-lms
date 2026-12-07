import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { normalizeContentType, normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id: moduleId } = await context.params;
  const mod = await prisma.module.findFirst({
    where: { id: moduleId, course: { teacherId: session.user.id } },
  });
  if (!mod) return NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 });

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
    if (contentType !== "markdown" && !mediaUrl) {
      return NextResponse.json({ error: "URL media/tautan wajib diisi untuk tipe konten ini." }, { status: 400 });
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
        mediaUrl: mediaUrl || null,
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
