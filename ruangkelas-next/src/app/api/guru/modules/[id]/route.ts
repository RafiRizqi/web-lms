import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { safeJsonParse } from "@/lib/format";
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
    const duration = String(body.duration !== undefined ? body.duration : existing.duration).trim() || "30 Menit";
    const summary =
      String(body.summary !== undefined ? body.summary : existing.summary).trim() ||
      "Ringkasan materi pembelajaran.";
    const contentText = body.content !== undefined ? String(body.content || "").trim() : "";
    const pointsText = body.points !== undefined ? String(body.points || "").trim() : null;
    const tip = body.tip !== undefined ? String(body.tip || "").trim() : existing.tip;

    if (!title) return NextResponse.json({ error: "Judul modul wajib diisi." }, { status: 400 });

    const paragraphs = contentText
      ? contentText.split(/\n+/).map((s) => s.trim()).filter(Boolean)
      : safeJsonParse<string[]>(existing.paragraphsJson, [summary]);
    const points =
      pointsText !== null
        ? pointsText.split(/\n+/).map((s) => s.trim()).filter(Boolean)
        : safeJsonParse<string[]>(existing.pointsJson, [summary]);

    await prisma.module.update({
      where: { id },
      data: {
        title,
        duration,
        summary,
        paragraphsJson: JSON.stringify(paragraphs.length > 0 ? paragraphs : [summary]),
        pointsJson: JSON.stringify(points.length > 0 ? points : [summary]),
        tip: tip || null,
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
