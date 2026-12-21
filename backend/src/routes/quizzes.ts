import { Router } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { createUploader, saveUploadedFile } from '../middleware/upload.js';
import { removeStoredFileIfUnreferenced } from '../utils/filesCleanup.js';
import { parseCsvRows } from '../utils/csv.js';
import { asyncHandler } from '../utils/errors.js';
import { createNotifications, getClassStudentIds } from '../utils/notify.js';
import { emitToClass } from '../utils/realtime.js';

export const quizzesRouter = Router();

const quizImageUpload = createUploader('quizzes');

quizzesRouter.use(authenticate);

export interface QuizOption {
  key: string;
  text: string;
}

interface QuizRow {
  id: number;
  class_id: number;
  session_id: number | null;
  title: string;
  description: string;
  duration_minutes: number;
  max_attempts: number;
  shuffle_questions: number;
  shuffle_options: number;
  show_result_mode: 'immediate' | 'after_close';
  opens_at: string | null;
  closes_at: string | null;
  is_published: number;
  created_by: number;
  created_at: string;
}

interface QuestionRow {
  id: number;
  quiz_id: number;
  order_index: number;
  type: 'mcq' | 'essay';
  prompt: string;
  image_path: string | null;
  image_name: string | null;
  options_json: string;
  correct_option: string | null;
  points: number;
  explanation: string;
}

interface AttemptRow {
  id: number;
  quiz_id: number;
  student_id: number;
  attempt_number: number;
  status: 'in_progress' | 'submitted' | 'graded';
  question_order_json: string;
  option_order_json: string;
  started_at: string;
  expires_at: string | null;
  submitted_at: string | null;
  earned_points: number;
  max_points: number;
  total_score: number | null;
  needs_manual_grading: number;
  graded_by: number | null;
  graded_at: string | null;
}

function parseOptions(optionsJson: string | null | undefined): QuizOption[] {
  if (!optionsJson) return [];
  try {
    const parsed = JSON.parse(optionsJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is QuizOption => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        key: String(item.key || '').trim().toUpperCase(),
        text: String(item.text || '').trim(),
      }))
      .filter((item) => item.key && item.text);
  } catch {
    return [];
  }
}

function shuffleArray<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

async function finalizeAttempt(attemptId: number): Promise<AttemptRow | undefined> {
  const attempt = await queryOne<AttemptRow>(
    'SELECT * FROM quiz_attempts WHERE id = ?',
    attemptId,
  );
  if (!attempt || attempt.status !== 'in_progress') {
    return attempt;
  }

  const questions = await queryAll<QuestionRow>(
    'SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC, id ASC',
    attempt.quiz_id,
  );
  const existingAnswers = await queryAll<{
    id: number;
    question_id: number;
    selected_option: string | null;
    essay_text: string;
  }>('SELECT id, question_id, selected_option, essay_text FROM quiz_answers WHERE attempt_id = ?', attemptId);
  const answerByQid = new Map(existingAnswers.map((a) => [Number(a.question_id), a]));

  let earnedPoints = 0;
  let maxPoints = 0;
  let hasEssay = false;
  const nowIso = new Date().toISOString();

  await runTransaction(async () => {
    for (const q of questions) {
      const qPoints = Number(q.points) || 0;
      maxPoints += qPoints;
      const ans = answerByQid.get(Number(q.id));

      if (q.type === 'mcq') {
        const selected = ans?.selected_option ? ans.selected_option.trim().toUpperCase() : null;
        const correct = q.correct_option ? q.correct_option.trim().toUpperCase() : null;
        const isCorrect = Boolean(selected && correct && selected === correct);
        const awarded = isCorrect ? qPoints : 0;
        earnedPoints += awarded;

        await execute(
          `INSERT INTO quiz_answers (attempt_id, question_id, selected_option, essay_text, is_correct, points_awarded, feedback)
           VALUES (?, ?, ?, '', ?, ?, '')
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET
             is_correct = excluded.is_correct,
             points_awarded = excluded.points_awarded`,
          attemptId,
          q.id,
          selected,
          isCorrect ? 1 : 0,
          awarded,
        );
      } else {
        hasEssay = true;
        if (!ans) {
          await execute(
            `INSERT INTO quiz_answers (attempt_id, question_id, selected_option, essay_text, is_correct, points_awarded, feedback)
             VALUES (?, ?, NULL, '', NULL, NULL, '')
             ON CONFLICT(attempt_id, question_id) DO NOTHING`,
            attemptId,
            q.id,
          );
        }
      }
    }

    const totalScore = maxPoints > 0 ? round1((earnedPoints / maxPoints) * 100) : 0;
    const status = hasEssay ? 'submitted' : 'graded';
    const needsManual = hasEssay ? 1 : 0;

    await execute(
      `UPDATE quiz_attempts
       SET status = ?,
           submitted_at = ?,
           earned_points = ?,
           max_points = ?,
           total_score = ?,
           needs_manual_grading = ?,
           graded_at = ?
       WHERE id = ?`,
      status,
      nowIso,
      round1(earnedPoints),
      round1(maxPoints),
      totalScore,
      needsManual,
      hasEssay ? null : nowIso,
      attemptId,
    );
  });

  return queryOne<AttemptRow>('SELECT * FROM quiz_attempts WHERE id = ?', attemptId);
}

async function autoFinalizeExpiredAttempts(quizId?: number, studentId?: number): Promise<void> {
  const nowIso = new Date().toISOString();
  const where: string[] = ["status = 'in_progress'", 'expires_at IS NOT NULL', 'expires_at < ?'];
  const params: (string | number)[] = [nowIso];

  if (quizId !== undefined) {
    where.push('quiz_id = ?');
    params.push(quizId);
  }
  if (studentId !== undefined) {
    where.push('student_id = ?');
    params.push(studentId);
  }

  const expired = await queryAll<{ id: number }>(
    `SELECT id FROM quiz_attempts WHERE ${where.join(' AND ')}`,
    ...params,
  );
  for (const row of expired) {
    await finalizeAttempt(row.id);
  }
}

