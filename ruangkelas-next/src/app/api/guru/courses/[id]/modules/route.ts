import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id: courseId } = await context.params;
  const course = await prisma.course.findFirst({ where: { id: courseId, teacherId: session.user.id } });
  if (!course) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const dripMode = normalizeDripMode(body.dripMode);
    const unlockAt = parseUnlockAt(body.unlockAt);
    const requirePrevious = Boolean(body.requirePrevious);

    if (!title) return NextResponse.json({ error: "Judul modul wajib diisi." }, { status: 400 });

    const agg = await prisma.module.aggregate({ where: { courseId }, _max: { sortOrder: true } });
    const nextOrder = (agg._max.sortOrder ?? 0) + 1;
    const modId = `mod-${crypto.randomBytes(5).toString("hex")}`;

    await prisma.module.create({
      data: {
        id: modId,
        courseId,
        sortOrder: nextOrder,
        title,
        description,
        dripMode,
        unlockAt,
        requirePrevious: dripMode === "prerequisite" || dripMode === "both" ? true : requirePrevious,
      },
    });
    emitRealtimeUpdate("module");
    return NextResponse.json({ ok: true, id: modId }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
