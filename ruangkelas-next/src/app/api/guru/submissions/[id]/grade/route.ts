import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  const { id } = await context.params;
  const sub = await prisma.submission.findFirst({
    where: { id, assignment: { course: { teacherId: session.user.id } } },
  });
  if (!sub) return NextResponse.json({ error: "Pengumpulan tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const score = Number(body.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return NextResponse.json({ error: "Nilai harus berupa angka 0–100." }, { status: 400 });
    }
    await prisma.submission.update({
      where: { id },
      data: {
        score: Math.round(score),
        feedback: String(body.feedback || "").trim(),
        gradedAt: formatNowId(),
      },
    });
    emitRealtimeUpdate("grade");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
