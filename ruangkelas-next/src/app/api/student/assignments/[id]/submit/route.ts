import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "siswa") return NextResponse.json({ error: "Khusus peran siswa." }, { status: 403 });

  const { id: assignmentId } = await context.params;
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
  if (!assignment) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  const enrolled = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId: assignment.courseId, studentId: session.user.id } },
  });
  if (!enrolled) return NextResponse.json({ error: "Anda tidak terdaftar di kelas ini." }, { status: 403 });

  try {
    const body = await parseJsonBody(req);
    const answer = String(body.answer || "").trim();
    if (!answer) return NextResponse.json({ error: "Jawaban tidak boleh kosong." }, { status: 400 });

    const nowStr = formatNowId();
    await prisma.submission.upsert({
      where: { assignmentId_studentId: { assignmentId, studentId: session.user.id } },
      create: {
        id: `sub-${crypto.randomBytes(6).toString("hex")}`,
        assignmentId,
        studentId: session.user.id,
        answer,
        submittedAt: nowStr,
      },
      update: {
        answer,
        submittedAt: nowStr,
        score: null,
        feedback: null,
        gradedAt: null,
      },
    });
    emitRealtimeUpdate("submission");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
