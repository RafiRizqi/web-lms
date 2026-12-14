import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { generateJoinCode } from '../utils/csv.js';

export const classesRouter = Router();

classesRouter.use(authenticate);

classesRouter.get('/dashboard', (req, res) => {
  const user = req.user!;

  const activeTerm = queryOne<{ id: number; name: string; start_date: string; end_date: string }>(
    'SELECT id, name, start_date, end_date FROM academic_terms WHERE is_active = 1 LIMIT 1',
  );

  let classes: Array<Record<string, unknown>> = [];
  if (user.role === 'admin') {
    classes = queryAll(
      `SELECT c.*, t.name AS term_name, u.full_name AS teacher_name,
        (SELECT COUNT(*) FROM class_enrollments e WHERE e.class_id = c.id) AS student_count,
        (SELECT COUNT(*) FROM sessions s WHERE s.class_id = c.id) AS session_count
       FROM classes c
       JOIN academic_terms t ON t.id = c.term_id
       JOIN users u ON u.id = c.teacher_id
       ORDER BY t.is_active DESC, c.name ASC`,
    );
  } else if (user.role === 'teacher') {
    classes = queryAll(
      `SELECT c.*, t.name AS term_name, u.full_name AS teacher_name,
        (SELECT COUNT(*) FROM class_enrollments e WHERE e.class_id = c.id) AS student_count,
        (SELECT COUNT(*) FROM sessions s WHERE s.class_id = c.id) AS session_count
       FROM classes c
       JOIN academic_terms t ON t.id = c.term_id
       JOIN users u ON u.id = c.teacher_id
       WHERE c.teacher_id = ?
       ORDER BY t.is_active DESC, c.name ASC`,
      user.id,
    );
  } else {
    classes = queryAll(
      `SELECT c.*, t.name AS term_name, u.full_name AS teacher_name,
        (SELECT COUNT(*) FROM class_enrollments e WHERE e.class_id = c.id) AS student_count,
        (SELECT COUNT(*) FROM sessions s WHERE s.class_id = c.id) AS session_count
       FROM classes c
       JOIN academic_terms t ON t.id = c.term_id
       JOIN users u ON u.id = c.teacher_id
       JOIN class_enrollments ce ON ce.class_id = c.id
       WHERE ce.student_id = ?
       ORDER BY t.is_active DESC, c.name ASC`,
      user.id,
    );
  }

  const classIds = classes.map((c) => Number(c.id));
  const schedulesByClass = new Map<number, Array<Record<string, unknown>>>();

  let weeklySchedule: Array<Record<string, unknown>> = [];
  if (classIds.length > 0) {
    const placeholders = classIds.map(() => '?').join(',');
    weeklySchedule = queryAll(
      `SELECT cs.id, cs.class_id, cs.day_of_week, cs.start_time, cs.end_time, cs.room,
              c.name AS class_name, c.subject, u.full_name AS teacher_name
       FROM class_schedules cs
       JOIN classes c ON c.id = cs.class_id
       JOIN users u ON u.id = c.teacher_id
       WHERE cs.class_id IN (${placeholders})
       ORDER BY cs.day_of_week ASC, cs.start_time ASC`,
      ...classIds,
    );

    for (const s of weeklySchedule) {
      const cid = Number(s.class_id);
      const list = schedulesByClass.get(cid) || [];
      list.push(s);
      schedulesByClass.set(cid, list);
    }
  }

  const enrichedClasses = classes.map((c) => ({
    ...c,
    schedules: schedulesByClass.get(Number(c.id)) || [],
  }));

  // Announcements relevant to user
  let announcements: Array<Record<string, unknown>> = [];
  if (classIds.length > 0) {
    const placeholders = classIds.map(() => '?').join(',');
    announcements = queryAll(
      `SELECT a.*, u.full_name AS author_name, u.role AS author_role, c.name AS class_name
       FROM announcements a
       JOIN users u ON u.id = a.created_by
       LEFT JOIN classes c ON c.id = a.class_id
       WHERE a.scope = 'school' OR a.class_id IN (${placeholders})
       ORDER BY a.created_at DESC
       LIMIT 6`,
      ...classIds,
    );
  } else {
    announcements = queryAll(
      `SELECT a.*, u.full_name AS author_name, u.role AS author_role, NULL AS class_name
       FROM announcements a
       JOIN users u ON u.id = a.created_by
       WHERE a.scope = 'school'
       ORDER BY a.created_at DESC
       LIMIT 6`,
    );
  }

  // Open attendance sessions relevant to student or teacher
  let openAttendanceSessions: Array<Record<string, unknown>> = [];
  if (classIds.length > 0) {
    const placeholders = classIds.map(() => '?').join(',');
    if (user.role === 'student') {
      openAttendanceSessions = queryAll(
        `SELECT s.id, s.class_id, s.meeting_number, s.title, s.session_date, s.attendance_closes_at,
                c.name AS class_name,
                ar.status AS my_status
         FROM sessions s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN attendance_records ar ON ar.session_id = s.id AND ar.student_id = ?
         WHERE s.class_id IN (${placeholders}) AND s.attendance_open = 1
         ORDER BY s.session_date DESC`,
        user.id,
        ...classIds,
      );
    } else {
      openAttendanceSessions = queryAll(
        `SELECT s.id, s.class_id, s.meeting_number, s.title, s.session_date, s.attendance_closes_at,
                c.name AS class_name,
                (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = s.id) AS marked_count,
                (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = s.class_id) AS total_students
         FROM sessions s
         JOIN classes c ON c.id = s.class_id
         WHERE s.class_id IN (${placeholders}) AND s.attendance_open = 1
         ORDER BY s.session_date DESC`,
        ...classIds,
      );
    }
  }

  // Role-specific action items
  let upcomingAssignments: Array<Record<string, unknown>> = [];
  let ungradedSubmissions: Array<Record<string, unknown>> = [];
  let adminSummary: Record<string, number> | null = null;

  if (user.role === 'student' && classIds.length > 0) {
    const placeholders = classIds.map(() => '?').join(',');
    upcomingAssignments = queryAll(
      `SELECT a.id, a.class_id, a.title, a.due_at, a.max_score, c.name AS class_name,
              sub.id AS submission_id, sub.submitted_at, sub.is_late, sub.score
       FROM assignments a
       JOIN classes c ON c.id = a.class_id
       LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
       WHERE a.class_id IN (${placeholders})
       ORDER BY CASE WHEN sub.id IS NULL THEN 0 ELSE 1 END, a.due_at ASC
       LIMIT 8`,
      user.id,
      ...classIds,
    );
  } else if (user.role === 'teacher' && classIds.length > 0) {
    const placeholders = classIds.map(() => '?').join(',');
    ungradedSubmissions = queryAll(
      `SELECT sub.id AS submission_id, sub.assignment_id, sub.submitted_at, sub.is_late,
              a.title AS assignment_title, a.class_id, c.name AS class_name,
              u.full_name AS student_name, u.identifier AS student_identifier
       FROM submissions sub
       JOIN assignments a ON a.id = sub.assignment_id
       JOIN classes c ON c.id = a.class_id
       JOIN users u ON u.id = sub.student_id
       WHERE a.class_id IN (${placeholders}) AND sub.score IS NULL
       ORDER BY sub.submitted_at ASC
       LIMIT 10`,
      ...classIds,
    );
  } else if (user.role === 'admin') {
    const counts = queryOne<{
      total_students: number;
      total_teachers: number;
      total_classes: number;
      total_terms: number;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = 1) AS total_students,
        (SELECT COUNT(*) FROM users WHERE role = 'teacher' AND is_active = 1) AS total_teachers,
        (SELECT COUNT(*) FROM classes) AS total_classes,
        (SELECT COUNT(*) FROM academic_terms) AS total_terms`,
    );
    adminSummary = counts || {
      total_students: 0,
      total_teachers: 0,
      total_classes: 0,
      total_terms: 0,
    };
  }

  res.json({
    activeTerm: activeTerm || null,
    classes: enrichedClasses,
    weeklySchedule,
    announcements,
    openAttendanceSessions,
    upcomingAssignments,
    ungradedSubmissions,
    adminSummary,
  });
});

classesRouter.get('/classes', (req, res) => {
  const user = req.user!;
  const termId = req.query.termId ? Number(req.query.termId) : null;

  let sql = `
    SELECT c.*, t.name AS term_name, t.is_active AS term_active,
           u.full_name AS teacher_name, u.identifier AS teacher_identifier,
           (SELECT COUNT(*) FROM class_enrollments e WHERE e.class_id = c.id) AS student_count,
           (SELECT COUNT(*) FROM sessions s WHERE s.class_id = c.id) AS session_count
    FROM classes c
    JOIN academic_terms t ON t.id = c.term_id
    JOIN users u ON u.id = c.teacher_id
  `;
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (user.role === 'teacher') {
    where.push('c.teacher_id = ?');
    params.push(user.id);
  } else if (user.role === 'student') {
    sql += ' JOIN class_enrollments ce ON ce.class_id = c.id';
    where.push('ce.student_id = ?');
    params.push(user.id);
  }

  if (termId && Number.isInteger(termId)) {
    where.push('c.term_id = ?');
    params.push(termId);
  }

  if (where.length > 0) {
    sql += ` WHERE ${where.join(' AND ')}`;
  }

  sql += ' ORDER BY t.is_active DESC, c.name ASC';
  const rows = queryAll<Record<string, unknown>>(sql, ...params);

  const classes = rows.map((cls) => ({
    ...cls,
    schedules: queryAll(
      'SELECT * FROM class_schedules WHERE class_id = ? ORDER BY day_of_week ASC, start_time ASC',
      Number(cls.id),
    ),
  }));

  res.json({ classes });
});

classesRouter.post('/classes/join', requireRole('student'), (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  if (!code) {
    res.status(400).json({ error: 'Masukkan kode kelas terlebih dahulu.' });
    return;
  }

  const cls = queryOne<{ id: number; name: string; join_code_enabled: number }>(
    'SELECT id, name, join_code_enabled FROM classes WHERE join_code = ?',
    code,
  );

  if (!cls) {
    res.status(404).json({ error: 'Kode kelas tidak ditemukan. Periksa kembali kode dari Guru Anda.' });
    return;
  }

  if (cls.join_code_enabled !== 1) {
    res.status(403).json({ error: 'Pendaftaran mandiri via kode kelas sedang dinonaktifkan oleh Guru.' });
    return;
  }

  const existing = queryOne(
    'SELECT id FROM class_enrollments WHERE class_id = ? AND student_id = ?',
    cls.id,
    req.user!.id,
  );
  if (existing) {
    res.status(409).json({ error: `Anda sudah terdaftar di kelas ${cls.name}.` });
    return;
  }

  execute(
    'INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)',
    cls.id,
    req.user!.id,
  );

  res.status(201).json({
    classId: cls.id,
    className: cls.name,
    message: `Berhasil bergabung ke kelas ${cls.name}.`,
  });
});

classesRouter.get('/classes/:id', (req, res) => {
  const classId = Number(req.params.id);
  if (!Number.isInteger(classId)) {
    res.status(400).json({ error: 'ID kelas tidak valid.' });
    return;
  }

  if (!canAccessClass(req.user!, classId)) {
    res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
    return;
  }

  const cls = queryOne<Record<string, unknown>>(
    `SELECT c.*, t.name AS term_name, u.full_name AS teacher_name, u.identifier AS teacher_identifier
     FROM classes c
     JOIN academic_terms t ON t.id = c.term_id
     JOIN users u ON u.id = c.teacher_id
     WHERE c.id = ?`,
    classId,
  );

  if (!cls) {
    res.status(404).json({ error: 'Kelas tidak ditemukan.' });
    return;
  }

  const schedules = queryAll(
    'SELECT * FROM class_schedules WHERE class_id = ? ORDER BY day_of_week ASC, start_time ASC',
    classId,
  );

  const students = queryAll(
    `SELECT u.id, u.identifier, u.full_name, u.email, ce.enrolled_at
     FROM class_enrollments ce
     JOIN users u ON u.id = ce.student_id
     WHERE ce.class_id = ?
     ORDER BY u.full_name ASC`,
    classId,
  );

  const sessions = queryAll<Record<string, unknown>>(
    `SELECT s.* FROM sessions s WHERE s.class_id = ? ORDER BY s.meeting_number ASC, s.session_date ASC`,
    classId,
  );

  const enrichedSessions = sessions.map((session) => {
    const sid = Number(session.id);
    const materials = queryAll(
      `SELECT m.*, u.full_name AS author_name,
        (SELECT COUNT(*) FROM comments cm WHERE cm.target_type = 'material' AND cm.target_id = m.id) AS comment_count
       FROM materials m
       JOIN users u ON u.id = m.created_by
       WHERE m.session_id = ?
       ORDER BY m.created_at ASC`,
      sid,
    );

    const assignments = queryAll(
      `SELECT a.*,
        (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.id) AS submission_count,
        (SELECT COUNT(*) FROM comments cm WHERE cm.target_type = 'assignment' AND cm.target_id = a.id) AS comment_count
       FROM assignments a
       WHERE a.session_id = ?
       ORDER BY a.due_at ASC`,
      sid,
    );

    let myAttendance = null;
    if (req.user!.role === 'student') {
      myAttendance =
        queryOne(
          'SELECT * FROM attendance_records WHERE session_id = ? AND student_id = ?',
          sid,
          req.user!.id,
        ) || null;
    }

    const attendanceSummary = queryOne(
      `SELECT
        SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir,
        SUM(CASE WHEN status = 'izin' THEN 1 ELSE 0 END) AS izin,
        SUM(CASE WHEN status = 'sakit' THEN 1 ELSE 0 END) AS sakit,
        SUM(CASE WHEN status = 'alpha' THEN 1 ELSE 0 END) AS alpha,
        COUNT(*) AS marked
       FROM attendance_records
       WHERE session_id = ?`,
      sid,
    );

    return {
      ...session,
      materials,
      assignments,
      myAttendance,
      attendanceSummary,
    };
  });

  const assignments = queryAll<Record<string, unknown>>(
    `SELECT a.*, s.meeting_number, s.title AS session_title,
      (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.id) AS submission_count,
      (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.id AND sub.score IS NOT NULL) AS graded_count,
      (SELECT COUNT(*) FROM comments cm WHERE cm.target_type = 'assignment' AND cm.target_id = a.id) AS comment_count
     FROM assignments a
     LEFT JOIN sessions s ON s.id = a.session_id
     WHERE a.class_id = ?
     ORDER BY a.due_at ASC`,
    classId,
  );

  const enrichedAssignments = assignments.map((a) => {
    if (req.user!.role !== 'student') return a;
    const mySubmission =
      queryOne(
        'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?',
        Number(a.id),
        req.user!.id,
      ) || null;
    return { ...a, mySubmission };
  });

  const announcements = queryAll(
    `SELECT a.*, u.full_name AS author_name, u.role AS author_role
     FROM announcements a
     JOIN users u ON u.id = a.created_by
     WHERE a.scope = 'class' AND a.class_id = ?
     ORDER BY a.created_at DESC`,
    classId,
  );

  res.json({
    class: {
      ...cls,
      schedules,
      canManage: canManageClass(req.user!, classId),
    },
    students,
    sessions: enrichedSessions,
    assignments: enrichedAssignments,
    announcements,
  });
});

classesRouter.patch('/classes/:id/join-code', (req, res) => {
  const classId = Number(req.params.id);
  if (!Number.isInteger(classId) || !canManageClass(req.user!, classId)) {
    res.status(403).json({ error: 'Hanya Guru pengampu atau Admin yang dapat mengubah Kode Kelas.' });
    return;
  }

  const cls = queryOne<{ id: number; join_code: string | null; join_code_enabled: number }>(
    'SELECT id, join_code, join_code_enabled FROM classes WHERE id = ?',
    classId,
  );
  if (!cls) {
    res.status(404).json({ error: 'Kelas tidak ditemukan.' });
    return;
  }

  let joinCode = cls.join_code;
  if (req.body?.regenerate === true || !joinCode) {
    joinCode = generateJoinCode();
    while (queryOne('SELECT id FROM classes WHERE join_code = ? AND id != ?', joinCode, classId)) {
      joinCode = generateJoinCode();
    }
  }

  const enabled =
    typeof req.body?.enabled === 'boolean' ? (req.body.enabled ? 1 : 0) : cls.join_code_enabled;

  execute(
    'UPDATE classes SET join_code = ?, join_code_enabled = ? WHERE id = ?',
    joinCode,
    enabled,
    classId,
  );

  res.json({ joinCode, joinCodeEnabled: enabled === 1 });
});
