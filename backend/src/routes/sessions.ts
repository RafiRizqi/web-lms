import { Router } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { createUploader, removeStoredFile, saveUploadedFile } from '../middleware/upload.js';
import { removeStoredFileIfUnreferenced } from '../utils/filesCleanup.js';
import { toCsv } from '../utils/csv.js';
import { asyncHandler } from '../utils/errors.js';
import { createNotifications, getClassStudentIds } from '../utils/notify.js';
import { emitToClass } from '../utils/realtime.js';
import { closeExpiredAttendanceSessions } from './classes.js';
import type { AttendanceStatus } from '../types.js';

export const sessionsRouter = Router();

const materialUpload = createUploader('materials');
const attendanceUpload = createUploader('attendance');

sessionsRouter.use(authenticate);

const guardMaterialUpload = asyncHandler(async (req, res, next) => {
  const sessionId = Number(req.params.sessionId);
  if (!Number.isInteger(sessionId)) {
    res.status(400).json({ error: 'ID pertemuan tidak valid.' });
    return;
  }
  const session = await queryOne<{ id: number; class_id: number }>(
    'SELECT id, class_id FROM sessions WHERE id = ?',
    sessionId,
  );
  if (!session) {
    res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
    return;
  }
  if (!(await canManageClass(req.user!, session.class_id))) {
    res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat menambah materi.' });
    return;
  }
  next();
});

const guardSelfAttendanceUpload = asyncHandler(async (req, res, next) => {
  const sessionId = Number(req.params.sessionId);
  if (!Number.isInteger(sessionId)) {
    res.status(400).json({ error: 'ID pertemuan tidak valid.' });
    return;
  }
  const session = await queryOne<{
    id: number;
    class_id: number;
    attendance_open: number;
    attendance_closes_at: string | null;
  }>(
    'SELECT id, class_id, attendance_open, attendance_closes_at FROM sessions WHERE id = ?',
    sessionId,
  );

  if (!session) {
    res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
    return;
  }
  if (!(await canAccessClass(req.user!, session.class_id))) {
    res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
    return;
  }
  if (session.attendance_open !== 1) {
    res.status(400).json({ error: 'Sesi absensi mandiri untuk pertemuan ini sedang ditutup.' });
    return;
  }
  if (session.attendance_closes_at && new Date(session.attendance_closes_at).getTime() < Date.now()) {
    await execute('UPDATE sessions SET attendance_open = 0 WHERE id = ?', sessionId);
    res.status(400).json({ error: 'Batas waktu absensi mandiri telah berakhir.' });
    return;
  }
  next();
});

// ---- SESSIONS (PERTEMUAN) ----

sessionsRouter.post(
  '/classes/:classId/sessions',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menambah pertemuan di kelas ini.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const sessionDate = typeof req.body?.sessionDate === 'string' ? req.body.sessionDate.trim() : '';
    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim() : '';
    let meetingNumber = Number(req.body?.meetingNumber);

    if (!title || !sessionDate) {
      res.status(400).json({ error: 'Judul pertemuan dan tanggal wajib diisi.' });
      return;
    }
    if (title.length > 200 || summary.length > 2000) {
      res
        .status(400)
        .json({ error: 'Judul pertemuan maksimal 200 karakter dan ringkasan 2000 karakter.' });
      return;
    }

    if (!Number.isInteger(meetingNumber) || meetingNumber < 1) {
      const last = await queryOne<{ max_num: number | null }>(
        'SELECT MAX(meeting_number) AS max_num FROM sessions WHERE class_id = ?',
        classId,
      );
      meetingNumber = (last?.max_num ?? 0) + 1;
    }

    const inserted = await execute(
      `INSERT INTO sessions (class_id, meeting_number, title, session_date, summary)
       VALUES (?, ?, ?, ?, ?)`,
      classId,
      meetingNumber,
      title,
      sessionDate,
      summary,
    );

    const session = await queryOne('SELECT * FROM sessions WHERE id = ?', inserted.lastInsertRowid);
    await emitToClass(classId, 'session:updated', {
      sessionId: inserted.lastInsertRowid,
      action: 'created',
    });
    res.status(201).json({ session });
  }),
);

