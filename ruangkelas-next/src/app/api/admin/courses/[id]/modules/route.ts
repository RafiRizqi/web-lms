import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("courses:moderate_all");
  if (!auth.ok) return auth.response;

  const { id: courseId } = await context.params;
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const dripMode = normalizeDripMode(body.dripMode);
    const unlockAt = parseUnlockAt(body.unlockAt);
    const requirePrevious = Boolean(body.requirePrevious);

    if (!title) return NextResponse.json({ error: "Judul modul wajib diisi." }, { status: 400 });

    const agg = await prisma.module.aggregate({
      where: { courseId },
      _max: { sortOrder: true },
    });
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