async function saveDraftAnswers(
  attemptId: number,
  quizId: number,
  rawAnswers: unknown,
): Promise<void> {
  if (!Array.isArray(rawAnswers) || rawAnswers.length === 0) return;

  const validQuestions = await queryAll<{ id: number; type: 'mcq' | 'essay' }>(
    'SELECT id, type FROM quiz_questions WHERE quiz_id = ?',
    quizId,
  );
  const qMap = new Map(validQuestions.map((q) => [Number(q.id), q.type]));

  await runTransaction(async () => {
    for (const item of rawAnswers) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const qid = Number(obj.questionId);
      const qType = qMap.get(qid);
      if (!qType) continue;

      if (qType === 'mcq') {
        const rawOpt =
          typeof obj.selectedOption === 'string' && obj.selectedOption.trim()
            ? obj.selectedOption.trim().toUpperCase().slice(0, 2)
            : null;
        await execute(
          `INSERT INTO quiz_answers (attempt_id, question_id, selected_option, essay_text)
           VALUES (?, ?, ?, '')
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET
             selected_option = excluded.selected_option`,
          attemptId,
          qid,
          rawOpt,
        );
      } else {
        const essayText =
          typeof obj.essayText === 'string' ? obj.essayText.slice(0, 10000) : '';
        await execute(
          `INSERT INTO quiz_answers (attempt_id, question_id, selected_option, essay_text)
           VALUES (?, ?, NULL, ?)
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET
             essay_text = excluded.essay_text`,
          attemptId,
          qid,
          essayText,
        );
      }
    }
  });
}

function parseOptionalIsoDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const d = new Date(raw.trim());
  if (!Number.isFinite(d.getTime())) return null;
  return d.toISOString();
}

function validateQuestionPayload(
  body: Record<string, unknown>,
  requireOptionsForMcq = true,
): {
  error?: string;
  type?: 'mcq' | 'essay';
  prompt?: string;
  options?: QuizOption[];
  correctOption?: string | null;
  points?: number;
  explanation?: string;
} {
  const rawType = typeof body.type === 'string' ? body.type.trim().toLowerCase() : 'mcq';
  const type: 'mcq' | 'essay' | null =
    rawType === 'mcq' || rawType === 'pg' || rawType === 'pilihan_ganda'
      ? 'mcq'
      : rawType === 'essay' || rawType === 'esai' || rawType === 'uraian'
        ? 'essay'
        : null;

  if (!type) {
    return { error: 'Tipe soal harus mcq (pilihan ganda) atau essay (esai).' };
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > 5000) {
    return { error: 'Teks pertanyaan wajib diisi (maksimal 5000 karakter).' };
  }

  const points = Number(body.points ?? 10);
  if (!Number.isFinite(points) || points <= 0 || points > 1000) {
    return { error: 'Poin soal harus berupa angka lebih dari 0 (maksimal 1000).' };
  }

  const explanation =
    typeof body.explanation === 'string' ? body.explanation.trim().slice(0, 3000) : '';

  if (type === 'essay') {
    return {
      type,
      prompt,
      options: [],
      correctOption: null,
      points: round1(points),
      explanation,
    };
  }

  let rawOptions: unknown = body.options;
  if (typeof rawOptions === 'string') {
    try {
      rawOptions = JSON.parse(rawOptions);
    } catch {
      rawOptions = [];
    }
  }

  const options: QuizOption[] = [];
  if (Array.isArray(rawOptions)) {
    const keys = ['A', 'B', 'C', 'D', 'E'];
    for (let i = 0; i < rawOptions.length && i < 5; i++) {
      const item = rawOptions[i];
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const text = typeof obj.text === 'string' ? obj.text.trim() : '';
        const key = (typeof obj.key === 'string' && obj.key.trim() ? obj.key : keys[i])
          .trim()
          .toUpperCase();
        if (text) options.push({ key, text });
      } else if (typeof item === 'string' && item.trim()) {
        options.push({ key: keys[i], text: item.trim() });
      }
    }
  }

  if (requireOptionsForMcq && options.length < 2) {
    return { error: 'Soal pilihan ganda minimal memiliki 2 opsi jawaban.' };
  }

  const correctOption =
    typeof body.correctOption === 'string' ? body.correctOption.trim().toUpperCase() : '';
  if (requireOptionsForMcq && !options.some((o) => o.key === correctOption)) {
    return { error: 'Pilih satu kunci jawaban yang sesuai dengan opsi tersedia.' };
  }

  return {
    type,
    prompt,
    options,
    correctOption: correctOption || null,
    points: round1(points),
    explanation,
  };
}

// Guards for image upload
const guardQuizQuestionCreate = asyncHandler(async (req, res, next) => {
  const quizId = Number(req.params.quizId);
  if (!Number.isInteger(quizId)) {
    res.status(400).json({ error: 'ID kuis tidak valid.' });
    return;
  }
  const quiz = await queryOne<{ id: number; class_id: number }>(
    'SELECT id, class_id FROM quizzes WHERE id = ?',
    quizId,
  );
  if (!quiz) {
    res.status(404).json({ error: 'Kuis tidak ditemukan.' });
    return;
  }
  if (!(await canManageClass(req.user!, quiz.class_id))) {
    res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat menambah soal.' });
    return;
  }
  next();
});

const guardQuizQuestionUpdate = asyncHandler(async (req, res, next) => {
  const qid = Number(req.params.id);
  if (!Number.isInteger(qid)) {
    res.status(400).json({ error: 'ID soal tidak valid.' });
    return;
  }
  const row = await queryOne<{ id: number; class_id: number }>(
    `SELECT q.id, qz.class_id
     FROM quiz_questions q
     JOIN quizzes qz ON qz.id = q.quiz_id
     WHERE q.id = ?`,
    qid,
  );
  if (!row) {
    res.status(404).json({ error: 'Soal tidak ditemukan.' });
    return;
  }
  if (!(await canManageClass(req.user!, row.class_id))) {
    res.status(403).json({ error: 'Anda tidak memiliki izin mengubah soal ini.' });
    return;
  }
  next();
});

// ---- LIST QUIZZES IN CLASS ----