sessionsRouter.patch(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.id);
    const existing = await queryOne<{
      id: number;
      class_id: number;
      meeting_number: number;
      title: string;
      session_date: string;
      summary: string;
    }>('SELECT * FROM sessions WHERE id = ?', sessionId);

    if (!existing) {
      res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
      return;
    }

    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah pertemuan ini.' });
      return;
    }

    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : existing.title;
    const sessionDate =
      typeof req.body?.sessionDate === 'string' && req.body.sessionDate.trim()
        ? req.body.sessionDate.trim()
        : existing.session_date;
    const summary =
      typeof req.body?.summary === 'string' ? req.body.summary.trim() : existing.summary;
    let meetingNumber = existing.meeting_number;
    if (req.body?.meetingNumber !== undefined) {
      const parsedNum = Number(req.body.meetingNumber);
      if (!Number.isInteger(parsedNum) || parsedNum < 1) {
        res.status(400).json({ error: 'Nomor pertemuan harus berupa bilangan bulat minimal 1.' });
        return;
      }
      meetingNumber = parsedNum;
    }

    if (title.length > 200 || summary.length > 2000) {
      res
        .status(400)
        .json({ error: 'Judul pertemuan maksimal 200 karakter dan ringkasan 2000 karakter.' });
      return;
    }

    await execute(
      `UPDATE sessions SET meeting_number = ?, title = ?, session_date = ?, summary = ? WHERE id = ?`,
      meetingNumber,
      title,
      sessionDate,
      summary,
      sessionId,
    );

    const updated = await queryOne('SELECT * FROM sessions WHERE id = ?', sessionId);
    await emitToClass(existing.class_id, 'session:updated', { sessionId, action: 'updated' });
    res.json({ session: updated });
  }),
);

sessionsRouter.delete(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.id);
    const existing = await queryOne<{ id: number; class_id: number }>(
      'SELECT id, class_id FROM sessions WHERE id = ?',
      sessionId,
    );
    if (!existing) {
      res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus pertemuan ini.' });
      return;
    }
    const filesToDelete: string[] = [];
    await runTransaction(async () => {
      const materials = await queryAll<{ id: number; file_path: string | null }>(
        'SELECT id, file_path FROM materials WHERE session_id = ?',
        sessionId,
      );
      const attendance = await queryAll<{ attachment_path: string | null }>(
        'SELECT attachment_path FROM attendance_records WHERE session_id = ?',
        sessionId,
      );
      for (const m of materials) {
        if (m.file_path) filesToDelete.push(m.file_path);
        await execute(
          "DELETE FROM comments WHERE target_type = 'material' AND target_id = ?",
          m.id,
        );
      }
      for (const ar of attendance) {
        if (ar.attachment_path) filesToDelete.push(ar.attachment_path);
      }
      await execute('DELETE FROM sessions WHERE id = ?', sessionId);
    });

    await Promise.all(filesToDelete.map((filePath) => removeStoredFileIfUnreferenced(filePath)));
    await emitToClass(existing.class_id, 'session:updated', { sessionId, action: 'deleted' });
    res.json({ message: 'Pertemuan berhasil dihapus.' });
  }),
);

// ---- MATERIALS ----

