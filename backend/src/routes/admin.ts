import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { execute, queryAll, queryOne, runTransaction } from '../db/connection.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { removeStoredFileIfUnreferenced } from '../utils/filesCleanup.js';
import { generateJoinCode, parseCsvRows } from '../utils/csv.js';
import { asyncHandler } from '../utils/errors.js';
import type { UserRole } from '../types.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin'));

// ---- USERS ----

adminRouter.get(
  '/users',
  asyncHandler(async (req, res) => {
    const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (role && ['admin', 'teacher', 'student'].includes(role)) {
      conditions.push('role = ?');
      params.push(role);
    }

    if (search) {
      conditions.push(
        "(LOWER(identifier) LIKE LOWER(?) OR LOWER(full_name) LIKE LOWER(?) OR LOWER(COALESCE(email, '')) LIKE LOWER(?))",
      );
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const users = await queryAll(
      `SELECT id, identifier, full_name, role, email, is_active, created_at
       FROM users ${where}
       ORDER BY role ASC, full_name ASC`,
      ...params,
    );

    res.json({ users });
  }),
);

adminRouter.post(
  '/users',
  asyncHandler(async (req, res) => {
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const role = req.body?.role as UserRole;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const email = emailRaw.length > 0 ? emailRaw : null;

    if (!identifier || !fullName || !['admin', 'teacher', 'student'].includes(role)) {
      res.status(400).json({ error: 'NIS/NIP/username, nama lengkap, dan peran wajib diisi.' });
      return;
    }

    if (identifier.length > 64 || fullName.length > 120) {
      res
        .status(400)
        .json({ error: 'Identifier maksimal 64 karakter dan nama maksimal 120 karakter.' });
      return;
    }

    if (email && (email.length > 160 || !EMAIL_RE.test(email))) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }

    if (password.trim().length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi awal minimal 6 karakter (bukan hanya spasi).' });
      return;
    }

    const existing = await queryOne(
      'SELECT id FROM users WHERE LOWER(identifier) = LOWER(?)',
      identifier,
    );
    if (existing) {
      res.status(409).json({ error: `Identifier "${identifier}" sudah terdaftar.` });
      return;
    }

    const hash = bcrypt.hashSync(password, 10);
    const result = await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      identifier,
      fullName,
      role,
      email,
      hash,
    );

    const created = await queryOne(
      'SELECT id, identifier, full_name, role, email, is_active, created_at FROM users WHERE id = ?',
      result.lastInsertRowid,
    );
    res.status(201).json({ user: created });
  }),
);

adminRouter.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID pengguna tidak valid.' });
      return;
    }

    const target = await queryOne<{
      id: number;
      identifier: string;
      full_name: string;
      role: UserRole;
      email: string | null;
      is_active: number;
    }>('SELECT id, identifier, full_name, role, email, is_active FROM users WHERE id = ?', id);

    if (!target) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const identifier =
      typeof req.body?.identifier === 'string' && req.body.identifier.trim()
        ? req.body.identifier.trim()
        : target.identifier;
    const fullName =
      typeof req.body?.fullName === 'string' && req.body.fullName.trim()
        ? req.body.fullName.trim()
        : target.full_name;
    const role =
      typeof req.body?.role === 'string' && ['admin', 'teacher', 'student'].includes(req.body.role)
        ? (req.body.role as UserRole)
        : target.role;
    const email =
      req.body?.email === undefined
        ? target.email
        : typeof req.body.email === 'string' && req.body.email.trim()
          ? req.body.email.trim()
          : null;
    const isActive =
      typeof req.body?.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : target.is_active;

    if (identifier.length > 64 || fullName.length > 120) {
      res
        .status(400)
        .json({ error: 'Identifier maksimal 64 karakter dan nama maksimal 120 karakter.' });
      return;
    }

    if (email && (email.length > 160 || !EMAIL_RE.test(email))) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }

    if (id === req.user!.id && (isActive === 0 || role !== 'admin')) {
      res.status(400).json({
        error: 'Anda tidak dapat menonaktifkan atau mencabut peran Admin milik sendiri.',
      });
      return;
    }

    const conflict = await queryOne(
      'SELECT id FROM users WHERE LOWER(identifier) = LOWER(?) AND id != ?',
      identifier,
      id,
    );
    if (conflict) {
      res.status(409).json({ error: `Identifier "${identifier}" sudah digunakan akun lain.` });
      return;
    }

    await execute(
      `UPDATE users
       SET identifier = ?, full_name = ?, role = ?, email = ?, is_active = ?
       WHERE id = ?`,
      identifier,
      fullName,
      role,
      email,
      isActive,
      id,
    );

    const updated = await queryOne(
      'SELECT id, identifier, full_name, role, email, is_active, created_at FROM users WHERE id = ?',
      id,
    );
    res.json({ user: updated });
  }),
);

