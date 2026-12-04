import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Khusus peran admin." }, { status: 403 });

  const { id: courseId } = await context.params;
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const duration = String(body.duration || "").trim() || "30 Menit";
    const summary = String(body.summary || "").trim() || "Ringkasan materi pembelajaran.";
    const contentText = String(body.content || "").trim() || summary;
    const pointsText = String(body.points || "").trim();
    const tip = String(body.tip || "").trim();

    if (!title) return NextResponse.json({ error: "Judul modul wajib diisi." }, { status: 400 });

    const agg = await prisma.module.aggregate({
      where: { courseId },
      _max: { sortOrder: true },
    });
    const nextOrder = (agg._max.sortOrder ?? 0) + 1;
    const modId = `mod-${crypto.randomBytes(5).toString("hex")}`;

    const paragraphs = contentText
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const points = pointsText
      ? pointsText.split(/\n+/).map((s) => s.trim()).filter(Boolean)
      : [summary];

    await prisma.module.create({
      data: {
        id: modId,
        courseId,
        sortOrder: nextOrder,
        title,
        duration,
        summary,
        paragraphsJson: JSON.stringify(paragraphs.length > 0 ? paragraphs : [summary]),
        pointsJson: JSON.stringify(points.length > 0 ? points : [summary]),
        tip: tip || null,
      },
    });

    emitRealtimeUpdate("module");
    return NextResponse.json({ ok: true, id: modId }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