sessionsRouter.post(
  '/sessions/:sessionId/materials',
  guardMaterialUpload,
  materialUpload.single('file'),
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const session = (await queryOne<{ id: number; class_id: number }>(
      'SELECT id, class_id FROM sessions WHERE id = ?',
      sessionId,
    ))!;

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const externalUrlRaw =
      typeof req.body?.externalUrl === 'string' ? req.body.externalUrl.trim() : '';
    const externalUrl = externalUrlRaw.length > 0 ? externalUrlRaw : null;

    if (!title) {
      res.status(400).json({ error: 'Judul materi wajib diisi.' });
      return;
    }

    if (
      title.length > 200 ||
      content.length > 20000 ||
      (externalUrl && externalUrl.length > 1000)
    ) {
      res.status(400).json({ error: 'Judul, isi materi, atau tautan melebihi batas panjang.' });
      return;
    }

    if (externalUrl && !/^https?:\/\//i.test(externalUrl)) {
      res.status(400).json({ error: 'Tautan eksternal harus diawali dengan http:// atau https://.' });
      return;
    }

    let filePath: string | null = null;
    let fileName: string | null = null;
    let fileMime: string | null = null;

    if (req.file) {
      const saved = await saveUploadedFile('materials', req.file);
      filePath = saved.storedPath;
      fileName = saved.fileName;
      fileMime = saved.fileMime;
    }

    const inserted = await execute(
      `INSERT INTO materials (session_id, class_id, title, content, file_path, file_name, file_mime, external_url, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      sessionId,
      session.class_id,
      title,
      content,
      filePath,
      fileName,
      fileMime,
      externalUrl,
      req.user!.id,
    );

    const material = await queryOne(
      `SELECT m.*, u.full_name AS author_name
       FROM materials m
       JOIN users u ON u.id = m.created_by
       WHERE m.id = ?`,
      inserted.lastInsertRowid,
    );

    await emitToClass(session.class_id, 'material:updated', {
      sessionId,
      materialId: inserted.lastInsertRowid,
      action: 'created',
    });
    res.status(201).json({ material });
  }),
);

sessionsRouter.delete(
  '/materials/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<{ id: number; class_id: number; file_path: string | null }>(
      'SELECT id, class_id, file_path FROM materials WHERE id = ?',
      id,
    );
    if (!existing) {
      res.status(404).json({ error: 'Materi tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, existing.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus materi ini.' });
      return;
    }
    await runTransaction(async () => {
      await execute("DELETE FROM comments WHERE target_type = 'material' AND target_id = ?", id);
      await execute('DELETE FROM materials WHERE id = ?', id);
    });
    await removeStoredFileIfUnreferenced(existing.file_path);
    await emitToClass(existing.class_id, 'material:updated', { materialId: id, action: 'deleted' });
    res.json({ message: 'Materi berhasil dihapus.' });
  }),
);

sessionsRouter.post(
  '/materials/:id/completion',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const materialId = Number(req.params.id);
    if (!Number.isInteger(materialId)) {
      res.status(400).json({ error: 'ID materi tidak valid.' });
      return;
    }

    const mat = await queryOne<{ id: number; class_id: number }>(
      'SELECT id, class_id FROM materials WHERE id = ?',
      materialId,
    );
    if (!mat) {
      res.status(404).json({ error: 'Materi tidak ditemukan.' });
      return;
    }
    if (!(await canAccessClass(req.user!, mat.class_id))) {
      res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
      return;
    }

    const completed = req.body?.completed !== false;
    let completedAt: string | null = null;
    if (completed) {
      completedAt = new Date().toISOString();
      await execute(
        `INSERT INTO material_completions (material_id, student_id, completed_at)
         VALUES (?, ?, ?)
         ON CONFLICT(material_id, student_id) DO UPDATE SET completed_at = excluded.completed_at`,
        materialId,
        req.user!.id,
        completedAt,
      );
    } else {
      await execute(
        'DELETE FROM material_completions WHERE material_id = ? AND student_id = ?',
        materialId,
        req.user!.id,
      );
    }

    await emitToClass(mat.class_id, 'material:updated', {
      materialId,
      studentId: req.user!.id,
      action: 'completion',
    });
    res.json({ materialId, completed, completedAt });
  }),
);

sessionsRouter.get(
  '/materials/:id/completions',
  asyncHandler(async (req, res) => {
    const materialId = Number(req.params.id);
    if (!Number.isInteger(materialId)) {
      res.status(400).json({ error: 'ID materi tidak valid.' });
      return;
    }

    const mat = await queryOne<{ id: number; class_id: number; title: string }>(
      'SELECT id, class_id, title FROM materials WHERE id = ?',
      materialId,
    );
    if (!mat) {
      res.status(404).json({ error: 'Materi tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, mat.class_id))) {
      res.status(403).json({
        error: 'Hanya Guru pengampu atau Admin yang dapat memantau pembaca materi.',
      });
      return;
    }

    const students = await queryAll<{
      student_id: number;
      identifier: string;
      full_name: string;
      completed_at: string | null;
    }>(
      `SELECT u.id AS student_id, u.identifier, u.full_name, mc.completed_at
       FROM class_enrollments ce
       JOIN users u ON u.id = ce.student_id
       LEFT JOIN material_completions mc ON mc.material_id = ? AND mc.student_id = u.id
       WHERE ce.class_id = ?
       ORDER BY CASE WHEN mc.completed_at IS NOT NULL THEN 0 ELSE 1 END, u.full_name ASC`,
      materialId,
      mat.class_id,
    );

    const completedCount = students.filter((s) => s.completed_at !== null).length;
    res.json({
      materialId: mat.id,
      title: mat.title,
      totalStudents: students.length,
      completedCount,
      students,
    });
  }),
);

sessionsRouter.post(
  '/materials/:id/copy',
  asyncHandler(async (req, res) => {
    const materialId = Number(req.params.id);
    if (!Number.isInteger(materialId)) {
      res.status(400).json({ error: 'ID materi tidak valid.' });
      return;
    }

    const source = await queryOne<{
      id: number;
      class_id: number;
      session_id: number;
      title: string;
      content: string;
      file_path: string | null;
      file_name: string | null;
      file_mime: string | null;
      external_url: string | null;
    }>('SELECT * FROM materials WHERE id = ?', materialId);
    if (!source) {
      res.status(404).json({ error: 'Materi tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, source.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menyalin materi ini.' });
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

    const sourceSession = await queryOne<{ meeting_number: number; title: string }>(
      'SELECT meeting_number, title FROM sessions WHERE id = ?',
      source.session_id,
    );
    const desiredMeeting = sourceSession?.meeting_number ?? 1;
    const todayDate = new Date().toISOString().slice(0, 10);

    for (const tid of targetClassIds) {
      let targetSession = await queryOne<{ id: number }>(
        'SELECT id FROM sessions WHERE class_id = ? AND meeting_number = ? LIMIT 1',
        tid,
        desiredMeeting,
      );
      if (!targetSession) {
        targetSession = await queryOne<{ id: number }>(
          'SELECT id FROM sessions WHERE class_id = ? ORDER BY meeting_number DESC LIMIT 1',
          tid,
        );
      }
      let targetSessionId: number;
      if (targetSession) {
        targetSessionId = targetSession.id;
      } else {
        const createdSess = await execute(
          `INSERT INTO sessions (class_id, meeting_number, title, session_date, summary)
           VALUES (?, 1, ?, ?, '')`,
          tid,
          sourceSession?.title || 'Pertemuan 1',
          todayDate,
        );
        targetSessionId = createdSess.lastInsertRowid;
      }

      await execute(
        `INSERT INTO materials (session_id, class_id, title, content, file_path, file_name, file_mime, external_url, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        targetSessionId,
        tid,
        source.title,
        source.content,
        source.file_path,
        source.file_name,
        source.file_mime,
        source.external_url,
        req.user!.id,
      );

      await emitToClass(tid, 'material:updated', { action: 'copied' });
    }

    res.status(201).json({
      copiedCount: targetClassIds.length,
      targetClassIds,
      message: `Materi berhasil disalin ke ${targetClassIds.length} kelas.`,
    });
  }),
);

