import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass, requireRole } from '../middleware/auth.js';
import { joinCodeRateLimiter } from '../middleware/rateLimit.js';
import { generateJoinCode } from '../utils/csv.js';

export const classesRouter = Router();

export function closeExpiredAttendanceSessions(): void {
  execute(
    `UPDATE sessions
     SET attendance_open = 0
     WHERE attendance_open = 1
       AND attendance_closes_at IS NOT NULL
       AND attendance_closes_at < ?`,
    new Date().toISOString(),
  );
}

classesRouter.use(authenticate);

classesRouter.get('/dashboard', (req, res) => {
  closeExpiredAttendanceSessions();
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

classesRouter.get('/wrapped', (req, res) => {
  closeExpiredAttendanceSessions();
  const user = req.user!;

  const activeTerm = queryOne<{ id: number; name: string }>(
    'SELECT id, name FROM academic_terms WHERE is_active = 1 LIMIT 1',
  );
  const termName = activeTerm?.name || 'Semester Berjalan';

  let myClasses: Array<{ id: number; name: string; subject: string }> = [];
  if (user.role === 'admin') {
    myClasses = queryAll<{ id: number; name: string; subject: string }>(
      'SELECT id, name, subject FROM classes ORDER BY name ASC',
    );
  } else if (user.role === 'teacher') {
    myClasses = queryAll<{ id: number; name: string; subject: string }>(
      'SELECT id, name, subject FROM classes WHERE teacher_id = ? ORDER BY name ASC',
      user.id,
    );
  } else {
    myClasses = queryAll<{ id: number; name: string; subject: string }>(
      `SELECT c.id, c.name, c.subject
       FROM classes c
       JOIN class_enrollments ce ON ce.class_id = c.id
       WHERE ce.student_id = ?
       ORDER BY c.name ASC`,
      user.id,
    );
  }

  const classIds = myClasses.map((c) => c.id);
  const placeholders = classIds.map(() => '?').join(',');

  let totalSessions = 0;
  let hadirCount = 0;
  let izinCount = 0;
  let sakitCount = 0;
  let alphaCount = 0;
  let totalAssignments = 0;
  let submittedCount = 0;
  let onTimeCount = 0;
  let gradedCount = 0;
  let averageScore: number | null = null;
  let highestScore: number | null = null;
  let totalMaterials = 0;
  let commentsCount = 0;
  let announcementsCount = 0;
  let studentsReached = 0;
  let teachersCount = 0;
  let busiestDay: { dayOfWeek: number; count: number } | null = null;
  let topClass: {
    id: number;
    name: string;
    subject: string;
    metricLabel: string;
    metricValue: string;
  } | null = null;

  if (classIds.length > 0) {
    const sessCountRow = queryOne<{ count: number }>(
      `SELECT COUNT(*) AS count FROM sessions WHERE class_id IN (${placeholders})`,
      ...classIds,
    );
    totalSessions = sessCountRow?.count ?? 0;

    if (user.role === 'student') {
      const attRow = queryOne<{
        hadir: number;
        izin: number;
        sakit: number;
        alpha: number;
      }>(
        `SELECT
          COALESCE(SUM(CASE WHEN ar.status = 'hadir' THEN 1 ELSE 0 END), 0) AS hadir,
          COALESCE(SUM(CASE WHEN ar.status = 'izin' THEN 1 ELSE 0 END), 0) AS izin,
          COALESCE(SUM(CASE WHEN ar.status = 'sakit' THEN 1 ELSE 0 END), 0) AS sakit,
          COALESCE(SUM(CASE WHEN ar.status = 'alpha' THEN 1 ELSE 0 END), 0) AS alpha
         FROM attendance_records ar
         JOIN sessions s ON s.id = ar.session_id
         WHERE ar.student_id = ? AND s.class_id IN (${placeholders})`,
        user.id,
        ...classIds,
      );
      hadirCount = attRow?.hadir ?? 0;
      izinCount = attRow?.izin ?? 0;
      sakitCount = attRow?.sakit ?? 0;
      alphaCount = attRow?.alpha ?? 0;
    } else {
      const attRow = queryOne<{
        hadir: number;
        izin: number;
        sakit: number;
        alpha: number;
      }>(
        `SELECT
          COALESCE(SUM(CASE WHEN ar.status = 'hadir' THEN 1 ELSE 0 END), 0) AS hadir,
          COALESCE(SUM(CASE WHEN ar.status = 'izin' THEN 1 ELSE 0 END), 0) AS izin,
          COALESCE(SUM(CASE WHEN ar.status = 'sakit' THEN 1 ELSE 0 END), 0) AS sakit,
          COALESCE(SUM(CASE WHEN ar.status = 'alpha' THEN 1 ELSE 0 END), 0) AS alpha
         FROM attendance_records ar
         JOIN sessions s ON s.id = ar.session_id
         WHERE s.class_id IN (${placeholders})`,
        ...classIds,
      );
      hadirCount = attRow?.hadir ?? 0;
      izinCount = attRow?.izin ?? 0;
      sakitCount = attRow?.sakit ?? 0;
      alphaCount = attRow?.alpha ?? 0;
    }

    const assignCountRow = queryOne<{ count: number }>(
      `SELECT COUNT(*) AS count FROM assignments WHERE class_id IN (${placeholders})`,
      ...classIds,
    );
    totalAssignments = assignCountRow?.count ?? 0;

    if (user.role === 'student') {
      const subRow = queryOne<{
        submitted: number;
        on_time: number;
        graded: number;
        avg_score: number | null;
        max_score: number | null;
      }>(
        `SELECT
          COUNT(*) AS submitted,
          COALESCE(SUM(CASE WHEN sub.is_late = 0 THEN 1 ELSE 0 END), 0) AS on_time,
          COALESCE(SUM(CASE WHEN sub.score IS NOT NULL THEN 1 ELSE 0 END), 0) AS graded,
          ROUND(AVG(CASE WHEN sub.score IS NOT NULL THEN sub.score END), 1) AS avg_score,
          MAX(sub.score) AS max_score
         FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         WHERE sub.student_id = ? AND a.class_id IN (${placeholders})`,
        user.id,
        ...classIds,
      );
      submittedCount = subRow?.submitted ?? 0;
      onTimeCount = subRow?.on_time ?? 0;
      gradedCount = subRow?.graded ?? 0;
      averageScore = subRow?.avg_score ?? null;
      highestScore = subRow?.max_score ?? null;
    } else {
      const subRow = queryOne<{
        submitted: number;
        on_time: number;
        graded: number;
        avg_score: number | null;
        max_score: number | null;
      }>(
        `SELECT
          COUNT(*) AS submitted,
          COALESCE(SUM(CASE WHEN sub.is_late = 0 THEN 1 ELSE 0 END), 0) AS on_time,
          COALESCE(SUM(CASE WHEN sub.score IS NOT NULL THEN 1 ELSE 0 END), 0) AS graded,
          ROUND(AVG(CASE WHEN sub.score IS NOT NULL THEN sub.score END), 1) AS avg_score,
          MAX(sub.score) AS max_score
         FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         WHERE a.class_id IN (${placeholders})`,
        ...classIds,
      );
      submittedCount = subRow?.submitted ?? 0;
      onTimeCount = subRow?.on_time ?? 0;
      gradedCount = subRow?.graded ?? 0;
      averageScore = subRow?.avg_score ?? null;
      highestScore = subRow?.max_score ?? null;
    }

    const matRow = queryOne<{ count: number }>(
      `SELECT COUNT(*) AS count FROM materials WHERE class_id IN (${placeholders})`,
      ...classIds,
    );
    totalMaterials = matRow?.count ?? 0;

    const busiestRow = queryOne<{ day_of_week: number; cnt: number }>(
      `SELECT day_of_week, COUNT(*) AS cnt
       FROM class_schedules
       WHERE class_id IN (${placeholders})
       GROUP BY day_of_week
       ORDER BY cnt DESC, day_of_week ASC
       LIMIT 1`,
      ...classIds,
    );
    if (busiestRow) {
      busiestDay = { dayOfWeek: busiestRow.day_of_week, count: busiestRow.cnt };
    }

    if (user.role === 'student') {
      const matesRow = queryOne<{ count: number }>(
        `SELECT COUNT(DISTINCT student_id) AS count
         FROM class_enrollments
         WHERE class_id IN (${placeholders}) AND student_id != ?`,
        ...classIds,
        user.id,
      );
      studentsReached = matesRow?.count ?? 0;

      const topScoreClass = queryOne<{
        id: number;
        name: string;
        subject: string;
        avg_score: number;
      }>(
        `SELECT c.id, c.name, c.subject, ROUND(AVG(sub.score), 1) AS avg_score
         FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         JOIN classes c ON c.id = a.class_id
         WHERE sub.student_id = ? AND sub.score IS NOT NULL AND c.id IN (${placeholders})
         GROUP BY c.id
         ORDER BY avg_score DESC, c.name ASC
         LIMIT 1`,
        user.id,
        ...classIds,
      );

      if (topScoreClass) {
        topClass = {
          id: topScoreClass.id,
          name: topScoreClass.name,
          subject: topScoreClass.subject,
          metricLabel: 'Rata-rata Nilai',
          metricValue: String(topScoreClass.avg_score),
        };
      } else {
        const topAttClass = queryOne<{
          id: number;
          name: string;
          subject: string;
          hadir_cnt: number;
        }>(
          `SELECT c.id, c.name, c.subject, COUNT(*) AS hadir_cnt
           FROM attendance_records ar
           JOIN sessions s ON s.id = ar.session_id
           JOIN classes c ON c.id = s.class_id
           WHERE ar.student_id = ? AND ar.status = 'hadir' AND c.id IN (${placeholders})
           GROUP BY c.id
           ORDER BY hadir_cnt DESC, c.name ASC
           LIMIT 1`,
          user.id,
          ...classIds,
        );
        if (topAttClass) {
          topClass = {
            id: topAttClass.id,
            name: topAttClass.name,
            subject: topAttClass.subject,
            metricLabel: 'Kehadiran',
            metricValue: `${topAttClass.hadir_cnt} hadir`,
          };
        } else {
          const fallbackClass = myClasses[0];
          if (fallbackClass) {
            const fcSess = queryOne<{ count: number }>(
              'SELECT COUNT(*) AS count FROM sessions WHERE class_id = ?',
              fallbackClass.id,
            );
            topClass = {
              id: fallbackClass.id,
              name: fallbackClass.name,
              subject: fallbackClass.subject,
              metricLabel: 'Pertemuan',
              metricValue: `${fcSess?.count ?? 0} sesi`,
            };
          }
        }
      }
    } else {
      const topEnrollmentClass = queryOne<{
        id: number;
        name: string;
        subject: string;
        student_cnt: number;
      }>(
        `SELECT c.id, c.name, c.subject,
                (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = c.id) AS student_cnt
         FROM classes c
         WHERE c.id IN (${placeholders})
         ORDER BY student_cnt DESC, c.name ASC
         LIMIT 1`,
        ...classIds,
      );
      if (topEnrollmentClass) {
        topClass = {
          id: topEnrollmentClass.id,
          name: topEnrollmentClass.name,
          subject: topEnrollmentClass.subject,
          metricLabel: user.role === 'admin' ? 'Siswa Aktif' : 'Siswa Terdaftar',
          metricValue: `${topEnrollmentClass.student_cnt} siswa`,
        };
      }
    }
  }

  if (user.role === 'admin') {
    const counts = queryOne<{
      students: number;
      teachers: number;
      comments: number;
      announcements: number;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = 1) AS students,
        (SELECT COUNT(*) FROM users WHERE role = 'teacher' AND is_active = 1) AS teachers,
        (SELECT COUNT(*) FROM comments) AS comments,
        (SELECT COUNT(*) FROM announcements) AS announcements`,
    );
    studentsReached = counts?.students ?? 0;
    teachersCount = counts?.teachers ?? 0;
    commentsCount = counts?.comments ?? 0;
    announcementsCount = counts?.announcements ?? 0;
  } else if (user.role === 'teacher') {
    if (classIds.length > 0) {
      const reachedRow = queryOne<{ count: number }>(
        `SELECT COUNT(DISTINCT student_id) AS count FROM class_enrollments WHERE class_id IN (${placeholders})`,
        ...classIds,
      );
      studentsReached = reachedRow?.count ?? 0;
    }
    const cmtRow = queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM comments WHERE user_id = ?',
      user.id,
    );
    commentsCount = cmtRow?.count ?? 0;
    const annRow = queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM announcements WHERE created_by = ?',
      user.id,
    );
    announcementsCount = annRow?.count ?? 0;
  } else {
    const cmtRow = queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM comments WHERE user_id = ?',
      user.id,
    );
    commentsCount = cmtRow?.count ?? 0;
    if (classIds.length > 0) {
      const annRow = queryOne<{ count: number }>(
        `SELECT COUNT(*) AS count FROM announcements WHERE scope = 'school' OR class_id IN (${placeholders})`,
        ...classIds,
      );
      announcementsCount = annRow?.count ?? 0;
    } else {
      const annRow = queryOne<{ count: number }>(
        `SELECT COUNT(*) AS count FROM announcements WHERE scope = 'school'`,
      );
      announcementsCount = annRow?.count ?? 0;
    }
  }

  const totalMarked = hadirCount + izinCount + sakitCount + alphaCount;
  const attendanceRate = totalMarked > 0 ? Math.round((hadirCount / totalMarked) * 100) : 0;

  let persona: { title: string; subtitle: string };
  if (user.role === 'student') {
    if (attendanceRate >= 90 && hadirCount > 0) {
      persona = {
        title: 'Hadir Konsisten',
        subtitle: `Kehadiran ${attendanceRate}% di seluruh pertemuan.`,
      };
    } else if (averageScore !== null && averageScore >= 85) {
      persona = {
        title: 'Pencapai Nilai Tinggi',
        subtitle: `Rata-rata nilai tugas ${averageScore}.`,
      };
    } else if (submittedCount > 0 && onTimeCount === submittedCount) {
      persona = {
        title: 'Pengumpul Tepat Waktu',
        subtitle: `${submittedCount} tugas selesai tepat waktu.`,
      };
    } else if (commentsCount >= 2) {
      persona = {
        title: 'Aktif Berdiskusi',
        subtitle: `${commentsCount} kontribusi di diskusi kelas.`,
      };
    } else {
      persona = {
        title: 'Langkah Awal',
        subtitle: `${myClasses.length} kelas aktif di ${termName}.`,
      };
    }
  } else if (user.role === 'teacher') {
    if (gradedCount >= 3) {
      persona = {
        title: 'Penilai Responsif',
        subtitle: `${gradedCount} kiriman tugas siswa telah dinilai.`,
      };
    } else if (totalMaterials >= 3) {
      persona = {
        title: 'Berbagi Materi',
        subtitle: `${totalMaterials} materi dibagikan ke ${studentsReached} siswa.`,
      };
    } else {
      persona = {
        title: 'Pengampu Kelas',
        subtitle: `${myClasses.length} kelas dan ${totalSessions} pertemuan.`,
      };
    }
  } else {
    if (myClasses.length > 0) {
      persona = {
        title: 'Penggerak Akademik',
        subtitle: `${studentsReached} siswa dan ${teachersCount} guru dalam ${myClasses.length} kelas.`,
      };
    } else {
      persona = {
        title: 'Pengelola Portal',
        subtitle: `${termName} siap dijalankan.`,
      };
    }
  }

  res.json({
    role: user.role,
    fullName: user.fullName,
    termName,
    generatedAt: new Date().toISOString(),
    persona,
    highlights: {
      totalClasses: myClasses.length,
      totalSessions,
      attendanceRate,
      hadirCount,
      izinCount,
      sakitCount,
      alphaCount,
      totalAssignments,
      submittedCount,
      onTimeCount,
      gradedCount,
      averageScore,
      highestScore,
      totalMaterials,
      commentsCount,
      announcementsCount,
      studentsReached,
      teachersCount,
      busiestDay,
      topClass,
    },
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

  const schedulesByClass = new Map<number, Array<Record<string, unknown>>>();
  if (rows.length > 0) {
    const classIds = rows.map((c) => Number(c.id));
    const placeholders = classIds.map(() => '?').join(',');
    const allSchedules = queryAll<Record<string, unknown>>(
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
});

classesRouter.post('/classes/join', requireRole('student'), joinCodeRateLimiter, (req, res) => {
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
  closeExpiredAttendanceSessions();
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

  const allMaterials = queryAll<Record<string, unknown>>(
    `SELECT m.*, u.full_name AS author_name,
      (SELECT COUNT(*) FROM comments cm WHERE cm.target_type = 'material' AND cm.target_id = m.id) AS comment_count
     FROM materials m
     JOIN users u ON u.id = m.created_by
     WHERE m.class_id = ?
     ORDER BY m.created_at ASC`,
    classId,
  );
  const materialsBySession = new Map<number, Array<Record<string, unknown>>>();
  for (const m of allMaterials) {
    const sid = Number(m.session_id);
    const list = materialsBySession.get(sid) || [];
    list.push(m);
    materialsBySession.set(sid, list);
  }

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

  const assignmentsBySession = new Map<number, Array<Record<string, unknown>>>();
  for (const a of assignments) {
    if (a.session_id !== null && a.session_id !== undefined) {
      const sid = Number(a.session_id);
      const list = assignmentsBySession.get(sid) || [];
      list.push(a);
      assignmentsBySession.set(sid, list);
    }
  }

  const attendanceSummaryRows = queryAll<{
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
    const myRows = queryAll<Record<string, unknown>>(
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
    const mySubs = queryAll<Record<string, unknown>>(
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
