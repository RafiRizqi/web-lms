import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { assertTeacherOwnsCourse, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("curriculum:manage_own");
  if (!auth.ok) return auth.response;

  const { id: courseId } = await context.params;
  const owned = await assertTeacherOwnsCourse(auth.session.user.id, courseId);
  if (!owned.ok) return owned.response;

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