quizzesRouter.get(
  '/classes/:classId/quizzes',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canAccessClass(req.user!, classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke kuis kelas ini.' });
      return;
    }

    await autoFinalizeExpiredAttempts();
    const canManage = await canManageClass(req.user!, classId);

    const publishedFilter = canManage ? '' : 'AND q.is_published = 1';
    const quizzes = await queryAll<
      QuizRow & {
        meeting_number: number | null;
        session_title: string | null;
        question_count: number;
        total_points: number;
        attempts_count: number;
        needs_grading_count: number;
      }
    >(
      `SELECT q.*, s.meeting_number, s.title AS session_title,
        (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count,
        COALESCE((SELECT SUM(qq.points) FROM quiz_questions qq WHERE qq.quiz_id = q.id), 0) AS total_points,
        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status != 'in_progress') AS attempts_count,
        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.needs_manual_grading = 1) AS needs_grading_count
       FROM quizzes q
       LEFT JOIN sessions s ON s.id = q.session_id
       WHERE q.class_id = ? ${publishedFilter}
       ORDER BY q.created_at DESC, q.id DESC`,
      classId,
    );

    if (canManage) {
      res.json({ quizzes });
      return;
    }

    const myAttempts = await queryAll<AttemptRow>(
      `SELECT qa.*
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       WHERE q.class_id = ? AND qa.student_id = ?
       ORDER BY qa.attempt_number DESC`,
      classId,
      req.user!.id,
    );

    const attemptsByQuiz = new Map<number, AttemptRow[]>();
    for (const a of myAttempts) {
      const qid = Number(a.quiz_id);
      const list = attemptsByQuiz.get(qid) || [];
      list.push(a);
      attemptsByQuiz.set(qid, list);
    }

    const nowMs = Date.now();
    const enriched = quizzes.map((q) => {
      const list = attemptsByQuiz.get(Number(q.id)) || [];
      const active = list.find((a) => a.status === 'in_progress') || null;
      const finished = list.filter((a) => a.status !== 'in_progress');
      const latest = finished[0] || null;
      const graded = finished.filter((a) => a.total_score !== null && a.needs_manual_grading === 0);
      const canShowResult =
        q.show_result_mode === 'immediate' ||
        (q.closes_at !== null && new Date(q.closes_at).getTime() <= nowMs);
      const bestScore =
        canShowResult && graded.length > 0
          ? Math.max(...graded.map((a) => Number(a.total_score)))
          : null;

      return {
        ...q,
        my_attempts_count: finished.length,
        active_attempt_id: active?.id ?? null,
        active_expires_at: active?.expires_at ?? null,
        latest_attempt_id: latest?.id ?? null,
        latest_status: latest?.status ?? null,
        latest_needs_grading: latest?.needs_manual_grading ?? 0,
        best_score: bestScore,
        can_view_result: canShowResult,
      };
    });

    res.json({ quizzes: enriched });
  }),
);

// ---- CREATE / UPDATE / DELETE QUIZ ----

