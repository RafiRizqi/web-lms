import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { joinCodeRateLimiter } from '../middleware/rateLimit.js';
import { generateJoinCode } from '../utils/csv.js';
import { asyncHandler } from '../utils/errors.js';

export const classesRouter = Router();

export async function closeExpiredAttendanceSessions(): Promise<void> {
  await execute(
    `UPDATE sessions
     SET attendance_open = 0
     WHERE attendance_open = 1
       AND attendance_closes_at IS NOT NULL
       AND attendance_closes_at < ?`,
    new Date().toISOString(),
  );
}

classesRouter.use(authenticate);

classesRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    await closeExpiredAttendanceSessions();
    const user = req.user!;

    const activeTerm = await queryOne<{
      id: number;
      name: string;
      start_date: string;
      end_date: string;
    }>('SELECT id, name, start_date, end_date FROM academic_terms WHERE is_active = 1 LIMIT 1');

    let classes: Array<Record<string, unknown>> = [];
    if (user.role === 'admin') {
      classes = await queryAll(
        `SELECT c.*, t.name AS term_name, u.full_name AS teacher_name,
          (SELECT COUNT(*) FROM class_enrollments e WHERE e.class_id = c.id) AS student_count,
          (SELECT COUNT(*) FROM sessions s WHERE s.class_id = c.id) AS session_count
         FROM classes c
         JOIN academic_terms t ON t.id = c.term_id
         JOIN users u ON u.id = c.teacher_id
         ORDER BY t.is_active DESC, c.name ASC`,
      );
    } else if (user.role === 'teacher') {
      classes = await queryAll(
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
      classes = await queryAll(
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
      weeklySchedule = await queryAll(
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
      announcements = await queryAll(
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
      announcements = await queryAll(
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
        openAttendanceSessions = await queryAll(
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
        openAttendanceSessions = await queryAll(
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
      upcomingAssignments = await queryAll(
        `SELECT a.id, a.class_id, a.title, a.due_at, a.max_score, c.name AS class_name,
                sub.id AS submission_id, sub.submitted_at, sub.is_late, sub.score,
                sub.revision_requested, sub.revision_note
         FROM assignments a
         JOIN classes c ON c.id = a.class_id
         LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
         WHERE a.class_id IN (${placeholders})
         ORDER BY CASE WHEN sub.revision_requested = 1 THEN 0 WHEN sub.id IS NULL THEN 1 ELSE 2 END, a.due_at ASC
         LIMIT 8`,
        user.id,
        ...classIds,
      );
    } else if (user.role === 'teacher' && classIds.length > 0) {
      const placeholders = classIds.map(() => '?').join(',');
      ungradedSubmissions = await queryAll(
        `SELECT sub.id AS submission_id, sub.assignment_id, sub.submitted_at, sub.is_late,
                sub.revision_count,
                a.title AS assignment_title, a.class_id, c.name AS class_name,
                u.full_name AS student_name, u.identifier AS student_identifier
         FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         JOIN classes c ON c.id = a.class_id
         JOIN users u ON u.id = sub.student_id
         WHERE a.class_id IN (${placeholders}) AND sub.score IS NULL AND sub.revision_requested = 0
         ORDER BY sub.submitted_at ASC
         LIMIT 10`,
        ...classIds,
      );
    } else if (user.role === 'admin') {
      const counts = await queryOne<{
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

    let upcomingQuizzes: Array<Record<string, unknown>> = [];
    if (user.role === 'student' && classIds.length > 0) {
      const placeholders = classIds.map(() => '?').join(',');
      upcomingQuizzes = await queryAll(
        `SELECT q.id, q.class_id, q.title, q.duration_minutes, q.max_attempts, q.closes_at,
                c.name AS class_name,
                (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.student_id = ? AND qa.status != 'in_progress') AS my_attempts_count,
                (SELECT qa.id FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.student_id = ? AND qa.status = 'in_progress' LIMIT 1) AS active_attempt_id
         FROM quizzes q
         JOIN classes c ON c.id = q.class_id
         WHERE q.class_id IN (${placeholders}) AND q.is_published = 1
         ORDER BY q.created_at DESC
         LIMIT 6`,
        user.id,
        user.id,
        ...classIds,
      );
    } else if (user.role === 'teacher' && classIds.length > 0) {
      const placeholders = classIds.map(() => '?').join(',');
      upcomingQuizzes = await queryAll(
        `SELECT q.id, q.class_id, q.title, c.name AS class_name,
                COUNT(qa.id) AS needs_grading_count
         FROM quizzes q
         JOIN classes c ON c.id = q.class_id
         JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.needs_manual_grading = 1
         WHERE q.class_id IN (${placeholders})
         GROUP BY q.id, q.class_id, q.title, c.name
         LIMIT 6`,
        ...classIds,
      );
    }

    const importantNotifications = await queryAll<{
      id: number;
      type: string;
      title: string;
      message: string;
      link_url: string;
      created_at: string;
    }>(
      `SELECT id, type, title, message, link_url, created_at
       FROM notifications
       WHERE user_id = ?
         AND is_read = 0
         AND type IN ('attendance_open', 'assignment_new', 'assignment_revision', 'announcement', 'grade_posted', 'quiz_new', 'quiz_graded')
       ORDER BY created_at DESC
       LIMIT 3`,
      user.id,
    );

    res.json({
      activeTerm: activeTerm || null,
      classes: enrichedClasses,
      weeklySchedule,
      announcements,
      openAttendanceSessions,
      upcomingAssignments,
      ungradedSubmissions,
      upcomingQuizzes,
      adminSummary,
      importantNotifications,
    });
  }),
);

classesRouter.get(
  '/classes',
  asyncHandler(async (req, res) => {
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
    const rows = await queryAll<Record<string, unknown>>(sql, ...params);

    const schedulesByClass = new Map<number, Array<Record<string, unknown>>>();
    if (rows.length > 0) {
      const classIds = rows.map((c) => Number(c.id));
      const placeholders = classIds.map(() => '?').join(',');
      const allSchedules = await queryAll<Record<string, unknown>>(
        `SELECT * FROM class_schedules WHERE class_id IN (${placeholders}) ORDER BY day_of_week ASC, start_time ASC`,
        ...classIds,
      );
      for (const s of allSchedules) {
        const cid = Number(s.class_id);
        const list = schedulesByClass.get(cid) || [];
        list.push(s);
        schedulesByClass.set(cid, list);
      }
    }

    const classes = rows.map((cls) => ({
      ...cls,
      schedules: schedulesByClass.get(Number(cls.id)) || [],
    }));

    res.json({ classes });
  }),
);

classesRouter.post(
  '/classes/join',
  requireRole('student'),
  joinCodeRateLimiter,
  asyncHandler(async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!code) {
      res.status(400).json({ error: 'Masukkan kode kelas terlebih dahulu.' });
      return;
    }

    const cls = await queryOne<{ id: number; name: string; join_code_enabled: number }>(
      'SELECT id, name, join_code_enabled FROM classes WHERE LOWER(join_code) = LOWER(?)',
      code,
    );

    if (!cls) {
      res
        .status(404)
        .json({ error: 'Kode kelas tidak ditemukan. Periksa kembali kode dari Guru Anda.' });
      return;
    }

    if (cls.join_code_enabled !== 1) {
      res
        .status(403)
        .json({ error: 'Pendaftaran mandiri via kode kelas sedang dinonaktifkan oleh Guru.' });
      return;
    }

    const existing = await queryOne(
      'SELECT id FROM class_enrollments WHERE class_id = ? AND student_id = ?',
      cls.id,
      req.user!.id,
    );
    if (existing) {
      res.status(409).json({ error: `Anda sudah terdaftar di kelas ${cls.name}.` });
      return;
    }

    await execute(
      'INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)',
      cls.id,
      req.user!.id,
    );

    res.status(201).json({
      classId: cls.id,
      className: cls.name,
      message: `Berhasil bergabung ke kelas ${cls.name}.`,
    });
  }),
);

classesRouter.get(
  '/classes/:id',
  asyncHandler(async (req, res) => {
    await closeExpiredAttendanceSessions();
    const classId = Number(req.params.id);
    if (!Number.isInteger(classId)) {
      res.status(400).json({ error: 'ID kelas tidak valid.' });
      return;
    }

    if (!(await canAccessClass(req.user!, classId))) {
      res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
      return;
    }

    const cls = await queryOne<Record<string, unknown>>(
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

    const schedules = await queryAll(
      'SELECT * FROM class_schedules WHERE class_id = ? ORDER BY day_of_week ASC, start_time ASC',
      classId,
    );

    const students = await queryAll(
      `SELECT u.id, u.identifier, u.full_name, u.email, ce.enrolled_at
       FROM class_enrollments ce
       JOIN users u ON u.id = ce.student_id
       WHERE ce.class_id = ?
       ORDER BY u.full_name ASC`,
      classId,
    );

    const sessions = await queryAll<Record<string, unknown>>(
      `SELECT s.* FROM sessions s WHERE s.class_id = ? ORDER BY s.meeting_number ASC, s.session_date ASC`,
      classId,
    );

    const allMaterials = await queryAll<Record<string, unknown>>(
      `SELECT m.*, u.full_name AS author_name,
        (SELECT COUNT(*) FROM comments cm WHERE cm.target_type = 'material' AND cm.target_id = m.id) AS comment_count,
        (SELECT COUNT(*) FROM material_completions mc WHERE mc.material_id = m.id) AS completed_count
       FROM materials m
       JOIN users u ON u.id = m.created_by
       WHERE m.class_id = ?
       ORDER BY m.created_at ASC`,
      classId,
    );
    const myCompletionMap = new Map<number, string>();
    if (req.user!.role === 'student') {
      const myCompletions = await queryAll<{ material_id: number; completed_at: string }>(
        `SELECT mc.material_id, mc.completed_at
         FROM material_completions mc
         JOIN materials m ON m.id = mc.material_id
         WHERE m.class_id = ? AND mc.student_id = ?`,
        classId,
        req.user!.id,
      );
      for (const c of myCompletions) {
        myCompletionMap.set(Number(c.material_id), c.completed_at);
      }
    }
    const materialsBySession = new Map<number, Array<Record<string, unknown>>>();
    for (const m of allMaterials) {
      const mid = Number(m.id);
      const completedAt = myCompletionMap.get(mid) || null;
      const enriched =
        req.user!.role === 'student'
          ? { ...m, my_completed: completedAt !== null, my_completed_at: completedAt }
          : m;
      const sid = Number(m.session_id);
      const list = materialsBySession.get(sid) || [];
      list.push(enriched);
      materialsBySession.set(sid, list);
    }

    const assignments = await queryAll<Record<string, unknown>>(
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

    const assignmentsBySession = new Map<number, Array<Record<string, unknown>>>();
    for (const a of assignments) {
      if (a.session_id !== null && a.session_id !== undefined) {
        const sid = Number(a.session_id);
        const list = assignmentsBySession.get(sid) || [];
        list.push(a);
        assignmentsBySession.set(sid, list);
      }
    }

    const attendanceSummaryRows = await queryAll<{
      session_id: number;
      hadir: number | null;
      izin: number | null;
      sakit: number | null;
      alpha: number | null;
      marked: number;
    }>(
      `SELECT ar.session_id,
        SUM(CASE WHEN ar.status = 'hadir' THEN 1 ELSE 0 END) AS hadir,
        SUM(CASE WHEN ar.status = 'izin' THEN 1 ELSE 0 END) AS izin,
        SUM(CASE WHEN ar.status = 'sakit' THEN 1 ELSE 0 END) AS sakit,
        SUM(CASE WHEN ar.status = 'alpha' THEN 1 ELSE 0 END) AS alpha,
        COUNT(*) AS marked
       FROM attendance_records ar
       JOIN sessions s ON s.id = ar.session_id
       WHERE s.class_id = ?
       GROUP BY ar.session_id`,
      classId,
    );
    const summaryBySession = new Map(attendanceSummaryRows.map((row) => [row.session_id, row]));

    const myAttendanceBySession = new Map<number, Record<string, unknown>>();
    if (req.user!.role === 'student') {
      const myRows = await queryAll<Record<string, unknown>>(
        `SELECT ar.*
         FROM attendance_records ar
         JOIN sessions s ON s.id = ar.session_id
         WHERE s.class_id = ? AND ar.student_id = ?`,
        classId,
        req.user!.id,
      );
      for (const r of myRows) {
        myAttendanceBySession.set(Number(r.session_id), r);
      }
    }

    const enrichedSessions = sessions.map((session) => {
      const sid = Number(session.id);
      return {
        ...session,
        materials: materialsBySession.get(sid) || [],
        assignments: assignmentsBySession.get(sid) || [],
        myAttendance:
          req.user!.role === 'student' ? myAttendanceBySession.get(sid) || null : null,
        attendanceSummary: summaryBySession.get(sid) || {
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
          marked: 0,
        },
      };
    });

    const mySubmissionByAssignment = new Map<number, Record<string, unknown>>();
    if (req.user!.role === 'student') {
      const mySubs = await queryAll<Record<string, unknown>>(
        `SELECT sub.*
         FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         WHERE a.class_id = ? AND sub.student_id = ?`,
        classId,
        req.user!.id,
      );
      for (const s of mySubs) {
        mySubmissionByAssignment.set(Number(s.assignment_id), s);
      }
    }

    const enrichedAssignments = assignments.map((a) => {
      if (req.user!.role !== 'student') return a;
      return { ...a, mySubmission: mySubmissionByAssignment.get(Number(a.id)) || null };
    });

    const announcements = await queryAll(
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
        canManage: await canManageClass(req.user!, classId),
      },
      students,
      sessions: enrichedSessions,
      assignments: enrichedAssignments,
      announcements,
    });
  }),
);

classesRouter.patch(
  '/classes/:id/join-code',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.id);
    if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res
        .status(403)
        .json({ error: 'Hanya Guru pengampu atau Admin yang dapat mengubah Kode Kelas.' });
      return;
    }

    const cls = await queryOne<{ id: number; join_code: string | null; join_code_enabled: number }>(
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
      while (
        await queryOne(
          'SELECT id FROM classes WHERE LOWER(join_code) = LOWER(?) AND id != ?',
          joinCode,
          classId,
        )
      ) {
        joinCode = generateJoinCode();
      }
    }

    const enabled =
      typeof req.body?.enabled === 'boolean' ? (req.body.enabled ? 1 : 0) : cls.join_code_enabled;

    await execute(
      'UPDATE classes SET join_code = ?, join_code_enabled = ? WHERE id = ?',
      joinCode,
      enabled,
      classId,
    );

    res.json({ joinCode, joinCodeEnabled: enabled === 1 });
  }),
);

classesRouter.get(
  '/classes/:classId/copy-targets',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res
        .status(403)
        .json({ error: 'Hanya Guru pengampu atau Admin yang dapat menyalin konten kelas.' });
      return;
    }

    const user = req.user!;
    const targets =
      user.role === 'admin'
        ? await queryAll(
            `SELECT c.id, c.name, c.subject, t.name AS term_name, t.is_active AS term_active
             FROM classes c
             JOIN academic_terms t ON t.id = c.term_id
             WHERE c.id != ?
             ORDER BY t.is_active DESC, c.name ASC`,
            classId,
          )
        : await queryAll(
            `SELECT c.id, c.name, c.subject, t.name AS term_name, t.is_active AS term_active
             FROM classes c
             JOIN academic_terms t ON t.id = c.term_id
             WHERE c.id != ? AND c.teacher_id = ?
             ORDER BY t.is_active DESC, c.name ASC`,
            classId,
            user.id,
          );

    res.json({ classes: targets });
  }),
);