adminRouter.post(
  '/users/:id/reset-password',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID pengguna tidak valid.' });
      return;
    }

    if (newPassword.trim().length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter (bukan hanya spasi).' });
      return;
    }

    const target = await queryOne<{ id: number; full_name: string }>(
      'SELECT id, full_name FROM users WHERE id = ?',
      id,
    );
    if (!target) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const hash = bcrypt.hashSync(newPassword, 10);
    await execute(
      'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?',
      hash,
      id,
    );
    res.json({ message: `Kata sandi untuk ${target.full_name} berhasil direset.` });
  }),
);

adminRouter.post(
  '/users/import-csv',
  asyncHandler(async (req, res) => {
    const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
    if (!csvText.trim()) {
      res
        .status(400)
        .json({ error: 'Isi CSV kosong. Pastikan file berisi header dan minimal satu baris data.' });
      return;
    }

    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      res.status(400).json({ error: 'CSV harus memiliki baris header dan minimal 1 baris data.' });
      return;
    }

    const header = rows[0].map((h) => h.toLowerCase().trim());
    const idxIdentifier = header.findIndex((h) =>
      ['identifier', 'nis', 'nip', 'username'].includes(h),
    );
    const idxName = header.findIndex((h) =>
      ['full_name', 'fullname', 'nama', 'nama_lengkap'].includes(h),
    );
    const idxRole = header.findIndex((h) => ['role', 'peran'].includes(h));
    const idxPassword = header.findIndex((h) => ['password', 'kata_sandi', 'sandi'].includes(h));
    const idxEmail = header.findIndex((h) => h === 'email');

    if (idxIdentifier === -1 || idxName === -1 || idxRole === -1 || idxPassword === -1) {
      res.status(400).json({
        error:
          'Header CSV wajib memuat kolom: identifier (atau nis/nip), full_name (atau nama), role (atau peran), dan password.',
      });
      return;
    }

    const roleMap: Record<string, UserRole> = {
      admin: 'admin',
      teacher: 'teacher',
      guru: 'teacher',
      student: 'student',
      siswa: 'student',
    };

    let imported = 0;
    const errors: Array<{ row: number; identifier: string; reason: string }> = [];

    for (let i = 1; i < rows.length; i++) {
      const line = rows[i];
      const rowNumber = i + 1;
      const identifier = (line[idxIdentifier] || '').trim();
      const fullName = (line[idxName] || '').trim();
      const rawRole = (line[idxRole] || '').trim().toLowerCase();
      const role = roleMap[rawRole];
      const password = (line[idxPassword] || '').trim();
      const email = idxEmail >= 0 && line[idxEmail]?.trim() ? line[idxEmail].trim() : null;

      if (!identifier || !fullName) {
        errors.push({
          row: rowNumber,
          identifier: identifier || '-',
          reason: 'Identifier atau nama lengkap kosong.',
        });
        continue;
      }
      if (identifier.length > 64 || fullName.length > 120) {
        errors.push({
          row: rowNumber,
          identifier,
          reason: 'Identifier > 64 atau nama > 120 karakter.',
        });
        continue;
      }
      if (!role) {
        errors.push({
          row: rowNumber,
          identifier,
          reason: `Peran "${rawRole}" tidak dikenali (gunakan admin/guru/siswa).`,
        });
        continue;
      }
      if (email && (email.length > 160 || !EMAIL_RE.test(email))) {
        errors.push({ row: rowNumber, identifier, reason: 'Format email tidak valid.' });
        continue;
      }
      if (password.trim().length < 6 || password.length > 128) {
        errors.push({
          row: rowNumber,
          identifier,
          reason: 'Kata sandi minimal 6 karakter (bukan spasi).',
        });
        continue;
      }
      const exists = await queryOne(
        'SELECT id FROM users WHERE LOWER(identifier) = LOWER(?)',
        identifier,
      );
      if (exists) {
        errors.push({ row: rowNumber, identifier, reason: 'Identifier sudah terdaftar.' });
        continue;
      }

      const hash = bcrypt.hashSync(password, 10);
      await execute(
        `INSERT INTO users (identifier, full_name, role, email, password_hash)
         VALUES (?, ?, ?, ?, ?)`,
        identifier,
        fullName,
        role,
        email,
        hash,
      );
      imported++;
    }

    res.json({ imported, failed: errors.length, errors });
  }),
);

