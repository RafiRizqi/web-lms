import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id } = await context.params;
  const existing = await prisma.assignment.findFirst({
    where: { id, course: { teacherId: session.user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title !== undefined ? body.title : existing.title).trim();
    const description = String(body.description !== undefined ? body.description : existing.description).trim();
    const dueLabel = String(body.dueLabel !== undefined ? body.dueLabel : existing.dueLabel).trim();
    if (!title) return NextResponse.json({ error: "Judul tugas wajib diisi." }, { status: 400 });

    await prisma.assignment.update({
      where: { id },
      data: {
        title,
        description: description || existing.description,
        dueLabel: dueLabel || existing.dueLabel,
      },
    });
    emitRealtimeUpdate("assignment");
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
  const existing = await prisma.assignment.findFirst({
    where: { id, course: { teacherId: session.user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  await prisma.assignment.delete({ where: { id } });
  emitRealtimeUpdate("assignment");
  return NextResponse.json({ ok: true });
}
