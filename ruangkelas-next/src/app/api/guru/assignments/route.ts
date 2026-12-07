import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import {
  ASSESSMENT_KIND_META,
  clampPassingGrade,
  normalizeAssessmentKind,
  sanitizeQuestions,
} from "@/lib/assessment";
import { formatNowId } from "@/lib/format";
import { assertTeacherOwnsCourse, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const auth = await requirePermission("assignments:manage_own");
  if (!auth.ok) return auth.response;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const courseId = String(body.courseId || "").trim();
    const dueLabel = String(body.dueLabel || "").trim() || "Rabu · 23.59 WIB";
    const assessmentKind = normalizeAssessmentKind(body.assessmentKind);
    const passingGrade = clampPassingGrade(body.passingGrade, 75);
    const allowedFileTypes =
      String(body.allowedFileTypes || "").trim() || ".pdf,.docx,.pptx,.png,.jpg,.zip";
    const questions = sanitizeQuestions(body.questions, assessmentKind);
    const description =
      String(body.description || "").trim() || "Kerjakan asesmen ini dan kumpulkan sebelum tenggat waktu.";

    if (!title) return NextResponse.json({ error: "Judul asesmen wajib diisi." }, { status: 400 });
    if (assessmentKind === "quiz_mc" && questions.length === 0) {
      return NextResponse.json(
        { error: "Kuis pilihan ganda harus memiliki minimal 1 soal dengan minimal 2 pilihan jawaban." },
        { status: 400 }
      );
    }

    const owned = await assertTeacherOwnsCourse(auth.session.user.id, courseId);
    if (!owned.ok) return owned.response;
    const cls = owned.course;

    const id = `asmt-${crypto.randomBytes(5).toString("hex")}`;
    await prisma.assignment.create({
      data: {
        id,
        courseId: cls.id,
        title,
        type: ASSESSMENT_KIND_META[assessmentKind].label,
        assessmentKind,
        passingGrade,
        questionsJson: JSON.stringify(questions),
        allowedFileTypes,
        description,
        dueLabel,
        createdBy: auth.session.user.id,
        createdAt: formatNowId(),
      },
    });
    emitRealtimeUpdate("assignment");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
