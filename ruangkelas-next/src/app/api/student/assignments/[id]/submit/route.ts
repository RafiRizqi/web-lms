import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  gradeMultipleChoice,
  MAX_UPLOAD_BYTES,
  normalizeAssessmentKind,
  sanitizeQuestions,
  type StudentAnswerEntry,
} from "@/lib/assessment";
import { formatNowId, safeJsonParse } from "@/lib/format";
import { assertStudentEnrolled, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { SAFE_MIME_BY_EXT, validateUploadedFileSignature } from "@/lib/security";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "submissions");

function parseAllowedExtensions(allowedCsv: string): Set<string> {
  const custom = allowedCsv
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.startsWith("."));
  const valid = custom.filter((ext) => ALLOWED_UPLOAD_EXTENSIONS.has(ext));
  return valid.length > 0 ? new Set(valid) : ALLOWED_UPLOAD_EXTENSIONS;
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("assignments:submit_own");
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id: assignmentId } = await context.params;
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
  if (!assignment) return NextResponse.json({ error: "Asesmen tidak ditemukan." }, { status: 404 });

  const enrollmentCheck = await assertStudentEnrolled(session.user.id, assignment.courseId);
  if (!enrollmentCheck.ok) return enrollmentCheck.response;

  const kind = normalizeAssessmentKind(assignment.assessmentKind);
  const contentType = req.headers.get("content-type") || "";
  const nowStr = formatNowId();

  try {
    // 1. Multipart upload flow (Tugas Upload File)
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const rawFile = form.get("file");
      const note = String(form.get("answer") || form.get("note") || "").trim();

      const existing = await prisma.submission.findUnique({
        where: { assignmentId_studentId: { assignmentId, studentId: session.user.id } },
      });

      if (!(rawFile instanceof File) || rawFile.size === 0) {
        if (existing?.filePath) {
          await prisma.submission.update({
            where: { id: existing.id },
            data: {
              answer: note || existing.answer,
              submittedAt: nowStr,
              score: null,
              isPassed: null,
              feedback: null,
              gradedAt: null,
            },
          });
          emitRealtimeUpdate("submission");
          return NextResponse.json({ ok: true });
        }
        return NextResponse.json({ error: "Pilih file tugas yang akan diunggah." }, { status: 400 });
      }

      if (rawFile.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: "Ukuran file maksimal 10 MB." }, { status: 400 });
      }

      const originalName = path.basename(rawFile.name || "tugas").replace(/[^\w.\- ()]/g, "_");
      const ext = path.extname(originalName).toLowerCase();
      const allowedSet = parseAllowedExtensions(assignment.allowedFileTypes);
      if (!ext || !allowedSet.has(ext)) {
        return NextResponse.json(
          { error: `Format file "${ext || "tidak dikenal"}" tidak diizinkan. Format valid: ${Array.from(allowedSet).join(", ")}` },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await rawFile.arrayBuffer());
      if (!validateUploadedFileSignature(buffer, ext)) {
        return NextResponse.json(
          { error: "Isi file tidak valid atau tidak sesuai dengan ekstensi yang diizinkan." },
          { status: 400 }
        );
      }

      const safeMime = SAFE_MIME_BY_EXT[ext] ?? "application/octet-stream";
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      const storedName = `${assignmentId}-${session.user.id}-${crypto.randomBytes(6).toString("hex")}${ext}`;
      await fs.writeFile(path.join(UPLOAD_DIR, storedName), buffer);

      if (existing?.filePath) {
        await fs.unlink(path.join(UPLOAD_DIR, path.basename(existing.filePath))).catch(() => {});
      }

      await prisma.submission.upsert({
        where: { assignmentId_studentId: { assignmentId, studentId: session.user.id } },
        create: {
          id: `sub-${crypto.randomBytes(6).toString("hex")}`,
          assignmentId,
          studentId: session.user.id,
          answer: note || `Mengunggah file: ${originalName}`,
          answersJson: "[]",
          fileName: originalName,
          filePath: storedName,
          fileMime: safeMime,
          fileSize: rawFile.size,
          submittedAt: nowStr,
        },
        update: {
          answer: note || `Mengunggah file: ${originalName}`,
          answersJson: "[]",
          fileName: originalName,
          filePath: storedName,
          fileMime: safeMime,
          fileSize: rawFile.size,
          submittedAt: nowStr,
          score: null,
          isPassed: null,
          feedback: null,
          gradedAt: null,
        },
      });

      emitRealtimeUpdate("submission");
      return NextResponse.json({ ok: true, fileName: originalName });
    }

    // 2. JSON submission flow (Kuis Pilihan Ganda / Esai / Note update on file_upload)
    const body = await parseJsonBody(req);
    const questions = sanitizeQuestions(safeJsonParse<unknown[]>(assignment.questionsJson, []), kind);

    if (kind === "quiz_mc") {
      if (questions.length === 0) {
        return NextResponse.json({ error: "Kuis belum memiliki soal." }, { status: 400 });
      }
      const rawAnswers = Array.isArray(body.answers) ? body.answers : [];
      const parsedAnswers: StudentAnswerEntry[] = rawAnswers
        .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
        .map((item) => ({
          questionId: String(item.questionId || ""),
          selectedIndex: typeof item.selectedIndex === "number" ? item.selectedIndex : undefined,
        }));

      const answerMap = new Map(parsedAnswers.map((a) => [a.questionId, a.selectedIndex]));
      for (const q of questions) {
        const idx = answerMap.get(q.id);
        if (typeof idx !== "number" || idx < 0 || idx >= (q.options?.length ?? 0)) {
          return NextResponse.json({ error: "Harap jawab seluruh soal pilihan ganda sebelum mengirim." }, { status: 400 });
        }
      }

      const graded = gradeMultipleChoice(questions, parsedAnswers, assignment.passingGrade);
      const summaryLines = questions.map((q, idx) => {
        const chosen = answerMap.get(q.id) ?? 0;
        const chosenLabel = String.fromCharCode(65 + chosen);
        const chosenText = q.options?.[chosen] ?? "";
        const isCorrect = chosen === q.correctIndex;
        return `${idx + 1}. ${chosenLabel}. ${chosenText} (${isCorrect ? "Benar" : "Salah"})`;
      });

      await prisma.submission.upsert({
        where: { assignmentId_studentId: { assignmentId, studentId: session.user.id } },
        create: {
          id: `sub-${crypto.randomBytes(6).toString("hex")}`,
          assignmentId,
          studentId: session.user.id,
          answer: summaryLines.join("\n"),
          answersJson: JSON.stringify(parsedAnswers),
          submittedAt: nowStr,
          score: graded.score,
          isPassed: graded.isPassed,
          feedback: graded.feedback,
          gradedAt: nowStr,
        },
        update: {
          answer: summaryLines.join("\n"),
          answersJson: JSON.stringify(parsedAnswers),
          submittedAt: nowStr,
          score: graded.score,
          isPassed: graded.isPassed,
          feedback: graded.feedback,
          gradedAt: nowStr,
        },
      });

      emitRealtimeUpdate("submission");
      return NextResponse.json({
        ok: true,
        autoGraded: true,
        score: graded.score,
        isPassed: graded.isPassed,
        passingGrade: assignment.passingGrade,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
      });
    }

    if (kind === "file_upload") {
      const existing = await prisma.submission.findUnique({
        where: { assignmentId_studentId: { assignmentId, studentId: session.user.id } },
      });
      if (!existing?.filePath) {
        return NextResponse.json({ error: "Harap unggah file tugas terlebih dahulu." }, { status: 400 });
      }
      const note = String(body.answer || "").trim() || existing.answer;
      await prisma.submission.update({
        where: { id: existing.id },
        data: {
          answer: note,
          submittedAt: nowStr,
          score: null,
          isPassed: null,
          feedback: null,
          gradedAt: null,
        },
      });
      emitRealtimeUpdate("submission");
      return NextResponse.json({ ok: true });
    }

    // Essay flow
    let answerText = String(body.answer || "").trim();
    let essayAnswers: StudentAnswerEntry[] = [];
    if (questions.length > 0 && Array.isArray(body.answers)) {
      essayAnswers = body.answers
        .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
        .map((item) => ({
          questionId: String(item.questionId || ""),
          text: String(item.text || "").trim(),
        }));
      const ansMap = new Map(essayAnswers.map((a) => [a.questionId, a.text ?? ""]));
      const missing = questions.some((q) => !(ansMap.get(q.id) || "").trim());
      if (missing) {
        return NextResponse.json({ error: "Harap isi jawaban untuk setiap pertanyaan esai." }, { status: 400 });
      }
      answerText = questions
        .map((q, idx) => `${idx + 1}. ${q.prompt}\nJawaban: ${ansMap.get(q.id)}`)
        .join("\n\n");
    }

    if (!answerText) return NextResponse.json({ error: "Jawaban tidak boleh kosong." }, { status: 400 });

    await prisma.submission.upsert({
      where: { assignmentId_studentId: { assignmentId, studentId: session.user.id } },
      create: {
        id: `sub-${crypto.randomBytes(6).toString("hex")}`,
        assignmentId,
        studentId: session.user.id,
        answer: answerText,
        answersJson: JSON.stringify(essayAnswers),
        submittedAt: nowStr,
      },
      update: {
        answer: answerText,
        answersJson: JSON.stringify(essayAnswers),
        submittedAt: nowStr,
        score: null,
        isPassed: null,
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
