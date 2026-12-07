import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { assertTeacherOwnsModule, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("curriculum:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsModule(auth.session.user.id, id);
  if (!owned.ok) return owned.response;
  const existing = owned.module;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title !== undefined ? body.title : existing.title).trim();
    const description = String(body.description !== undefined ? body.description : existing.description).trim();
    const dripMode = body.dripMode !== undefined ? normalizeDripMode(body.dripMode) : normalizeDripMode(existing.dripMode);
    const unlockAt = body.unlockAt !== undefined ? parseUnlockAt(body.unlockAt) : existing.unlockAt;
    const requirePrevious =
      body.requirePrevious !== undefined
        ? Boolean(body.requirePrevious)
        : dripMode === "prerequisite" || dripMode === "both";

    if (!title) return NextResponse.json({ error: "Judul modul wajib diisi." }, { status: 400 });

    await prisma.module.update({
      where: { id },
      data: {
        title,
        description,
        dripMode,
        unlockAt,
        requirePrevious: dripMode === "prerequisite" || dripMode === "both" ? true : requirePrevious,
      },
    });
    emitRealtimeUpdate("module");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("curriculum:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsModule(auth.session.user.id, id);
  if (!owned.ok) return owned.response;

  await prisma.module.delete({ where: { id } });
  emitRealtimeUpdate("module");
  return NextResponse.json({ ok: true });
}