// ---- ATTENDANCE (HYBRID) ----

sessionsRouter.patch(
  '/sessions/:sessionId/attendance-window',
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const session = await queryOne<{
      id: number;
      class_id: number;
      meeting_number: number;
      title: string;
    }>('SELECT id, class_id, meeting_number, title FROM sessions WHERE id = ?', sessionId);

    if (!session) {
      res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
      return;
    }

    if (!(await canManageClass(req.user!, session.class_id))) {
      res
        .status(403)
        .json({ error: 'Hanya Guru pengampu atau Admin yang dapat membuka/menutup absensi.' });
      return;
    }

    const open = Boolean(req.body?.open);
    const durationMinutes = Number(req.body?.durationMinutes || 60);
    let closesAt: string | null = null;

    if (open) {
      if (typeof req.body?.closesAt === 'string' && req.body.closesAt.trim()) {
        closesAt = req.body.closesAt.trim();
      } else {
        const clamped = Math.max(
          5,
          Math.min(720, Number.isFinite(durationMinutes) ? durationMinutes : 60),
        );
        closesAt = new Date(Date.now() + clamped * 60 * 1000).toISOString();
      }
    }

    await execute(
      'UPDATE sessions SET attendance_open = ?, attendance_closes_at = ? WHERE id = ?',
      open ? 1 : 0,
      closesAt,
      sessionId,
    );

    if (open) {
      const cls = await queryOne<{ name: string }>(
        'SELECT name FROM classes WHERE id = ?',
        session.class_id,
      );
      const studentIds = await getClassStudentIds(session.class_id);
      await createNotifications(
        studentIds,
        'attendance_open',
        `Absensi dibuka: ${cls?.name || 'Kelas'}`,
        `Pertemuan ${session.meeting_number} (${session.title}) membuka absensi mandiri.`,
        `/kelas/${session.class_id}?tab=absensi`,
      );
    }

    const updated = await queryOne('SELECT * FROM sessions WHERE id = ?', sessionId);
    await emitToClass(session.class_id, 'attendance:updated', {
      sessionId,
      action: 'window',
      open,
    });
    res.json({ session: updated });
  }),
);