// ---- ACADEMIC TERMS ----

adminRouter.get(
  '/terms',
  asyncHandler(async (_req, res) => {
    const terms = await queryAll(
      `SELECT t.*,
        (SELECT COUNT(*) FROM classes c WHERE c.term_id = t.id) AS class_count
       FROM academic_terms t
       ORDER BY t.is_active DESC, t.start_date DESC`,
    );
    res.json({ terms });
  }),
);

adminRouter.post(
  '/terms',
  asyncHandler(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate.trim() : '';
    const endDate = typeof req.body?.endDate === 'string' ? req.body.endDate.trim() : '';
    const isActive = Boolean(req.body?.isActive);

    if (!name || !startDate || !endDate) {
      res
        .status(400)
        .json({ error: 'Nama semester, tanggal mulai, dan tanggal selesai wajib diisi.' });
      return;
    }

    const existing = await queryOne('SELECT id FROM academic_terms WHERE name = ?', name);
    if (existing) {
      res.status(409).json({ error: `Semester "${name}" sudah ada.` });
      return;
    }

    const termId = await runTransaction(async () => {
      if (isActive) {
        await execute('UPDATE academic_terms SET is_active = 0');
      }
      const inserted = await execute(
        `INSERT INTO academic_terms (name, start_date, end_date, is_active)
         VALUES (?, ?, ?, ?)`,
        name,
        startDate,
        endDate,
        isActive ? 1 : 0,
      );
      return inserted.lastInsertRowid;
    });

    const term = await queryOne('SELECT * FROM academic_terms WHERE id = ?', termId);
    res.status(201).json({ term });
  }),
);

adminRouter.patch(
  '/terms/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID semester tidak valid.' });
      return;
    }

    const target = await queryOne<{
      id: number;
      name: string;
      start_date: string;
      end_date: string;
      is_active: number;
    }>('SELECT * FROM academic_terms WHERE id = ?', id);
    if (!target) {
      res.status(404).json({ error: 'Semester tidak ditemukan.' });
      return;
    }

    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : target.name;
    const startDate =
      typeof req.body?.startDate === 'string' && req.body.startDate.trim()
        ? req.body.startDate.trim()
        : target.start_date;
    const endDate =
      typeof req.body?.endDate === 'string' && req.body.endDate.trim()
        ? req.body.endDate.trim()
        : target.end_date;
    const isActive =
      typeof req.body?.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : target.is_active;

    const conflict = await queryOne(
      'SELECT id FROM academic_terms WHERE name = ? AND id != ?',
      name,
      id,
    );
    if (conflict) {
      res.status(409).json({ error: `Semester "${name}" sudah ada.` });
      return;
    }

    await runTransaction(async () => {
      if (isActive === 1) {
        await execute('UPDATE academic_terms SET is_active = 0 WHERE id != ?', id);
      }
      await execute(
        `UPDATE academic_terms
         SET name = ?, start_date = ?, end_date = ?, is_active = ?
         WHERE id = ?`,
        name,
        startDate,
        endDate,
        isActive,
        id,
      );
    });

    const updated = await queryOne('SELECT * FROM academic_terms WHERE id = ?', id);
    res.json({ term: updated });
  }),
);

