import { Router } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { createUploader, removeStoredFile, saveUploadedFile } from '../middleware/upload.js';
import { removeStoredFileIfUnreferenced } from '../utils/filesCleanup.js';
import { toCsv } from '../utils/csv.js';
import { asyncHandler } from '../utils/errors.js';
import { computeClassGradebook } from '../utils/grading.js';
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
  const existing = await queryOne<{ score: number | null; revision_requested: number }>(
    'SELECT score, revision_requested FROM submissions WHERE assignment_id = ? AND student_id = ?',
    assignmentId,
    req.user!.id,
  );
  if (existing && existing.score !== null && existing.revision_requested !== 1) {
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

    await Promise.all(filesToDelete.map((filePath) => removeStoredFileIfUnreferenced(filePath)));
    await emitToClass(existing.class_id, 'assignment:updated', {
      assignmentId: id,
      action: 'deleted',
    });
    res.json({ message: 'Tugas berhasil dihapus.' });
  }),
);

assignmentsRouter.post(
  '/assignments/:id/copy',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID tugas tidak valid.' });
      return;
    }
    const source = await queryOne<{
      id: number;
      class_id: number;
      session_id: number | null;
      title: string;
      instructions: string;
      attachment_path: string | null;
      attachment_name: string | null;
      due_at: string;
      max_score: number;
    }>('SELECT * FROM assignments WHERE id = ?', id);
    if (!source) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, source.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menyalin tugas ini.' });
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

    let dueAt = source.due_at;
    if (typeof req.body?.dueAt === 'string' && req.body.dueAt.trim()) {
      const parsed = new Date(req.body.dueAt.trim());
      if (Number.isNaN(parsed.getTime())) {
        res.status(400).json({ error: 'Format batas waktu baru tidak valid.' });
        return;
      }
      dueAt = parsed.toISOString();
    }

    let sourceMeetingNum: number | null = null;
    if (source.session_id) {
      const s = await queryOne<{ meeting_number: number }>(
        'SELECT meeting_number FROM sessions WHERE id = ?',
        source.session_id,
      );
      sourceMeetingNum = s?.meeting_number ?? null;
    }

    for (const tid of targetClassIds) {
      let targetSessionId: number | null = null;
      if (sourceMeetingNum !== null) {
        const ts = await queryOne<{ id: number }>(
          'SELECT id FROM sessions WHERE class_id = ? AND meeting_number = ? LIMIT 1',
          tid,
          sourceMeetingNum,
        );
        targetSessionId = ts?.id ?? null;
      }

      await execute(
        `INSERT INTO assignments (class_id, session_id, title, instructions, attachment_path, attachment_name, due_at, max_score, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        tid,
        targetSessionId,
        source.title,
        source.instructions,
        source.attachment_path,
        source.attachment_name,
        dueAt,
        source.max_score,
        req.user!.id,
      );

      const cls = await queryOne<{ name: string }>('SELECT name FROM classes WHERE id = ?', tid);
      const studentIds = await getClassStudentIds(tid);
      await createNotifications(
        studentIds,
        'assignment_new',
        `Tugas baru: ${source.title}`,
        `${cls?.name || 'Kelas'} menerbitkan tugas baru.`,
        `/kelas/${tid}?tab=tugas`,
      );
      await emitToClass(tid, 'assignment:updated', { action: 'copied' });
    }

    res.status(201).json({
      copiedCount: targetClassIds.length,
      targetClassIds,
      message: `Tugas berhasil disalin ke ${targetClassIds.length} kelas.`,
    });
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
              sub.submitted_at, sub.is_late, sub.score, sub.feedback, sub.graded_at,
              sub.revision_requested, sub.revision_note, sub.revision_count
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
      is_late: number;
      revision_requested: number;
      revision_count: number;
    }>(
      'SELECT id, file_path, file_name, score, is_late, revision_requested, revision_count FROM submissions WHERE assignment_id = ? AND student_id = ?',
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
    const isRevision = existing?.revision_requested === 1;
    const dueTime = new Date(assignment.due_at).getTime();
    const isLate = isRevision
      ? existing.is_late
      : Number.isFinite(dueTime) && now.getTime() > dueTime
        ? 1
        : 0;
    const nextRevisionCount = isRevision
      ? Number(existing.revision_count || 0) + 1
      : Number(existing?.revision_count || 0);

    await execute(
      `INSERT INTO submissions
         (assignment_id, student_id, text_answer, link_url, file_path, file_name, submitted_at, is_late, revision_requested, revision_note, revision_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?)
       ON CONFLICT(assignment_id, student_id) DO UPDATE SET
         text_answer = excluded.text_answer,
         link_url = excluded.link_url,
         file_path = excluded.file_path,
         file_name = excluded.file_name,
         submitted_at = excluded.submitted_at,
         is_late = excluded.is_late,
         revision_requested = 0,
         revision_note = '',
         revision_count = excluded.revision_count`,
      assignmentId,
      req.user!.id,
      textAnswer,
      linkUrl,
      filePath,
      fileName,
      now.toISOString(),
      isLate,
      nextRevisionCount,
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
      action: isRevision ? 'revision_submitted' : 'submitted',
    });

    res.json({
      submission: saved,
      message: isRevision
        ? 'Revisi tugas berhasil dikirim.'
        : isLate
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
       SET score = ?, feedback = ?, revision_requested = 0, revision_note = '', graded_by = ?, graded_at = ?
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

assignmentsRouter.patch(
  '/submissions/:id/request-revision',
  asyncHandler(async (req, res) => {
    const submissionId = Number(req.params.id);
    const sub = await queryOne<{
      id: number;
      assignment_id: number;
      student_id: number;
      class_id: number;
      assignment_title: string;
    }>(
      `SELECT sub.id, sub.assignment_id, sub.student_id, a.class_id, a.title AS assignment_title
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
      res.status(403).json({
        error: 'Hanya Guru pengampu atau Admin yang dapat meminta revisi tugas.',
      });
      return;
    }

    const revisionNote =
      typeof req.body?.revisionNote === 'string' ? req.body.revisionNote.trim() : '';
    if (!revisionNote || revisionNote.length > 2000) {
      res.status(400).json({
        error: 'Tuliskan catatan revisi yang jelas untuk siswa (maksimal 2000 karakter).',
      });
      return;
    }

    await execute(
      `UPDATE submissions
       SET revision_requested = 1, revision_note = ?, score = NULL, graded_by = NULL, graded_at = NULL
       WHERE id = ?`,
      revisionNote,
      submissionId,
    );

    await createNotifications(
      [sub.student_id],
      'assignment_revision',
      `Perlu revisi: ${sub.assignment_title}`,
      `Guru meminta revisi pada tugas Anda: ${revisionNote.slice(0, 140)}`,
      `/kelas/${sub.class_id}?tab=tugas`,
    );

    const updated = await queryOne('SELECT * FROM submissions WHERE id = ?', submissionId);
    await emitToClass(sub.class_id, 'assignment:updated', {
      assignmentId: sub.assignment_id,
      submissionId,
      studentId: sub.student_id,
      action: 'revision_requested',
    });
    res.json({ submission: updated, message: 'Permintaan revisi berhasil dikirim ke siswa.' });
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

    const gb = await computeClassGradebook(classId, {
      viewerRole: req.user!.role,
      viewerId: req.user!.id,
    });
    if (!gb) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    res.json({
      class: {
        id: gb.class.id,
        name: gb.class.name,
        subject: gb.class.subject,
      },
      gradingConfig: gb.gradingConfig,
      assignments: gb.assignments,
      quizzes: gb.quizzes,
      analytics: gb.analytics,
      rows: gb.rows,
    });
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

    const gb = await computeClassGradebook(classId, {
      viewerRole: req.user!.role,
      viewerId: req.user!.id,
    });
    if (!gb) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    const headers = [
      'NIS',
      'Nama Siswa',
      ...gb.assignments.map((a) => a.title),
      ...gb.quizzes.map((q) => `[Kuis] ${q.title}`),
      'Nilai Tugas',
      'Nilai Kuis',
      'Nilai Kehadiran',
      'Nilai Akhir',
      'Predikat',
      'Status KKM',
      'Catatan Guru',
    ];
    const csvRows = gb.rows.map((row) => {
      const cells = gb.assignments.map((a) => {
        const sc = row.scores[a.id];
        if (!sc || !sc.submitted) return 'Belum kumpul';
        if (sc.score === null) return sc.isLate ? 'Belum dinilai (Terlambat)' : 'Belum dinilai';
        return sc.isLate ? `${sc.score} (Terlambat)` : String(sc.score);
      });
      const quizCells = gb.quizzes.map((q) => {
        const qc = row.quizScores[q.id];
        if (!qc || !qc.attempted) return 'Belum dikerjakan';
        if (qc.needsGrading || qc.score === null) return 'Menunggu penilaian';
        return String(qc.score);
      });
      const statusKkm =
        row.passedKkm === null ? '-' : row.passedKkm ? 'Tuntas' : 'Belum Tuntas';
      return [
        row.identifier,
        row.fullName,
        ...cells,
        ...quizCells,
        row.assignmentScore ?? '-',
        row.quizScore ?? '-',
        row.attendanceScore ?? '-',
        row.finalScore ?? '-',
        row.predicate ?? '-',
        statusKkm,
        row.reportNote || '',
      ];
    });

    const csv = toCsv(headers, csvRows);
    const safeName = (gb.class.name || 'kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rekap-nilai-${safeName}.csv"`);
    res.send(csv);
  }),
);