sessionsRouter.get(
  '/sessions/:sessionId/attendance',
  asyncHandler(async (req, res) => {
    await closeExpiredAttendanceSessions();
    const sessionId = Number(req.params.sessionId);
    const session = await queryOne<{
      id: number;
      class_id: number;
      meeting_number: number;
      title: string;
      session_date: string;
      attendance_open: number;
      attendance_closes_at: string | null;
    }>('SELECT * FROM sessions WHERE id = ?', sessionId);

    if (!session) {
      res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
      return;
    }

    if (!(await canAccessClass(req.user!, session.class_id))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke pertemuan ini.' });
      return;
    }

    if (req.user!.role === 'student') {
      const record =
        (await queryOne(
          'SELECT * FROM attendance_records WHERE session_id = ? AND student_id = ?',
          sessionId,
          req.user!.id,
        )) || null;
      res.json({ session, myRecord: record });
      return;
    }

    const rows = await queryAll(
      `SELECT u.id AS student_id, u.identifier, u.full_name,
              ar.id AS record_id, ar.status, ar.note, ar.attachment_path, ar.attachment_name,
              ar.marked_via, ar.updated_at
       FROM class_enrollments ce
       JOIN users u ON u.id = ce.student_id
       LEFT JOIN attendance_records ar ON ar.session_id = ? AND ar.student_id = u.id
       WHERE ce.class_id = ?
       ORDER BY u.full_name ASC`,
      sessionId,
      session.class_id,
    );

    res.json({ session, records: rows });
  }),
);

