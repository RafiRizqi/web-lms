import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { assertTeacherOwnsSubmission, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("submissions:grade_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsSubmission(auth.session.user.id, id);
  if (!owned.ok) return owned.response;
  const sub = owned.submission;

  const enrolled = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId: sub.assignment.courseId, studentId: sub.studentId } },
    select: { courseId: true },
  });
  if (!enrolled) {
    return NextResponse.json(
      { error: "Siswa pengumpul tidak terdaftar di kelas ini." },
      { status: 403 }
    );
  }

  try {
    const body = await parseJsonBody(req);
    const score = Number(body.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return NextResponse.json({ error: "Nilai harus berupa angka 0–100." }, { status: 400 });
    }
    const roundedScore = Math.round(score);
    const isPassed = roundedScore >= sub.assignment.passingGrade;
    const feedback = String(body.feedback || "").trim().slice(0, 2000);

    await prisma.submission.update({
      where: { id },
      data: {
        score: roundedScore,
        isPassed,
        feedback,
        gradedAt: formatNowId(),
      },
    });
    emitRealtimeUpdate("grade");
    return NextResponse.json({ ok: true, score: roundedScore, isPassed });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
