import { Router } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { createUploader, removeStoredFile, saveUploadedFile } from '../middleware/upload.js';
import { toCsv } from '../utils/csv.js';
import { asyncHandler } from '../utils/errors.js';
import { createNotifications, getClassStudentIds } from '../utils/notify.js';
import { emitToClass } from '../utils/realtime.js';

export const assignmentsRouter = Router();

const assignmentUpload = createUploader('assignments');
const submissionUpload = createUploader('submissions');

assignmentsRouter.use(authenticate);

const guardAssignmentCreate = asyncHandler(async (req, res, next) => {
  const classId = Number(req.params.classId);
  if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
    res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat membuat tugas.' });
    return;
  }
  next();
});

const guardStudentSubmit = asyncHandler(async (req, res, next) => {
  const assignmentId = Number(req.params.id);
  if (!Number.isInteger(assignmentId)) {
    res.status(400).json({ error: 'ID tugas tidak valid.' });
    return;
  }
  const assignment = await queryOne<{ id: number; class_id: number }>(
    'SELECT id, class_id FROM assignments WHERE id = ?',
    assignmentId,
  );
  if (!assignment) {
    res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    return;
  }
  if (!(await canAccessClass(req.user!, assignment.class_id))) {
    res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
    return;
  }
  const existing = await queryOne<{ score: number | null }>(
    'SELECT score FROM submissions WHERE assignment_id = ? AND student_id = ?',
    assignmentId,
    req.user!.id,
  );
  if (existing && existing.score !== null) {
    res
      .status(400)
      .json({ error: 'Tugas ini sudah dinilai oleh Guru dan tidak dapat diubah lagi.' });
    return;
  }
  next();
});

