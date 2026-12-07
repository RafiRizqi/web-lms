export type AssessmentKind = "quiz_mc" | "essay" | "file_upload";

export interface AssessmentQuestion {
  id: string;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  points: number;
}

export interface StudentAnswerEntry {
  questionId: string;
  selectedIndex?: number;
  text?: string;
}

export const ASSESSMENT_KIND_META: Record<
  AssessmentKind,
  { label: string; shortLabel: string; badgeCls: string }
> = {
  quiz_mc: {
    label: "Kuis Pilihan Ganda",
    shortLabel: "Pilihan Ganda",
    badgeCls: "bg-[#e5efe7] text-[#214a38]",
  },
  essay: {
    label: "Kuis Esai",
    shortLabel: "Esai",
    badgeCls: "bg-[#eaecf5] text-[#3f467a]",
  },
  file_upload: {
    label: "Tugas Upload File",
    shortLabel: "Upload File",
    badgeCls: "bg-[#faecd6] text-[#8a541e]",
  },
};

export const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".zip",
  ".txt",
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function normalizeAssessmentKind(val: unknown): AssessmentKind {
  const s = String(val || "").toLowerCase().trim();
  if (s === "quiz_mc" || s === "file_upload") return s;
  return "essay";
}

export function clampPassingGrade(val: unknown, fallback = 75): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, n));
}

export function sanitizeQuestions(
  raw: unknown,
  kind: AssessmentKind
): AssessmentQuestion[] {
  if (!Array.isArray(raw)) return [];
  const result: AssessmentQuestion[] = [];

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (typeof item !== "object" || item === null) continue;
    const obj = item as Record<string, unknown>;
    const prompt = String(obj.prompt || "").trim();
    if (!prompt) continue;

    const id = String(obj.id || `q-${i + 1}`).trim() || `q-${i + 1}`;
    const rawPoints = Math.round(Number(obj.points));
    const points = Number.isFinite(rawPoints) && rawPoints > 0 ? Math.min(1000, rawPoints) : 10;

    if (kind === "quiz_mc") {
      const rawOptions = Array.isArray(obj.options)
        ? obj.options.map((o) => String(o || "").trim()).filter(Boolean)
        : [];
      if (rawOptions.length < 2) continue;
      const rawCorrect = Math.round(Number(obj.correctIndex));
      const correctIndex =
        Number.isFinite(rawCorrect) && rawCorrect >= 0 && rawCorrect < rawOptions.length
          ? rawCorrect
          : 0;
      result.push({
        id,
        prompt,
        options: rawOptions,
        correctIndex,
        points,
      });
    } else if (kind === "essay") {
      result.push({
        id,
        prompt,
        points,
      });
    }
  }

  return result;
}

export function gradeMultipleChoice(
  questions: AssessmentQuestion[],
  answers: StudentAnswerEntry[],
  passingGrade: number
): {
  score: number;
  correctCount: number;
  totalQuestions: number;
  isPassed: boolean;
  feedback: string;
} {
  if (questions.length === 0) {
    return {
      score: 0,
      correctCount: 0,
      totalQuestions: 0,
      isPassed: false,
      feedback: "Tidak ada soal pada kuis ini.",
    };
  }

  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedIndex]));
  let totalPoints = 0;
  let earnedPoints = 0;
  let correctCount = 0;

  for (const q of questions) {
    const pts = q.points > 0 ? q.points : 1;
    totalPoints += pts;
    const selected = answerMap.get(q.id);
    if (typeof selected === "number" && selected === q.correctIndex) {
      earnedPoints += pts;
      correctCount += 1;
    }
  }

  const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const kkm = clampPassingGrade(passingGrade);
  const isPassed = score >= kkm;
  const feedback = isPassed
    ? `Penilaian otomatis: ${correctCount} dari ${questions.length} soal benar. Selamat, Anda lulus passing grade (${kkm}).`
    : `Penilaian otomatis: ${correctCount} dari ${questions.length} soal benar. Nilai ${score} belum mencapai passing grade (${kkm}). Silakan pelajari materi lalu coba kembali.`;

  return {
    score,
    correctCount,
    totalQuestions: questions.length,
    isPassed,
    feedback,
  };
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
