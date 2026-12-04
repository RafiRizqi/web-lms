import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { getCategoryVisuals } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Khusus peran admin." }, { status: 403 });

  const { id } = await context.params;
  const existing = await prisma.course.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title !== undefined ? body.title : existing.title).trim();
    const teacherId = Number(body.teacherId || existing.teacherId);
    const duration = String(body.duration !== undefined ? body.duration : existing.duration).trim() || "2 Jam";
    const description =
      String(body.description !== undefined ? body.description : existing.description).trim() ||
      existing.description;
    const vis = getCategoryVisuals(String(body.category || existing.category));

    if (!title) return NextResponse.json({ error: "Judul kelas wajib diisi." }, { status: 400 });
    const teacher = await prisma.user.findFirst({ where: { id: teacherId, role: "guru" } });
    if (!teacher) return NextResponse.json({ error: "Pilih pengajar (guru) yang valid." }, { status: 400 });

    await prisma.course.update({
      where: { id },
      data: {
        title,
        category: vis.category,
        coverBg: vis.coverBg,
        catColor: vis.catColor,
        motifDesktop: vis.motifDesktop,
        motifMobile: vis.motifMobile,
        icon: vis.icon,
        duration,
        description,
        teacherId,
      },
    });
    emitRealtimeUpdate("course");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Khusus peran admin." }, { status: 403 });

  const { id } = await context.params;
  await prisma.course.delete({ where: { id } }).catch(() => null);
  emitRealtimeUpdate("course");
  return NextResponse.json({ ok: true });
}
