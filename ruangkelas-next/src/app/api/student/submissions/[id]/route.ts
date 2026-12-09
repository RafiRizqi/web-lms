import { NextResponse } from "next/server";
import type { StudentAnswerEntry } from "@/lib/assessment";
import { safeJsonParse } from "@/lib/format";
import { assertStudentOwnsSubmission, requirePermission } from "@/lib/rbac";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("assignments:submit_own");
  if (!auth.ok) return auth.response;

  const { id: submissionId } = await context.params;
  const owned = await assertStudentOwnsSubmission(auth.session.user.id, submissionId);
  if (!owned.ok) return owned.response;
  const sub = owned.submission;

  const isPassed =
    sub.score !== null ? sub.isPassed ?? sub.score >= sub.assignment.passingGrade : null;

  return NextResponse.json(
    {
      ok: true,
      submission: {
        id: sub.id,
        assignmentId: sub.assignmentId,
        assignmentTitle: sub.assignment.title,
        passingGrade: sub.assignment.passingGrade,
        answer: sub.answer,
        answers: safeJsonParse<StudentAnswerEntry[]>(sub.answersJson, []),
        fileName: sub.fileName,
        fileSize: sub.fileSize,
        hasFile: Boolean(sub.filePath),
        submittedAt: sub.submittedAt,
        score: sub.score,
        isPassed,
        feedback: sub.feedback,
        gradedAt: sub.gradedAt,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