quizzesRouter.post(
  '/classes/:classId/quizzes',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat membuat kuis.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const sessionIdRaw = req.body?.sessionId ? Number(req.body.sessionId) : null;
    const sessionId = sessionIdRaw && Number.isInteger(sessionIdRaw) ? sessionIdRaw : null;
    const durationMinutes = Math.max(
      0,
      Math.min(360, Math.round(Number(req.body?.durationMinutes ?? 30))),
    );
    const maxAttempts = Math.max(
      1,
      Math.min(10, Math.round(Number(req.body?.maxAttempts ?? 1))),
    );
    const shuffleQuestions = req.body?.shuffleQuestions ? 1 : 0;
    const shuffleOptions = req.body?.shuffleOptions ? 1 : 0;
    const showResultMode =
      req.body?.showResultMode === 'after_close' ? 'after_close' : 'immediate';
    const opensAt = parseOptionalIsoDate(req.body?.opensAt);
    const closesAt = parseOptionalIsoDate(req.body?.closesAt);

    if (!title || title.length > 200) {
      res.status(400).json({ error: 'Judul kuis wajib diisi (maksimal 200 karakter).' });
      return;
    }
    if (description.length > 5000) {
      res.status(400).json({ error: 'Deskripsi kuis maksimal 5000 karakter.' });
      return;
    }
    if (opensAt && closesAt && new Date(closesAt).getTime() <= new Date(opensAt).getTime()) {
      res.status(400).json({ error: 'Waktu tutup kuis harus setelah waktu buka.' });
      return;
    }
    if (sessionId) {
      const sess = await queryOne(
        'SELECT id FROM sessions WHERE id = ? AND class_id = ?',
        sessionId,
        classId,
      );
      if (!sess) {
        res.status(400).json({ error: 'Pertemuan yang dipilih tidak termasuk dalam kelas ini.' });
        return;
      }
    }

    const inserted = await execute(
      `INSERT INTO quizzes
         (class_id, session_id, title, description, duration_minutes, max_attempts, shuffle_questions, shuffle_options, show_result_mode, opens_at, closes_at, is_published, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      classId,
      sessionId,
      title,
      description,
      durationMinutes,
      maxAttempts,
      shuffleQuestions,
      shuffleOptions,
      showResultMode,
      opensAt,
      closesAt,
      req.user!.id,
    );

    const created = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', inserted.lastInsertRowid);
    await emitToClass(classId, 'quiz:updated', {
      quizId: inserted.lastInsertRowid,
      action: 'created',
    });
    res.status(201).json({ quiz: created });
  }),
);

quizzesRouter.patch(
  '/quizzes/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', id);
    if (!existing) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah kuis ini.' });
      return;
    }

    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : existing.title;
    const description =
      req.body?.description === undefined
        ? existing.description
        : typeof req.body.description === 'string'
          ? req.body.description.trim()
          : '';
    const sessionId =
      req.body?.sessionId === undefined
        ? existing.session_id
        : req.body.sessionId
          ? Number(req.body.sessionId)
          : null;
    const durationMinutes =
      req.body?.durationMinutes === undefined
        ? existing.duration_minutes
        : Math.max(0, Math.min(360, Math.round(Number(req.body.durationMinutes))));
    const maxAttempts =
      req.body?.maxAttempts === undefined
        ? existing.max_attempts
        : Math.max(1, Math.min(10, Math.round(Number(req.body.maxAttempts))));
    const shuffleQuestions =
      req.body?.shuffleQuestions === undefined
        ? existing.shuffle_questions
        : req.body.shuffleQuestions
          ? 1
          : 0;
    const shuffleOptions =
      req.body?.shuffleOptions === undefined
        ? existing.shuffle_options
        : req.body.shuffleOptions
          ? 1
          : 0;
    const showResultMode =
      req.body?.showResultMode === undefined
        ? existing.show_result_mode
        : req.body.showResultMode === 'after_close'
          ? 'after_close'
          : 'immediate';
    const opensAt =
      req.body?.opensAt === undefined ? existing.opens_at : parseOptionalIsoDate(req.body.opensAt);
    const closesAt =
      req.body?.closesAt === undefined
        ? existing.closes_at
        : parseOptionalIsoDate(req.body.closesAt);
    const isPublished =
      req.body?.isPublished === undefined
        ? existing.is_published
        : req.body.isPublished
          ? 1
          : 0;

    if (opensAt && closesAt && new Date(closesAt).getTime() <= new Date(opensAt).getTime()) {
      res.status(400).json({ error: 'Waktu tutup kuis harus setelah waktu buka.' });
      return;
    }

    if (isPublished === 1 && existing.is_published === 0) {
      const qCount = await queryOne<{ count: number }>(
        'SELECT COUNT(*) AS count FROM quiz_questions WHERE quiz_id = ?',
        id,
      );
      if (!qCount || Number(qCount.count) === 0) {
        res.status(400).json({ error: 'Tambahkan minimal 1 soal sebelum menerbitkan kuis.' });
        return;
      }
    }

    await execute(
      `UPDATE quizzes
       SET title = ?, description = ?, session_id = ?, duration_minutes = ?, max_attempts = ?,
           shuffle_questions = ?, shuffle_options = ?, show_result_mode = ?, opens_at = ?, closes_at = ?, is_published = ?
       WHERE id = ?`,
      title,
      description,
      sessionId,
      durationMinutes,
      maxAttempts,
      shuffleQuestions,
      shuffleOptions,
      showResultMode,
      opensAt,
      closesAt,
      isPublished,
      id,
    );

    if (isPublished === 1 && existing.is_published === 0) {
      const cls = await queryOne<{ name: string }>(
        'SELECT name FROM classes WHERE id = ?',
        existing.class_id,
      );
      const studentIds = await getClassStudentIds(existing.class_id);
      await createNotifications(
        studentIds,
        'quiz_new',
        `Kuis baru: ${title}`,
        `${cls?.name || 'Kelas'} menerbitkan kuis baru (${durationMinutes > 0 ? `${durationMinutes} menit` : 'tanpa batas timer'}).`,
        `/kelas/${existing.class_id}?tab=kuis`,
      );
    }

    const updated = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', id);
    await emitToClass(existing.class_id, 'quiz:updated', { quizId: id, action: 'updated' });
    res.json({ quiz: updated });
  }),
);

quizzesRouter.delete(
  '/quizzes/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<{ id: number; class_id: number }>(
      'SELECT id, class_id FROM quizzes WHERE id = ?',
      id,
    );
    if (!existing) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus kuis ini.' });
      return;
    }

    const images = await queryAll<{ image_path: string | null }>(
      'SELECT image_path FROM quiz_questions WHERE quiz_id = ? AND image_path IS NOT NULL',
      id,
    );
    await execute('DELETE FROM quizzes WHERE id = ?', id);
    await Promise.all(images.map((img) => removeStoredFileIfUnreferenced(img.image_path)));

    await emitToClass(existing.class_id, 'quiz:updated', { quizId: id, action: 'deleted' });
    res.json({ message: 'Kuis berhasil dihapus.' });
  }),
);

quizzesRouter.post(
  '/quizzes/:id/copy',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID kuis tidak valid.' });
      return;
    }
    const source = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', id);
    if (!source) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, source.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menyalin kuis ini.' });
      return;
    }

    const rawTargets = Array.isArray(req.body?.targetClassIds) ? req.body.targetClassIds : [];
    const targetClassIds: number[] = Array.from(
      new Set<number>(rawTargets.map(Number).filter((n: number) => Number.isInteger(n) && n !== source.class_id)),
    );
    if (targetClassIds.length === 0) {
      res.status(400).json({ error: 'Pilih minimal satu kelas tujuan.' });
      return;
    }
    for (const tid of targetClassIds) {
      if (!(await canManageClass(req.user!, tid))) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menyalin ke salah satu kelas tujuan.' });
        return;
      }
    }

    const questions = await queryAll<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC, id ASC',
      id,
    );

    for (const tid of targetClassIds) {
      await runTransaction(async () => {
        const insertedQuiz = await execute(
          `INSERT INTO quizzes
             (class_id, session_id, title, description, duration_minutes, max_attempts, shuffle_questions, shuffle_options, show_result_mode, opens_at, closes_at, is_published, created_by)
           VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
          tid,
          source.title,
          source.description,
          source.duration_minutes,
          source.max_attempts,
          source.shuffle_questions,
          source.shuffle_options,
          source.show_result_mode,
          source.opens_at,
          source.closes_at,
          req.user!.id,
        );
        const newQuizId = insertedQuiz.lastInsertRowid;

        for (const q of questions) {
          await execute(
            `INSERT INTO quiz_questions (quiz_id, order_index, type, prompt, image_path, image_name, options_json, correct_option, points, explanation)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            newQuizId,
            q.order_index,
            q.type,
            q.prompt,
            q.image_path,
            q.image_name,
            q.options_json,
            q.correct_option,
            q.points,
            q.explanation,
          );
        }
      });

      await emitToClass(tid, 'quiz:updated', { action: 'copied' });
    }

    res.status(201).json({
      copiedCount: targetClassIds.length,
      targetClassIds,
      message: `Kuis berhasil disalin sebagai Draf ke ${targetClassIds.length} kelas.`,
    });
  }),
);

// ---- QUESTIONS (MANUAL CRUD + CSV BULK IMPORT) ----

quizzesRouter.get(
  '/quizzes/:id/questions',
  asyncHandler(async (req, res) => {
    const quizId = Number(req.params.id);
    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', quizId);
    if (!quiz) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, quiz.class_id))) {
      res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat melihat bank soal.' });
      return;
    }

    const rows = await queryAll<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC, id ASC',
      quizId,
    );
    const questions = rows.map((q) => ({
      ...q,
      options: parseOptions(q.options_json),
    }));
    res.json({ quiz, questions });
  }),
);

quizzesRouter.post(
  '/quizzes/:quizId/questions',
  guardQuizQuestionCreate,
  quizImageUpload.single('image'),
  asyncHandler(async (req, res) => {
    const quizId = Number(req.params.quizId);
    const quiz = (await queryOne<{ id: number; class_id: number }>(
      'SELECT id, class_id FROM quizzes WHERE id = ?',
      quizId,
    ))!;

    const parsed = validateQuestionPayload(req.body as Record<string, unknown>);
    if (parsed.error) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    let imagePath: string | null = null;
    let imageName: string | null = null;
    if (req.file) {
      const saved = await saveUploadedFile('quizzes', req.file);
      imagePath = saved.storedPath;
      imageName = saved.fileName;
    }

    const last = await queryOne<{ max_idx: number | null }>(
      'SELECT MAX(order_index) AS max_idx FROM quiz_questions WHERE quiz_id = ?',
      quizId,
    );
    const nextIdx = (last?.max_idx ?? 0) + 1;

    const inserted = await execute(
      `INSERT INTO quiz_questions (quiz_id, order_index, type, prompt, image_path, image_name, options_json, correct_option, points, explanation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      quizId,
      nextIdx,
      parsed.type!,
      parsed.prompt!,
      imagePath,
      imageName,
      JSON.stringify(parsed.options || []),
      parsed.correctOption ?? null,
      parsed.points!,
      parsed.explanation || '',
    );

    const created = await queryOne<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE id = ?',
      inserted.lastInsertRowid,
    );
    await emitToClass(quiz.class_id, 'quiz:updated', { quizId, action: 'question_created' });
    res.status(201).json({
      question: created ? { ...created, options: parseOptions(created.options_json) } : null,
    });
  }),
);