sessionsRouter.post(
  '/sessions/:sessionId/attendance/self',
  requireRole('student'),
  guardSelfAttendanceUpload,
  attendanceUpload.single('attachment'),
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const session = (await queryOne<{
      id: number;
      class_id: number;
    }>('SELECT id, class_id FROM sessions WHERE id = ?', sessionId))!;

    const status =
      typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!['hadir', 'izin', 'sakit'].includes(status)) {
      res.status(400).json({ error: 'Pilih status kehadiran: Hadir, Izin, atau Sakit.' });
      return;
    }

    if ((status === 'izin' || status === 'sakit') && !note) {
      res.status(400).json({ error: 'Alasan singkat wajib diisi saat memilih Izin atau Sakit.' });
      return;
    }

    if (note.length > 1000) {
      res.status(400).json({ error: 'Catatan alasan maksimal 1000 karakter.' });
      return;
    }

    const existing = await queryOne<{
      attachment_path: string | null;
      attachment_name: string | null;
    }>(
      'SELECT attachment_path, attachment_name FROM attendance_records WHERE session_id = ? AND student_id = ?',
      sessionId,
      req.user!.id,
    );

    let attachmentPath = existing?.attachment_path ?? null;
    let attachmentName = existing?.attachment_name ?? null;
    let uploadedNewFile = false;

    if (req.file) {
      const saved = await saveUploadedFile('attendance', req.file);
      attachmentPath = saved.storedPath;
      attachmentName = saved.fileName;
      uploadedNewFile = true;
    }

    const nowIso = new Date().toISOString();
    await execute(
      `INSERT INTO attendance_records
         (session_id, student_id, status, note, attachment_path, attachment_name, marked_by, marked_via, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'self', ?)
       ON CONFLICT(session_id, student_id) DO UPDATE SET
         status = excluded.status,
         note = excluded.note,
         attachment_path = excluded.attachment_path,
         attachment_name = excluded.attachment_name,
         marked_by = excluded.marked_by,
         marked_via = 'self',
         updated_at = excluded.updated_at`,
      sessionId,
      req.user!.id,
      status,
      note,
      attachmentPath,
      attachmentName,
      req.user!.id,
      nowIso,
    );

    if (uploadedNewFile && existing?.attachment_path) {
      await removeStoredFile(existing.attachment_path);
    }

    const saved = await queryOne(
      'SELECT * FROM attendance_records WHERE session_id = ? AND student_id = ?',
      sessionId,
      req.user!.id,
    );
    await emitToClass(session.class_id, 'attendance:updated', {
      sessionId,
      studentId: req.user!.id,
      action: 'self',
    });
    res.json({ record: saved, message: 'Absensi Anda berhasil dicatat.' });
  }),
);

sessionsRouter.put(
  '/sessions/:sessionId/attendance/manual',
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const session = await queryOne<{ id: number; class_id: number }>(
      'SELECT id, class_id FROM sessions WHERE id = ?',
      sessionId,
    );
    if (!session) {
      res.status(404).json({ error: 'Pertemuan tidak ditemukan.' });
      return;
    }
    if (!(await canManageClass(req.user!, session.class_id))) {
      res
        .status(403)
        .json({ error: 'Hanya Guru pengampu atau Admin yang dapat mengubah absensi manual.' });
      return;
    }

    const entries = Array.isArray(req.body?.records) ? req.body.records : [];
    if (entries.length === 0) {
      res.status(400).json({ error: 'Tidak ada data absensi yang dikirim.' });
      return;
    }

    const validStatuses = new Set<AttendanceStatus>(['hadir', 'izin', 'sakit', 'alpha']);
    const nowIso = new Date().toISOString();
    let updated = 0;

    await runTransaction(async () => {
      for (const item of entries) {
        const studentId = Number(item?.studentId);
        const status =
          typeof item?.status === 'string'
            ? (item.status.toLowerCase() as AttendanceStatus)
            : null;
        const note = typeof item?.note === 'string' ? item.note.trim() : '';

        if (!Number.isInteger(studentId) || !status || !validStatuses.has(status)) {
          continue;
        }

        const enrolled = await queryOne(
          'SELECT id FROM class_enrollments WHERE class_id = ? AND student_id = ?',
          session.class_id,
          studentId,
        );
        if (!enrolled) continue;

        await execute(
          `INSERT INTO attendance_records (session_id, student_id, status, note, marked_by, marked_via, updated_at)
           VALUES (?, ?, ?, ?, ?, 'teacher', ?)
           ON CONFLICT(session_id, student_id) DO UPDATE SET
             status = excluded.status,
             note = CASE WHEN excluded.note != '' THEN excluded.note ELSE attendance_records.note END,
             marked_by = excluded.marked_by,
             marked_via = 'teacher',
             updated_at = excluded.updated_at`,
          sessionId,
          studentId,
          status,
          note,
          req.user!.id,
          nowIso,
        );
        updated++;
      }
    });

    await emitToClass(session.class_id, 'attendance:updated', { sessionId, action: 'manual' });
    res.json({ updated, message: `Status kehadiran ${updated} siswa berhasil disimpan.` });
  }),
);

