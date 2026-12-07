import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { normalizeDripMode, parseUnlockAt } from "@/lib/drip";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id } = await context.params;
  const existing = await prisma.module.findFirst({
    where: { id, course: { teacherId: session.user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 });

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
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id } = await context.params;
  const existing = await prisma.module.findFirst({
    where: { id, course: { teacherId: session.user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 });

  await prisma.module.delete({ where: { id } });
  emitRealtimeUpdate("module");
  return NextResponse.json({ ok: true });
}