quizzesRouter.patch(
  '/quiz-questions/:id',
  guardQuizQuestionUpdate,
  quizImageUpload.single('image'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = (await queryOne<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE id = ?',
      id,
    ))!;
    const quiz = (await queryOne<{ class_id: number }>(
      'SELECT class_id FROM quizzes WHERE id = ?',
      existing.quiz_id,
    ))!;

    const parsed = validateQuestionPayload({
      type: req.body?.type ?? existing.type,
      prompt: req.body?.prompt ?? existing.prompt,
      options: req.body?.options ?? existing.options_json,
      correctOption: req.body?.correctOption ?? existing.correct_option,
      points: req.body?.points ?? existing.points,
      explanation: req.body?.explanation ?? existing.explanation,
    });
    if (parsed.error) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    let imagePath = existing.image_path;
    let imageName = existing.image_name;
    let oldToDelete: string | null = null;

    if (req.body?.removeImage === 'true' || req.body?.removeImage === true) {
      oldToDelete = existing.image_path;
      imagePath = null;
      imageName = null;
    }
    if (req.file) {
      const saved = await saveUploadedFile('quizzes', req.file);
      oldToDelete = existing.image_path;
      imagePath = saved.storedPath;
      imageName = saved.fileName;
    }

    await execute(
      `UPDATE quiz_questions
       SET type = ?, prompt = ?, image_path = ?, image_name = ?, options_json = ?, correct_option = ?, points = ?, explanation = ?
       WHERE id = ?`,
      parsed.type!,
      parsed.prompt!,
      imagePath,
      imageName,
      JSON.stringify(parsed.options || []),
      parsed.correctOption ?? null,
      parsed.points!,
      parsed.explanation || '',
      id,
    );

    if (oldToDelete) {
      await removeStoredFileIfUnreferenced(oldToDelete);
    }

    const updated = await queryOne<QuestionRow>('SELECT * FROM quiz_questions WHERE id = ?', id);
    await emitToClass(quiz.class_id, 'quiz:updated', {
      quizId: existing.quiz_id,
      action: 'question_updated',
    });
    res.json({
      question: updated ? { ...updated, options: parseOptions(updated.options_json) } : null,
    });
  }),
);

quizzesRouter.delete(
  '/quiz-questions/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<{
      id: number;
      quiz_id: number;
      class_id: number;
      image_path: string | null;
    }>(
      `SELECT q.id, q.quiz_id, qz.class_id, q.image_path
       FROM quiz_questions q
       JOIN quizzes qz ON qz.id = q.quiz_id
       WHERE q.id = ?`,
      id,
    );
    if (!existing) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus soal ini.' });
      return;
    }

    await execute('DELETE FROM quiz_questions WHERE id = ?', id);
    if (existing.image_path) {
      await removeStoredFileIfUnreferenced(existing.image_path);
    }
    await emitToClass(existing.class_id, 'quiz:updated', {
      quizId: existing.quiz_id,
      action: 'question_deleted',
    });
    res.json({ message: 'Soal berhasil dihapus.' });
  }),
);