assignmentsRouter.post(
  '/classes/:classId/assignments',
  guardAssignmentCreate,
  assignmentUpload.single('attachment'),
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const instructions =
      typeof req.body?.instructions === 'string' ? req.body.instructions.trim() : '';
    const dueAt = typeof req.body?.dueAt === 'string' ? req.body.dueAt.trim() : '';
    const sessionIdRaw = req.body?.sessionId ? Number(req.body.sessionId) : null;
    const sessionId = sessionIdRaw && Number.isInteger(sessionIdRaw) ? sessionIdRaw : null;
    const maxScore = Math.max(1, Math.min(1000, Number(req.body?.maxScore || 100)));

    if (!title || !dueAt) {
      res.status(400).json({ error: 'Judul tugas dan batas waktu pengumpulan wajib diisi.' });
      return;
    }

    if (title.length > 200 || instructions.length > 20000) {
      res.status(400).json({ error: 'Judul tugas atau instruksi melebihi batas panjang.' });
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

    let attachmentPath: string | null = null;
    let attachmentName: string | null = null;

    if (req.file) {
      const saved = await saveUploadedFile('assignments', req.file);
      attachmentPath = saved.storedPath;
      attachmentName = saved.fileName;
    }

    const inserted = await execute(
      `INSERT INTO assignments
         (class_id, session_id, title, instructions, attachment_path, attachment_name, due_at, max_score, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      classId,
      sessionId,
      title,
      instructions,
      attachmentPath,
      attachmentName,
      dueAt,
      maxScore,
      req.user!.id,
    );

    const cls = await queryOne<{ name: string }>('SELECT name FROM classes WHERE id = ?', classId);
    const studentIds = await getClassStudentIds(classId);
    await createNotifications(
      studentIds,
      'assignment_new',
      `Tugas baru: ${title}`,
      `${cls?.name || 'Kelas'} menambahkan tugas baru. Periksa batas pengumpulannya.`,
      `/kelas/${classId}?tab=tugas`,
    );

    const created = await queryOne(
      'SELECT * FROM assignments WHERE id = ?',
      inserted.lastInsertRowid,
    );
    await emitToClass(classId, 'assignment:updated', {
      assignmentId: inserted.lastInsertRowid,
      action: 'created',
    });
    res.status(201).json({ assignment: created });
  }),
);

assignmentsRouter.delete(
  '/assignments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<{ id: number; class_id: number; attachment_path: string | null }>(
      'SELECT id, class_id, attachment_path FROM assignments WHERE id = ?',
      id,
    );
    if (!existing) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus tugas ini.' });
      return;
    }

    const filesToDelete: string[] = [];
    if (existing.attachment_path) filesToDelete.push(existing.attachment_path);

    await runTransaction(async () => {
      const subs = await queryAll<{ file_path: string | null }>(
        'SELECT file_path FROM submissions WHERE assignment_id = ?',
        id,
      );
      for (const s of subs) {
        if (s.file_path) filesToDelete.push(s.file_path);
      }
      await execute("DELETE FROM comments WHERE target_type = 'assignment' AND target_id = ?", id);
      await execute('DELETE FROM assignments WHERE id = ?', id);
    });

    await Promise.all(filesToDelete.map((filePath) => removeStoredFile(filePath)));
    await emitToClass(existing.class_id, 'assignment:updated', {
      assignmentId: id,
      action: 'deleted',
    });
    res.json({ message: 'Tugas berhasil dihapus.' });
  }),
);

assignmentsRouter.get(
  '/assignments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const assignment = await queryOne<Record<string, unknown>>(
      `SELECT a.*, c.name AS class_name, u.full_name AS author_name, s.meeting_number, s.title AS session_title
       FROM assignments a
       JOIN classes c ON c.id = a.class_id
       JOIN users u ON u.id = a.created_by
       LEFT JOIN sessions s ON s.id = a.session_id
       WHERE a.id = ?`,
      id,
    );

    if (!assignment) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }

    const classId = Number(assignment.class_id);
    if (!(await canAccessClass(req.user!, classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke tugas ini.' });
      return;
    }

    if (req.user!.role === 'student') {
      const mySubmission =
        (await queryOne(
          'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?',
          id,
          req.user!.id,
        )) || null;
      res.json({ assignment, mySubmission });
      return;
    }

    const submissions = await queryAll(
      `SELECT u.id AS student_id, u.identifier, u.full_name,
              sub.id AS submission_id, sub.text_answer, sub.link_url, sub.file_path, sub.file_name,
              sub.submitted_at, sub.is_late, sub.score, sub.feedback, sub.graded_at
       FROM class_enrollments ce
       JOIN users u ON u.id = ce.student_id
       LEFT JOIN submissions sub ON sub.assignment_id = ? AND sub.student_id = u.id
       WHERE ce.class_id = ?
       ORDER BY CASE WHEN sub.id IS NOT NULL THEN 0 ELSE 1 END, u.full_name ASC`,
      id,
      classId,
    );

    res.json({ assignment, submissions });
  }),
);

assignmentsRouter.post(
  '/assignments/:id/submit',
  requireRole('student'),
  guardStudentSubmit,
  submissionUpload.single('file'),
  asyncHandler(async (req, res) => {
    const assignmentId = Number(req.params.id);
    const assignment = (await queryOne<{
      id: number;
      class_id: number;
      title: string;
      due_at: string;
    }>('SELECT id, class_id, title, due_at FROM assignments WHERE id = ?', assignmentId))!;

    const textAnswer = typeof req.body?.textAnswer === 'string' ? req.body.textAnswer.trim() : '';
    const linkUrl = typeof req.body?.linkUrl === 'string' ? req.body.linkUrl.trim() : '';

    if (textAnswer.length > 20000 || linkUrl.length > 1000) {
      res.status(400).json({ error: 'Jawaban teks atau tautan melebihi batas panjang.' });
      return;
    }

    if (linkUrl && !/^https?:\/\//i.test(linkUrl)) {
      res.status(400).json({ error: 'Tautan jawaban harus diawali http:// atau https://.' });
      return;
    }

    const existing = await queryOne<{
      id: number;
      file_path: string | null;
      file_name: string | null;
      score: number | null;
    }>(
      'SELECT id, file_path, file_name, score FROM submissions WHERE assignment_id = ? AND student_id = ?',
      assignmentId,
      req.user!.id,
    );

    if (!textAnswer && !linkUrl && !req.file && !existing?.file_path) {
      res.status(400).json({
        error: 'Kirim minimal salah satu: teks jawaban, tautan, atau file lampiran.',
      });
      return;
    }

    let filePath = existing?.file_path ?? null;
    let fileName = existing?.file_name ?? null;
    let uploadedNewFile = false;

    if (req.file) {
      const saved = await saveUploadedFile('submissions', req.file);
      filePath = saved.storedPath;
      fileName = saved.fileName;
      uploadedNewFile = true;
    }

    const now = new Date();
    const dueTime = new Date(assignment.due_at).getTime();
    const isLate = Number.isFinite(dueTime) && now.getTime() > dueTime ? 1 : 0;

    await execute(
      `INSERT INTO submissions
         (assignment_id, student_id, text_answer, link_url, file_path, file_name, submitted_at, is_late)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(assignment_id, student_id) DO UPDATE SET
         text_answer = excluded.text_answer,
         link_url = excluded.link_url,
         file_path = excluded.file_path,
         file_name = excluded.file_name,
         submitted_at = excluded.submitted_at,
         is_late = excluded.is_late`,
      assignmentId,
      req.user!.id,
      textAnswer,
      linkUrl,
      filePath,
      fileName,
      now.toISOString(),
      isLate,
    );

    if (uploadedNewFile && existing?.file_path) {
      await removeStoredFile(existing.file_path);
    }

    const saved = await queryOne(
      'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?',
      assignmentId,
      req.user!.id,
    );

    await emitToClass(assignment.class_id, 'assignment:updated', {
      assignmentId,
      studentId: req.user!.id,
      action: 'submitted',
    });

    res.json({
      submission: saved,
      message: isLate
        ? 'Tugas berhasil dikumpulkan dengan status Terlambat.'
        : 'Tugas berhasil dikumpulkan tepat waktu.',
    });
  }),
);

assignmentsRouter.patch(
  '/submissions/:id/grade',
  asyncHandler(async (req, res) => {
    const submissionId = Number(req.params.id);
    const sub = await queryOne<{
      id: number;
      assignment_id: number;
      student_id: number;
      class_id: number;
      assignment_title: string;
      max_score: number;
    }>(
      `SELECT sub.id, sub.assignment_id, sub.student_id, a.class_id, a.title AS assignment_title, a.max_score
       FROM submissions sub
       JOIN assignments a ON a.id = sub.assignment_id
       WHERE sub.id = ?`,
      submissionId,
    );

    if (!sub) {
      res.status(404).json({ error: 'Pengumpulan tugas tidak ditemukan.' });
      return;
    }

    if (!(await canManageClass(req.user!, sub.class_id))) {
      res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat memberi nilai.' });
      return;
    }

    const score = Number(req.body?.score);
    const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim() : '';

    if (!Number.isFinite(score) || score < 0 || score > sub.max_score) {
      res.status(400).json({ error: `Nilai harus berupa angka antara 0 sampai ${sub.max_score}.` });
      return;
    }

    if (feedback.length > 2000) {
      res.status(400).json({ error: 'Umpan balik maksimal 2000 karakter.' });
      return;
    }

    await execute(
      `UPDATE submissions
       SET score = ?, feedback = ?, graded_by = ?, graded_at = ?
       WHERE id = ?`,
      score,
      feedback,
      req.user!.id,
      new Date().toISOString(),
      submissionId,
    );

    await createNotifications(
      [sub.student_id],
      'grade_posted',
      `Nilai masuk: ${sub.assignment_title}`,
      `Guru telah menilai tugas Anda dengan skor ${score}/${sub.max_score}.`,
      `/kelas/${sub.class_id}?tab=tugas`,
    );

    const updated = await queryOne('SELECT * FROM submissions WHERE id = ?', submissionId);
    await emitToClass(sub.class_id, 'assignment:updated', {
      assignmentId: sub.assignment_id,
      submissionId,
      studentId: sub.student_id,
      action: 'graded',
    });
    res.json({ submission: updated, message: 'Nilai dan umpan balik berhasil disimpan.' });
  }),
);

assignmentsRouter.get(
  '/classes/:classId/gradebook',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canAccessClass(req.user!, classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke rekap nilai kelas ini.' });
      return;
    }

    const cls = await queryOne<{ id: number; name: string; subject: string }>(
      'SELECT id, name, subject FROM classes WHERE id = ?',
      classId,
    );
    if (!cls) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    const assignments = await queryAll<{
      id: number;
      title: string;
      due_at: string;
      max_score: number;
    }>(
      'SELECT id, title, due_at, max_score FROM assignments WHERE class_id = ? ORDER BY due_at ASC',
      classId,
    );

    const quizzes = await queryAll<{
      id: number;
      title: string;
      closes_at: string | null;
      duration_minutes: number;
      show_result_mode: string;
    }>(
      'SELECT id, title, closes_at, duration_minutes, show_result_mode FROM quizzes WHERE class_id = ? AND is_published = 1 ORDER BY created_at ASC',
      classId,
    );

    const studentFilter = req.user!.role === 'student' ? 'AND u.id = ?' : '';
    const params: (string | number)[] =
      req.user!.role === 'student' ? [classId, req.user!.id] : [classId];

    const students = await queryAll<{ id: number; identifier: string; full_name: string }>(
      `SELECT u.id, u.identifier, u.full_name
       FROM class_enrollments ce
       JOIN users u ON u.id = ce.student_id
       WHERE ce.class_id = ? ${studentFilter}
       ORDER BY u.full_name ASC`,
      ...params,
    );

    const submissions = await queryAll<{
      assignment_id: number;
      student_id: number;
      score: number | null;
      is_late: number;
      submitted_at: string;
      feedback: string;
    }>(
      `SELECT sub.assignment_id, sub.student_id, sub.score, sub.is_late, sub.submitted_at, sub.feedback
       FROM submissions sub
       JOIN assignments a ON a.id = sub.assignment_id
       WHERE a.class_id = ?`,
      classId,
    );

    const quizAttempts = await queryAll<{
      quiz_id: number;
      student_id: number;
      status: string;
      total_score: number | null;
      needs_manual_grading: number;
    }>(
      `SELECT qa.quiz_id, qa.student_id, qa.status, qa.total_score, qa.needs_manual_grading
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       WHERE q.class_id = ? AND qa.status != 'in_progress'`,
      classId,
    );

    const subMap = new Map<string, (typeof submissions)[number]>();
    for (const s of submissions) {
      subMap.set(`${s.student_id}:${s.assignment_id}`, s);
    }

    const quizMap = new Map<string, (typeof quizAttempts)>();
    for (const qa of quizAttempts) {
      const key = `${qa.student_id}:${qa.quiz_id}`;
      const list = quizMap.get(key) || [];
      list.push(qa);
      quizMap.set(key, list);
    }

    const isStudent = req.user!.role === 'student';
    const nowMs = Date.now();

    const rows = students.map((st) => {
      const scores: Record<
        number,
        { submitted: boolean; score: number | null; isLate: boolean; feedback: string }
      > = {};
      const quizScores: Record<
        number,
        { attempted: boolean; score: number | null; needsGrading: boolean; attemptsCount: number; hidden: boolean }
      > = {};
      let gradedSum = 0;
      let gradedCount = 0;
      let submittedCount = 0;

      for (const a of assignments) {
        const found = subMap.get(`${st.id}:${a.id}`);
        if (found) {
          submittedCount++;
          if (found.score !== null) {
            gradedSum += found.score;
            gradedCount++;
          }
          scores[a.id] = {
            submitted: true,
            score: found.score,
            isLate: found.is_late === 1,
            feedback: found.feedback,
          };
        } else {
          scores[a.id] = {
            submitted: false,
            score: null,
            isLate: false,
            feedback: '',
          };
        }
      }

      for (const q of quizzes) {
        const list = quizMap.get(`${st.id}:${q.id}`) || [];
        const hidden =
          isStudent &&
          q.show_result_mode === 'after_close' &&
          !(q.closes_at && new Date(q.closes_at).getTime() <= nowMs);
        if (list.length === 0) {
          quizScores[q.id] = {
            attempted: false,
            score: null,
            needsGrading: false,
            attemptsCount: 0,
            hidden: false,
          };
          continue;
        }
        const gradedAttempts = list.filter(
          (qa) => qa.total_score !== null && qa.needs_manual_grading === 0,
        );
        const bestScore =
          gradedAttempts.length > 0
            ? Math.max(...gradedAttempts.map((qa) => Number(qa.total_score)))
            : null;
        const needsGrading = list.some((qa) => qa.needs_manual_grading === 1);

        if (bestScore !== null && !hidden) {
          gradedSum += bestScore;
          gradedCount++;
        }

        quizScores[q.id] = {
          attempted: true,
          score: hidden ? null : bestScore,
          needsGrading,
          attemptsCount: list.length,
          hidden,
        };
      }

      const average = gradedCount > 0 ? Math.round((gradedSum / gradedCount) * 10) / 10 : null;
      return {
        studentId: st.id,
        identifier: st.identifier,
        fullName: st.full_name,
        submittedCount,
        totalAssignments: assignments.length,
        average,
        scores,
        quizScores,
      };
    });

    res.json({ class: cls, assignments, quizzes, rows });
  }),
);

assignmentsRouter.get(
  '/classes/:classId/gradebook/export.csv',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res
        .status(403)
        .json({ error: 'Hanya Guru pengampu atau Admin yang dapat mengekspor rekap nilai.' });
      return;
    }

    const cls = await queryOne<{ name: string }>('SELECT name FROM classes WHERE id = ?', classId);
    const assignments = await queryAll<{ id: number; title: string }>(
      'SELECT id, title FROM assignments WHERE class_id = ? ORDER BY due_at ASC',
      classId,
    );
    const quizzes = await queryAll<{ id: number; title: string }>(
      'SELECT id, title FROM quizzes WHERE class_id = ? AND is_published = 1 ORDER BY created_at ASC',
      classId,
    );
    const students = await queryAll<{ id: number; identifier: string; full_name: string }>(
      `SELECT u.id, u.identifier, u.full_name
       FROM class_enrollments ce
       JOIN users u ON u.id = ce.student_id
       WHERE ce.class_id = ?
       ORDER BY u.full_name ASC`,
      classId,
    );
    const submissions = await queryAll<{
      assignment_id: number;
      student_id: number;
      score: number | null;
      is_late: number;
    }>(
      `SELECT sub.assignment_id, sub.student_id, sub.score, sub.is_late
       FROM submissions sub
       JOIN assignments a ON a.id = sub.assignment_id
       WHERE a.class_id = ?`,
      classId,
    );
    const quizAttempts = await queryAll<{
      quiz_id: number;
      student_id: number;
      total_score: number | null;
      needs_manual_grading: number;
    }>(
      `SELECT qa.quiz_id, qa.student_id, qa.total_score, qa.needs_manual_grading
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       WHERE q.class_id = ? AND qa.status != 'in_progress'`,
      classId,
    );

    const subMap = new Map<string, (typeof submissions)[number]>();
    for (const s of submissions) {
      subMap.set(`${s.student_id}:${s.assignment_id}`, s);
    }

    const quizMap = new Map<string, (typeof quizAttempts)>();
    for (const qa of quizAttempts) {
      const key = `${qa.student_id}:${qa.quiz_id}`;
      const list = quizMap.get(key) || [];
      list.push(qa);
      quizMap.set(key, list);
    }

    const headers = [
      'NIS',
      'Nama Siswa',
      ...assignments.map((a) => a.title),
      ...quizzes.map((q) => `[Kuis] ${q.title}`),
      'Rata-Rata',
    ];
    const csvRows = students.map((st) => {
      let sum = 0;
      let count = 0;
      const cells = assignments.map((a) => {
        const sub = subMap.get(`${st.id}:${a.id}`);
        if (!sub) return 'Belum kumpul';
        if (sub.score === null) return sub.is_late ? 'Belum dinilai (Terlambat)' : 'Belum dinilai';
        sum += sub.score;
        count++;
        return sub.is_late ? `${sub.score} (Terlambat)` : String(sub.score);
      });
      const quizCells = quizzes.map((q) => {
        const list = quizMap.get(`${st.id}:${q.id}`) || [];
        if (list.length === 0) return 'Belum dikerjakan';
        const graded = list.filter(
          (qa) => qa.total_score !== null && qa.needs_manual_grading === 0,
        );
        if (graded.length === 0) return 'Menunggu penilaian';
        const best = Math.max(...graded.map((qa) => Number(qa.total_score)));
        sum += best;
        count++;
        return String(best);
      });
      const avg = count > 0 ? String(Math.round((sum / count) * 10) / 10) : '-';
      return [st.identifier, st.full_name, ...cells, ...quizCells, avg];
    });

    const csv = toCsv(headers, csvRows);
    const safeName = (cls?.name || 'kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rekap-nilai-${safeName}.csv"`);
    res.send(csv);
  }),
);
