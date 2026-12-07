import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import {
  ASSESSMENT_KIND_META,
  clampPassingGrade,
  normalizeAssessmentKind,
  sanitizeQuestions,
} from "@/lib/assessment";
import { safeJsonParse } from "@/lib/format";
import { assertTeacherOwnsAssignment, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("assignments:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsAssignment(auth.session.user.id, id);
  if (!owned.ok) return owned.response;
  const existing = owned.assignment;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title !== undefined ? body.title : existing.title).trim();
    const description = String(body.description !== undefined ? body.description : existing.description).trim();
    const dueLabel = String(body.dueLabel !== undefined ? body.dueLabel : existing.dueLabel).trim();
    const assessmentKind =
      body.assessmentKind !== undefined
        ? normalizeAssessmentKind(body.assessmentKind)
        : normalizeAssessmentKind(existing.assessmentKind);
    const passingGrade =
      body.passingGrade !== undefined
        ? clampPassingGrade(body.passingGrade, existing.passingGrade)
        : existing.passingGrade;
    const allowedFileTypes =
      body.allowedFileTypes !== undefined
        ? String(body.allowedFileTypes || "").trim() || existing.allowedFileTypes
        : existing.allowedFileTypes;
    const questions =
      body.questions !== undefined
        ? sanitizeQuestions(body.questions, assessmentKind)
        : sanitizeQuestions(safeJsonParse<unknown[]>(existing.questionsJson, []), assessmentKind);

    if (!title) return NextResponse.json({ error: "Judul asesmen wajib diisi." }, { status: 400 });
    if (assessmentKind === "quiz_mc" && questions.length === 0) {
      return NextResponse.json(
        { error: "Kuis pilihan ganda harus memiliki minimal 1 soal dengan minimal 2 pilihan jawaban." },
        { status: 400 }
      );
    }

    await prisma.assignment.update({
      where: { id },
      data: {
        title,
        type: ASSESSMENT_KIND_META[assessmentKind].label,
        assessmentKind,
        passingGrade,
        allowedFileTypes,
        questionsJson: JSON.stringify(questions),
        description: description || existing.description,
        dueLabel: dueLabel || existing.dueLabel,
      },
    });

    if (passingGrade !== existing.passingGrade) {
      const gradedSubs = await prisma.submission.findMany({
        where: { assignmentId: id, score: { not: null } },
        select: { id: true, score: true },
      });
      await Promise.all(
        gradedSubs.map((s) =>
          prisma.submission.update({
            where: { id: s.id },
            data: { isPassed: (s.score ?? 0) >= passingGrade },
          })
        )
      );
    }

    emitRealtimeUpdate("assignment");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("assignments:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsAssignment(auth.session.user.id, id);
  if (!owned.ok) return owned.response;

  await prisma.assignment.delete({ where: { id } });
  emitRealtimeUpdate("assignment");
  return NextResponse.json({ ok: true });
}