quizzesRouter.post(
  '/quizzes/:id/questions/import-csv',
  asyncHandler(async (req, res) => {
    const quizId = Number(req.params.id);
    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', quizId);
    if (!quiz) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, quiz.class_id))) {
      res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat mengimpor soal.' });
      return;
    }

    const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
    if (!csvText.trim()) {
      res.status(400).json({ error: 'Isi CSV kosong. Unggah atau tempel data CSV soal.' });
      return;
    }

    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      res.status(400).json({ error: 'CSV harus memiliki baris header dan minimal 1 soal.' });
      return;
    }

    const header = rows[0].map((h) => h.toLowerCase().trim());
    const findIdx = (names: string[]) => header.findIndex((h) => names.includes(h));

    const idxType = findIdx(['type', 'tipe', 'jenis']);
    const idxPrompt = findIdx(['prompt', 'pertanyaan', 'soal', 'question']);
    const idxOptA = findIdx(['option_a', 'opsi_a', 'a']);
    const idxOptB = findIdx(['option_b', 'opsi_b', 'b']);
    const idxOptC = findIdx(['option_c', 'opsi_c', 'c']);
    const idxOptD = findIdx(['option_d', 'opsi_d', 'd']);
    const idxOptE = findIdx(['option_e', 'opsi_e', 'e']);
    const idxCorrect = findIdx(['correct', 'correct_option', 'kunci', 'jawaban', 'answer']);
    const idxPoints = findIdx(['points', 'poin', 'bobot', 'skor']);
    const idxExplanation = findIdx(['explanation', 'pembahasan', 'penjelasan']);

    if (idxPrompt === -1) {
      res.status(400).json({
        error: 'Header CSV wajib memuat kolom prompt (atau pertanyaan / soal).',
      });
      return;
    }

    const optIndices: Array<{ key: string; idx: number }> = [
      { key: 'A', idx: idxOptA },
      { key: 'B', idx: idxOptB },
      { key: 'C', idx: idxOptC },
      { key: 'D', idx: idxOptD },
      { key: 'E', idx: idxOptE },
    ];

    const validToInsert: Array<{
      type: 'mcq' | 'essay';
      prompt: string;
      options: QuizOption[];
      correctOption: string | null;
      points: number;
      explanation: string;
    }> = [];
    const errors: Array<{ row: number; reason: string }> = [];

    for (let i = 1; i < rows.length; i++) {
      const line = rows[i];
      const rowNum = i + 1;
      const rawType = idxType >= 0 ? (line[idxType] || '').trim() : 'mcq';
      const prompt = (line[idxPrompt] || '').trim();
      const options: QuizOption[] = [];
      for (const o of optIndices) {
        if (o.idx >= 0) {
          const text = (line[o.idx] || '').trim();
          if (text) options.push({ key: o.key, text });
        }
      }
      const correctOption = idxCorrect >= 0 ? (line[idxCorrect] || '').trim().toUpperCase() : '';
      const rawPoints = idxPoints >= 0 ? (line[idxPoints] || '').trim() : '10';
      const points = rawPoints ? Number(rawPoints) : 10;
      const explanation = idxExplanation >= 0 ? (line[idxExplanation] || '').trim() : '';

      const validated = validateQuestionPayload({
        type: rawType || 'mcq',
        prompt,
        options,
        correctOption,
        points,
        explanation,
      });

      if (validated.error) {
        errors.push({ row: rowNum, reason: validated.error });
        continue;
      }

      validToInsert.push({
        type: validated.type!,
        prompt: validated.prompt!,
        options: validated.options || [],
        correctOption: validated.correctOption ?? null,
        points: validated.points!,
        explanation: validated.explanation || '',
      });
    }

    if (validToInsert.length > 0) {
      await runTransaction(async () => {
        const last = await queryOne<{ max_idx: number | null }>(
          'SELECT MAX(order_index) AS max_idx FROM quiz_questions WHERE quiz_id = ?',
          quizId,
        );
        let nextIdx = (last?.max_idx ?? 0) + 1;

        for (const q of validToInsert) {
          await execute(
            `INSERT INTO quiz_questions (quiz_id, order_index, type, prompt, options_json, correct_option, points, explanation)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            quizId,
            nextIdx++,
            q.type,
            q.prompt,
            JSON.stringify(q.options),
            q.correctOption,
            q.points,
            q.explanation,
          );
        }
      });
      await emitToClass(quiz.class_id, 'quiz:updated', { quizId, action: 'csv_imported' });
    }

    res.json({
      imported: validToInsert.length,
      failed: errors.length,
      errors,
    });
  }),
);

// ---- TEACHER: ATTEMPTS LIST & MANUAL GRADING ----

quizzesRouter.get(
  '/quizzes/:id/attempts',
  asyncHandler(async (req, res) => {
    const quizId = Number(req.params.id);
    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', quizId);
    if (!quiz) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, quiz.class_id))) {
      res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat melihat hasil kuis.' });
      return;
    }

    await autoFinalizeExpiredAttempts(quizId);

    const maxRow = await queryOne<{ max_points: number }>(
      'SELECT COALESCE(SUM(points), 0) AS max_points FROM quiz_questions WHERE quiz_id = ?',
      quizId,
    );
    const attempts = await queryAll(
      `SELECT qa.*, u.identifier AS student_identifier, u.full_name AS student_name
       FROM quiz_attempts qa
       JOIN users u ON u.id = qa.student_id
       WHERE qa.quiz_id = ?
       ORDER BY qa.needs_manual_grading DESC, COALESCE(qa.submitted_at, qa.started_at) DESC`,
      quizId,
    );

    res.json({
      quiz,
      maxPoints: Number(maxRow?.max_points ?? 0),
      attempts,
    });
  }),
);

// ---- STUDENT: START, TAKE, SAVE DRAFT, SUBMIT, REVIEW ----

quizzesRouter.post(
  '/quizzes/:id/start',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const quizId = Number(req.params.id);
    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', quizId);
    if (!quiz || quiz.is_published !== 1) {
      res.status(404).json({ error: 'Kuis tidak ditemukan atau belum diterbitkan.' });
      return;
    }
    if (!(await canAccessClass(req.user!, quiz.class_id))) {
      res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
      return;
    }

    const nowMs = Date.now();
    if (quiz.opens_at && new Date(quiz.opens_at).getTime() > nowMs) {
      res.status(400).json({ error: 'Kuis ini belum dibuka.' });
      return;
    }
    if (quiz.closes_at && new Date(quiz.closes_at).getTime() < nowMs) {
      res.status(400).json({ error: 'Waktu pengerjaan kuis telah berakhir.' });
      return;
    }

    await autoFinalizeExpiredAttempts(quizId, req.user!.id);

    // Resume existing active attempt if any
    const active = await queryOne<AttemptRow>(
      `SELECT * FROM quiz_attempts
       WHERE quiz_id = ? AND student_id = ? AND status = 'in_progress'
       ORDER BY attempt_number DESC LIMIT 1`,
      quizId,
      req.user!.id,
    );
    if (active) {
      res.json({ attemptId: active.id, resumed: true });
      return;
    }

    const countRow = await queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM quiz_attempts WHERE quiz_id = ? AND student_id = ?',
      quizId,
      req.user!.id,
    );
    const usedAttempts = Number(countRow?.count ?? 0);
    if (usedAttempts >= quiz.max_attempts) {
      res.status(400).json({ error: `Batas percobaan (${quiz.max_attempts}x) sudah habis.` });
      return;
    }

    const questions = await queryAll<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC, id ASC',
      quizId,
    );
    if (questions.length === 0) {
      res.status(400).json({ error: 'Kuis ini belum memiliki soal.' });
      return;
    }

    const orderedIds =
      quiz.shuffle_questions === 1
        ? shuffleArray(questions.map((q) => Number(q.id)))
        : questions.map((q) => Number(q.id));

    const optionOrderMap: Record<string, string[]> = {};
    for (const q of questions) {
      if (q.type === 'mcq') {
        const opts = parseOptions(q.options_json).map((o) => o.key);
        optionOrderMap[String(q.id)] = quiz.shuffle_options === 1 ? shuffleArray(opts) : opts;
      }
    }

    const maxPoints = round1(questions.reduce((sum, q) => sum + Number(q.points || 0), 0));
    const startedAt = new Date(nowMs);
    let expiresAtIso: string | null = null;

    if (quiz.duration_minutes > 0) {
      const durationEndMs = nowMs + quiz.duration_minutes * 60 * 1000;
      const closeMs = quiz.closes_at ? new Date(quiz.closes_at).getTime() : Infinity;
      expiresAtIso = new Date(Math.min(durationEndMs, closeMs)).toISOString();
    } else if (quiz.closes_at) {
      expiresAtIso = quiz.closes_at;
    }

    const inserted = await execute(
      `INSERT INTO quiz_attempts
         (quiz_id, student_id, attempt_number, status, question_order_json, option_order_json, started_at, expires_at, earned_points, max_points)
       VALUES (?, ?, ?, 'in_progress', ?, ?, ?, ?, 0, ?)`,
      quizId,
      req.user!.id,
      usedAttempts + 1,
      JSON.stringify(orderedIds),
      JSON.stringify(optionOrderMap),
      startedAt.toISOString(),
      expiresAtIso,
      maxPoints,
    );

    res.status(201).json({ attemptId: inserted.lastInsertRowid, resumed: false });
  }),
);

quizzesRouter.get(
  '/quiz-attempts/:attemptId',
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    if (!Number.isInteger(attemptId)) {
      res.status(400).json({ error: 'ID percobaan kuis tidak valid.' });
      return;
    }

    let attempt = await queryOne<AttemptRow>(
      'SELECT * FROM quiz_attempts WHERE id = ?',
      attemptId,
    );
    if (!attempt) {
      res.status(404).json({ error: 'Percobaan kuis tidak ditemukan.' });
      return;
    }

    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', attempt.quiz_id);
    if (!quiz) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }

    const isManager = await canManageClass(req.user!, quiz.class_id);
    const isOwner = attempt.student_id === req.user!.id;
    if (!isOwner && !isManager) {
      res.status(403).json({ error: 'Anda tidak memiliki izin melihat percobaan kuis ini.' });
      return;
    }

    if (
      attempt.status === 'in_progress' &&
      attempt.expires_at &&
      new Date(attempt.expires_at).getTime() < Date.now()
    ) {
      attempt = (await finalizeAttempt(attemptId)) || attempt;
    }

    const student = await queryOne<{ identifier: string; full_name: string }>(
      'SELECT identifier, full_name FROM users WHERE id = ?',
      attempt.student_id,
    );
    const cls = await queryOne<{ id: number; name: string }>(
      'SELECT id, name FROM classes WHERE id = ?',
      quiz.class_id,
    );

    const allQuestions = await queryAll<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC, id ASC',
      quiz.id,
    );
    const qMap = new Map(allQuestions.map((q) => [Number(q.id), q]));

    let orderedIds: number[] = [];
    try {
      const parsed = JSON.parse(attempt.question_order_json || '[]');
      if (Array.isArray(parsed)) orderedIds = parsed.map(Number);
    } catch {
      orderedIds = [];
    }
    const orderedQuestions: QuestionRow[] = [];
    for (const qid of orderedIds) {
      const found = qMap.get(qid);
      if (found) orderedQuestions.push(found);
    }
    for (const q of allQuestions) {
      if (!orderedQuestions.some((oq) => oq.id === q.id)) {
        orderedQuestions.push(q);
      }
    }

    let optionOrderMap: Record<string, string[]> = {};
    try {
      optionOrderMap = JSON.parse(attempt.option_order_json || '{}') as Record<string, string[]>;
    } catch {
      optionOrderMap = {};
    }

    const savedAnswers = await queryAll<{
      question_id: number;
      selected_option: string | null;
      essay_text: string;
      is_correct: number | null;
      points_awarded: number | null;
      feedback: string;
    }>('SELECT * FROM quiz_answers WHERE attempt_id = ?', attemptId);
    const ansMap = new Map(savedAnswers.map((a) => [Number(a.question_id), a]));

    const nowMs = Date.now();
    const resultsReleased =
      isManager ||
      (attempt.status !== 'in_progress' &&
        (quiz.show_result_mode === 'immediate' ||
          (quiz.closes_at !== null && new Date(quiz.closes_at).getTime() <= nowMs)));

    const questionsPayload = orderedQuestions.map((q, index) => {
      const opts = parseOptions(q.options_json);
      const customOrder = optionOrderMap[String(q.id)];
      let orderedOpts = opts;
      if (Array.isArray(customOrder) && customOrder.length > 0) {
        const optByKey = new Map(opts.map((o) => [o.key, o]));
        orderedOpts = customOrder
          .map((k) => optByKey.get(k))
          .filter((o): o is QuizOption => Boolean(o));
        for (const o of opts) {
          if (!orderedOpts.some((oo) => oo.key === o.key)) orderedOpts.push(o);
        }
      }

      const ans = ansMap.get(Number(q.id));
      return {
        id: q.id,
        number: index + 1,
        type: q.type,
        prompt: q.prompt,
        image_path: q.image_path,
        image_name: q.image_name,
        points: q.points,
        options: orderedOpts,
        selected_option: ans?.selected_option ?? null,
        essay_text: ans?.essay_text ?? '',
        ...(resultsReleased
          ? {
              correct_option: q.correct_option,
              explanation: q.explanation,
              is_correct: ans?.is_correct ?? null,
              points_awarded: ans?.points_awarded ?? null,
              feedback: ans?.feedback ?? '',
            }
          : {}),
      };
    });

    res.json({
      serverNow: new Date(nowMs).toISOString(),
      class: cls,
      quiz: {
        id: quiz.id,
        class_id: quiz.class_id,
        title: quiz.title,
        description: quiz.description,
        duration_minutes: quiz.duration_minutes,
        max_attempts: quiz.max_attempts,
        show_result_mode: quiz.show_result_mode,
        closes_at: quiz.closes_at,
      },
      student,
      resultsReleased,
      attempt: {
        id: attempt.id,
        attempt_number: attempt.attempt_number,
        status: attempt.status,
        started_at: attempt.started_at,
        expires_at: attempt.expires_at,
        submitted_at: attempt.submitted_at,
        needs_manual_grading: attempt.needs_manual_grading,
        ...(resultsReleased
          ? {
              earned_points: attempt.earned_points,
              max_points: attempt.max_points,
              total_score: attempt.total_score,
              graded_at: attempt.graded_at,
            }
          : {}),
      },
      questions: questionsPayload,
    });
  }),
);

quizzesRouter.put(
  '/quiz-attempts/:attemptId/answers',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const attempt = await queryOne<AttemptRow>(
      'SELECT * FROM quiz_attempts WHERE id = ?',
      attemptId,
    );
    if (!attempt || attempt.student_id !== req.user!.id) {
      res.status(404).json({ error: 'Percobaan kuis tidak ditemukan.' });
      return;
    }
    if (attempt.status !== 'in_progress') {
      res.status(400).json({ error: 'Kuis ini sudah dikumpulkan.' });
      return;
    }
    if (attempt.expires_at && new Date(attempt.expires_at).getTime() < Date.now()) {
      await finalizeAttempt(attemptId);
      res.status(400).json({ error: 'Waktu pengerjaan habis. Kuis otomatis dikumpulkan.' });
      return;
    }

    await saveDraftAnswers(attemptId, attempt.quiz_id, req.body?.answers);
    res.json({ savedAt: new Date().toISOString() });
  }),
);

quizzesRouter.post(
  '/quiz-attempts/:attemptId/submit',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const attempt = await queryOne<AttemptRow>(
      'SELECT * FROM quiz_attempts WHERE id = ?',
      attemptId,
    );
    if (!attempt || attempt.student_id !== req.user!.id) {
      res.status(404).json({ error: 'Percobaan kuis tidak ditemukan.' });
      return;
    }

    if (attempt.status === 'in_progress') {
      if (Array.isArray(req.body?.answers) && req.body.answers.length > 0) {
        await saveDraftAnswers(attemptId, attempt.quiz_id, req.body.answers);
      }
      await finalizeAttempt(attemptId);
    }

    const updated = await queryOne<AttemptRow>(
      'SELECT * FROM quiz_attempts WHERE id = ?',
      attemptId,
    );
    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', attempt.quiz_id);
    if (quiz) {
      await emitToClass(quiz.class_id, 'quiz:updated', {
        quizId: quiz.id,
        attemptId,
        action: 'submitted',
      });
    }

    const canShowResult =
      quiz &&
      (quiz.show_result_mode === 'immediate' ||
        (quiz.closes_at !== null && new Date(quiz.closes_at).getTime() <= Date.now()));

    res.json({
      message: updated?.needs_manual_grading
        ? 'Kuis dikumpulkan. Jawaban esai menunggu penilaian Guru.'
        : 'Kuis berhasil dikumpulkan dan dinilai otomatis.',
      resultsReleased: Boolean(canShowResult),
      attempt: updated
        ? {
            id: updated.id,
            status: updated.status,
            submitted_at: updated.submitted_at,
            needs_manual_grading: updated.needs_manual_grading,
            ...(canShowResult
              ? {
                  earned_points: updated.earned_points,
                  max_points: updated.max_points,
                  total_score: updated.total_score,
                }
              : {}),
          }
        : null,
    });
  }),
);

quizzesRouter.patch(
  '/quiz-attempts/:attemptId/grade',
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const attempt = await queryOne<AttemptRow>(
      'SELECT * FROM quiz_attempts WHERE id = ?',
      attemptId,
    );
    if (!attempt) {
      res.status(404).json({ error: 'Percobaan kuis tidak ditemukan.' });
      return;
    }

    const quiz = await queryOne<QuizRow>('SELECT * FROM quizzes WHERE id = ?', attempt.quiz_id);
    if (!quiz || !(await canManageClass(req.user!, quiz.class_id))) {
      res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat menilai kuis.' });
      return;
    }

    const items = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const questions = await queryAll<QuestionRow>(
      'SELECT * FROM quiz_questions WHERE quiz_id = ?',
      quiz.id,
    );
    const qMap = new Map(questions.map((q) => [Number(q.id), q]));

    await runTransaction(async () => {
      for (const raw of items) {
        if (!raw || typeof raw !== 'object') continue;
        const obj = raw as Record<string, unknown>;
        const qid = Number(obj.questionId);
        const q = qMap.get(qid);
        if (!q || q.type !== 'essay') continue;

        const maxQ = Number(q.points) || 0;
        const awardedRaw = Number(obj.pointsAwarded);
        if (!Number.isFinite(awardedRaw) || awardedRaw < 0 || awardedRaw > maxQ) {
          continue;
        }
        const feedback =
          typeof obj.feedback === 'string' ? obj.feedback.trim().slice(0, 2000) : '';

        await execute(
          `INSERT INTO quiz_answers (attempt_id, question_id, selected_option, essay_text, is_correct, points_awarded, feedback)
           VALUES (?, ?, NULL, '', NULL, ?, ?)
           ON CONFLICT(attempt_id, question_id) DO UPDATE SET
             points_awarded = excluded.points_awarded,
             feedback = excluded.feedback`,
          attemptId,
          qid,
          round1(awardedRaw),
          feedback,
        );
      }

      const allAns = await queryAll<{ question_id: number; points_awarded: number | null }>(
        'SELECT question_id, points_awarded FROM quiz_answers WHERE attempt_id = ?',
        attemptId,
      );
      let earnedPoints = 0;
      for (const a of allAns) {
        earnedPoints += Number(a.points_awarded ?? 0);
      }
      const maxPoints = questions.reduce((sum, q) => sum + Number(q.points || 0), 0);
      const totalScore = maxPoints > 0 ? round1((earnedPoints / maxPoints) * 100) : 0;

      await execute(
        `UPDATE quiz_attempts
         SET status = 'graded',
             earned_points = ?,
             max_points = ?,
             total_score = ?,
             needs_manual_grading = 0,
             graded_by = ?,
             graded_at = ?
         WHERE id = ?`,
        round1(earnedPoints),
        round1(maxPoints),
        totalScore,
        req.user!.id,
        new Date().toISOString(),
        attemptId,
      );
    });

    const updated = await queryOne<AttemptRow>(
      'SELECT * FROM quiz_attempts WHERE id = ?',
      attemptId,
    );

    await createNotifications(
      [attempt.student_id],
      'quiz_graded',
      `Nilai kuis masuk: ${quiz.title}`,
      `Guru telah menyelesaikan penilaian kuis Anda dengan nilai ${updated?.total_score ?? 0}/100.`,
      `/kelas/${quiz.class_id}?tab=kuis`,
    );

    await emitToClass(quiz.class_id, 'quiz:updated', {
      quizId: quiz.id,
      attemptId,
      studentId: attempt.student_id,
      action: 'graded',
    });

    res.json({ attempt: updated, message: 'Nilai kuis berhasil disimpan.' });
  }),
);