// ---- CLASSES & ENROLLMENT ----

interface ScheduleInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room?: string;
}

function normalizeSchedules(raw: unknown): ScheduleInput[] {
  if (!Array.isArray(raw)) return [];
  const valid: ScheduleInput[] = [];
  for (const item of raw) {
    const dayOfWeek = Number(item?.dayOfWeek);
    const startTime = typeof item?.startTime === 'string' ? item.startTime.trim() : '';
    const endTime = typeof item?.endTime === 'string' ? item.endTime.trim() : '';
    const room = typeof item?.room === 'string' ? item.room.trim() : '';
    if (dayOfWeek >= 1 && dayOfWeek <= 7 && startTime && endTime) {
      valid.push({ dayOfWeek, startTime, endTime, room });
    }
  }
  return valid;
}

adminRouter.post(
  '/classes',
  asyncHandler(async (req, res) => {
    const termId = Number(req.body?.termId);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const teacherId = Number(req.body?.teacherId);
    const joinCodeEnabled = req.body?.joinCodeEnabled !== false;
    const schedules = normalizeSchedules(req.body?.schedules);

    if (!Number.isInteger(termId) || !name || !subject || !Number.isInteger(teacherId)) {
      res
        .status(400)
        .json({ error: 'Semester, nama kelas, mata pelajaran, dan guru pengampu wajib diisi.' });
      return;
    }

    if (name.length > 150 || subject.length > 120 || description.length > 2000) {
      res
        .status(400)
        .json({ error: 'Nama kelas, mata pelajaran, atau deskripsi terlalu panjang.' });
      return;
    }

    const teacher = await queryOne<{ id: number; role: string }>(
      'SELECT id, role FROM users WHERE id = ? AND is_active = 1',
      teacherId,
    );
    if (!teacher || teacher.role !== 'teacher') {
      res.status(400).json({ error: 'Pengguna yang dipilih bukan akun Guru aktif.' });
      return;
    }

    const term = await queryOne('SELECT id FROM academic_terms WHERE id = ?', termId);
    if (!term) {
      res.status(400).json({ error: 'Tahun Ajaran/Semester tidak ditemukan.' });
      return;
    }

    let joinCode = generateJoinCode();
    while (
      await queryOne('SELECT id FROM classes WHERE LOWER(join_code) = LOWER(?)', joinCode)
    ) {
      joinCode = generateJoinCode();
    }

    const classId = await runTransaction(async () => {
      const inserted = await execute(
        `INSERT INTO classes (term_id, name, subject, description, teacher_id, join_code, join_code_enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        termId,
        name,
        subject,
        description,
        teacherId,
        joinCode,
        joinCodeEnabled ? 1 : 0,
      );

      for (const sch of schedules) {
        await execute(
          `INSERT INTO class_schedules (class_id, day_of_week, start_time, end_time, room)
           VALUES (?, ?, ?, ?, ?)`,
          inserted.lastInsertRowid,
          sch.dayOfWeek,
          sch.startTime,
          sch.endTime,
          sch.room || '',
        );
      }

      return inserted.lastInsertRowid;
    });

    const created = await queryOne('SELECT * FROM classes WHERE id = ?', classId);
    const savedSchedules = await queryAll(
      'SELECT * FROM class_schedules WHERE class_id = ? ORDER BY day_of_week, start_time',
      classId,
    );
    res.status(201).json({ class: { ...created, schedules: savedSchedules } });
  }),
);

adminRouter.patch(
  '/classes/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID kelas tidak valid.' });
      return;
    }

    const target = await queryOne<{
      id: number;
      term_id: number;
      name: string;
      subject: string;
      description: string;
      teacher_id: number;
      join_code_enabled: number;
    }>('SELECT * FROM classes WHERE id = ?', id);
    if (!target) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    const termId = req.body?.termId ? Number(req.body.termId) : target.term_id;
    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : target.name;
    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? req.body.subject.trim()
        : target.subject;
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : target.description;
    const teacherId = req.body?.teacherId ? Number(req.body.teacherId) : target.teacher_id;
    const joinCodeEnabled =
      typeof req.body?.joinCodeEnabled === 'boolean'
        ? req.body.joinCodeEnabled
          ? 1
          : 0
        : target.join_code_enabled;

    const hasSchedules = Array.isArray(req.body?.schedules);
    const schedules = hasSchedules ? normalizeSchedules(req.body.schedules) : [];

    if (name.length > 150 || subject.length > 120 || description.length > 2000) {
      res
        .status(400)
        .json({ error: 'Nama kelas, mata pelajaran, atau deskripsi terlalu panjang.' });
      return;
    }

    const teacher = await queryOne<{ id: number; role: string }>(
      'SELECT id, role FROM users WHERE id = ? AND is_active = 1',
      teacherId,
    );
    if (!teacher || teacher.role !== 'teacher') {
      res.status(400).json({ error: 'Pengguna yang dipilih bukan akun Guru aktif.' });
      return;
    }

    const term = await queryOne('SELECT id FROM academic_terms WHERE id = ?', termId);
    if (!term) {
      res.status(400).json({ error: 'Tahun Ajaran/Semester tidak ditemukan.' });
      return;
    }

    await runTransaction(async () => {
      await execute(
        `UPDATE classes
         SET term_id = ?, name = ?, subject = ?, description = ?, teacher_id = ?, join_code_enabled = ?
         WHERE id = ?`,
        termId,
        name,
        subject,
        description,
        teacherId,
        joinCodeEnabled,
        id,
      );

      if (hasSchedules) {
        await execute('DELETE FROM class_schedules WHERE class_id = ?', id);
        for (const sch of schedules) {
          await execute(
            `INSERT INTO class_schedules (class_id, day_of_week, start_time, end_time, room)
             VALUES (?, ?, ?, ?, ?)`,
            id,
            sch.dayOfWeek,
            sch.startTime,
            sch.endTime,
            sch.room || '',
          );
        }
      }
    });

    const updated = await queryOne('SELECT * FROM classes WHERE id = ?', id);
    const savedSchedules = await queryAll(
      'SELECT * FROM class_schedules WHERE class_id = ? ORDER BY day_of_week, start_time',
      id,
    );
    res.json({ class: { ...updated, schedules: savedSchedules } });
  }),
);

adminRouter.delete(
  '/classes/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID kelas tidak valid.' });
      return;
    }

    const existing = await queryOne('SELECT id FROM classes WHERE id = ?', id);
    if (!existing) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    const filesToDelete: string[] = [];
    await runTransaction(async () => {
      const materials = await queryAll<{ id: number; file_path: string | null }>(
        'SELECT id, file_path FROM materials WHERE class_id = ?',
        id,
      );
      const assignments = await queryAll<{ id: number; attachment_path: string | null }>(
        'SELECT id, attachment_path FROM assignments WHERE class_id = ?',
        id,
      );
      const submissions = await queryAll<{ file_path: string | null }>(
        `SELECT sub.file_path FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         WHERE a.class_id = ?`,
        id,
      );
      const attendance = await queryAll<{ attachment_path: string | null }>(
        `SELECT ar.attachment_path FROM attendance_records ar
         JOIN sessions s ON s.id = ar.session_id
         WHERE s.class_id = ?`,
        id,
      );
      const quizImages = await queryAll<{ image_path: string | null }>(
        `SELECT qq.image_path FROM quiz_questions qq
         JOIN quizzes qz ON qz.id = qq.quiz_id
         WHERE qz.class_id = ?`,
        id,
      );

      for (const m of materials) {
        if (m.file_path) filesToDelete.push(m.file_path);
        await execute(
          "DELETE FROM comments WHERE target_type = 'material' AND target_id = ?",
          m.id,
        );
      }
      for (const a of assignments) {
        if (a.attachment_path) filesToDelete.push(a.attachment_path);
        await execute(
          "DELETE FROM comments WHERE target_type = 'assignment' AND target_id = ?",
          a.id,
        );
      }
      for (const s of submissions) {
        if (s.file_path) filesToDelete.push(s.file_path);
      }
      for (const ar of attendance) {
        if (ar.attachment_path) filesToDelete.push(ar.attachment_path);
      }
      for (const qi of quizImages) {
        if (qi.image_path) filesToDelete.push(qi.image_path);
      }

      await execute('DELETE FROM classes WHERE id = ?', id);
    });

    await Promise.all(filesToDelete.map((filePath) => removeStoredFileIfUnreferenced(filePath)));
    res.json({ message: 'Kelas berhasil dihapus.' });
  }),
);

adminRouter.post(
  '/classes/:id/enroll',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.id);
    const studentIds = Array.isArray(req.body?.studentIds)
      ? req.body.studentIds.map(Number).filter((n: number) => Number.isInteger(n))
      : [];
    const action = req.body?.action === 'remove' ? 'remove' : 'add';

    if (!Number.isInteger(classId) || studentIds.length === 0) {
      res.status(400).json({ error: 'Pilih minimal satu siswa.' });
      return;
    }

    const cls = await queryOne('SELECT id FROM classes WHERE id = ?', classId);
    if (!cls) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    let affected = 0;
    await runTransaction(async () => {
      for (const studentId of studentIds) {
        if (action === 'remove') {
          const r = await execute(
            'DELETE FROM class_enrollments WHERE class_id = ? AND student_id = ?',
            classId,
            studentId,
          );
          affected += r.changes;
        } else {
          const student = await queryOne<{ id: number }>(
            "SELECT id FROM users WHERE id = ? AND role = 'student'",
            studentId,
          );
          if (student) {
            const r = await execute(
              'INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?) ON CONFLICT (class_id, student_id) DO NOTHING',
              classId,
              studentId,
            );
            affected += r.changes;
          }
        }
      }
    });

    res.json({
      affected,
      message:
        action === 'remove'
          ? `${affected} siswa dikeluarkan dari kelas.`
          : `${affected} siswa baru ditambahkan ke kelas.`,
    });
  }),
);

adminRouter.post(
  '/classes/:id/copy-students',
  asyncHandler(async (req, res) => {
    const targetClassId = Number(req.params.id);
    const sourceClassId = Number(req.body?.sourceClassId);

    if (!Number.isInteger(targetClassId) || !Number.isInteger(sourceClassId)) {
      res.status(400).json({ error: 'Pilih kelas sumber yang valid.' });
      return;
    }

    if (targetClassId === sourceClassId) {
      res.status(400).json({ error: 'Kelas sumber dan kelas tujuan tidak boleh sama.' });
      return;
    }

    const targetClass = await queryOne('SELECT id FROM classes WHERE id = ?', targetClassId);
    const sourceClass = await queryOne('SELECT id FROM classes WHERE id = ?', sourceClassId);
    if (!targetClass || !sourceClass) {
      res.status(404).json({ error: 'Kelas sumber atau kelas tujuan tidak ditemukan.' });
      return;
    }

    const sourceStudents = await queryAll<{ student_id: number }>(
      'SELECT student_id FROM class_enrollments WHERE class_id = ?',
      sourceClassId,
    );

    let added = 0;
    await runTransaction(async () => {
      for (const row of sourceStudents) {
        const r = await execute(
          'INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?) ON CONFLICT (class_id, student_id) DO NOTHING',
          targetClassId,
          row.student_id,
        );
        added += r.changes;
      }
    });

    res.json({
      added,
      totalInSource: sourceStudents.length,
      message: `${added} siswa berhasil disalin ke kelas tujuan.`,
    });
  }),
);