sessionsRouter.get(
  '/classes/:classId/attendance-recap',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canAccessClass(req.user!, classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke kelas ini.' });
      return;
    }

    const sessions = await queryAll<{
      id: number;
      meeting_number: number;
      title: string;
      session_date: string;
    }>(
      'SELECT id, meeting_number, title, session_date FROM sessions WHERE class_id = ? ORDER BY meeting_number ASC',
      classId,
    );
    const totalSessions = sessions.length;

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

    const records = await queryAll<{
      session_id: number;
      student_id: number;
      status: AttendanceStatus;
    }>(
      `SELECT ar.session_id, ar.student_id, ar.status
       FROM attendance_records ar
       JOIN sessions s ON s.id = ar.session_id
       WHERE s.class_id = ?`,
      classId,
    );

    const map = new Map<string, AttendanceStatus>();
    for (const r of records) {
      map.set(`${r.student_id}:${r.session_id}`, r.status);
    }

    const recap = students.map((st) => {
      let hadir = 0;
      let izin = 0;
      let sakit = 0;
      let alpha = 0;
      let belum = 0;
      const perSession: Record<number, AttendanceStatus | null> = {};

      for (const s of sessions) {
        const status = map.get(`${st.id}:${s.id}`) || null;
        perSession[s.id] = status;
        if (status === 'hadir') hadir++;
        else if (status === 'izin') izin++;
        else if (status === 'sakit') sakit++;
        else if (status === 'alpha') alpha++;
        else belum++;
      }

      const percentage = totalSessions > 0 ? Math.round((hadir / totalSessions) * 100) : 0;

      return {
        studentId: st.id,
        identifier: st.identifier,
        fullName: st.full_name,
        hadir,
        izin,
        sakit,
        alpha,
        belum,
        percentage,
        perSession,
      };
    });

    if (req.query.format === 'csv' && (await canManageClass(req.user!, classId))) {
      const cls = await queryOne<{ name: string }>('SELECT name FROM classes WHERE id = ?', classId);
      const headers = [
        'NIS',
        'Nama Siswa',
        'Hadir',
        'Izin',
        'Sakit',
        'Alpha',
        'Belum Dicatat',
        'Persentase Hadir (%)',
      ];
      const csvRows = recap.map((r) => [
        r.identifier,
        r.fullName,
        r.hadir,
        r.izin,
        r.sakit,
        r.alpha,
        r.belum,
        `${r.percentage}%`,
      ]);
      const csv = toCsv(headers, csvRows);
      const safeName = (cls?.name || 'kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="rekap-absensi-${safeName}.csv"`);
      res.send(csv);
      return;
    }

    res.json({ totalSessions, sessions, recap });
  }),
);
