import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db/connection.js';
import { authenticate, canManageClass } from '../middleware/auth.js';
import { asyncHandler } from '../utils/errors.js';
import { computeClassGradebook, getPredicate, round1 } from '../utils/grading.js';
import { emitToClass } from '../utils/realtime.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

function parsePercentInt(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0 || num > 100) {
    return null;
  }
  return num;
}

reportsRouter.patch(
  '/classes/:classId/grading-config',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    if (!Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res.status(403).json({
        error: 'Hanya Guru pengampu atau Admin yang dapat mengatur bobot nilai dan KKM.',
      });
      return;
    }

    const weightAssignment = parsePercentInt(req.body?.weightAssignment);
    const weightQuiz = parsePercentInt(req.body?.weightQuiz);
    const weightAttendance = parsePercentInt(req.body?.weightAttendance);
    const kkm = parsePercentInt(req.body?.kkm);

    if (
      weightAssignment === null ||
      weightQuiz === null ||
      weightAttendance === null ||
      kkm === null
    ) {
      res.status(400).json({ error: 'Bobot dan KKM harus berupa bilangan bulat antara 0 dan 100.' });
      return;
    }

    const total = weightAssignment + weightQuiz + weightAttendance;
    if (total !== 100) {
      res.status(400).json({
        error: `Total bobot harus tepat 100% (saat ini ${total}%).`,
      });
      return;
    }

    const existing = await queryOne<{ id: number }>('SELECT id FROM classes WHERE id = ?', classId);
    if (!existing) {
      res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      return;
    }

    await execute(
      `UPDATE classes
       SET weight_assignment = ?, weight_quiz = ?, weight_attendance = ?, kkm = ?
       WHERE id = ?`,
      weightAssignment,
      weightQuiz,
      weightAttendance,
      kkm,
      classId,
    );

    const gradingConfig = { weightAssignment, weightQuiz, weightAttendance, kkm };
    await emitToClass(classId, 'gradebook:updated', { action: 'config' });
    res.json({ gradingConfig, message: 'Pengaturan bobot nilai dan KKM berhasil disimpan.' });
  }),
);

reportsRouter.put(
  '/classes/:classId/report-notes/:studentId',
  asyncHandler(async (req, res) => {
    const classId = Number(req.params.classId);
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(classId) || !Number.isInteger(studentId)) {
      res.status(400).json({ error: 'ID kelas atau siswa tidak valid.' });
      return;
    }
    if (!(await canManageClass(req.user!, classId))) {
      res.status(403).json({
        error: 'Hanya Guru pengampu atau Admin yang dapat mengisi catatan rapor.',
      });
      return;
    }

    const enrollment = await queryOne<{ id: number }>(
      'SELECT id FROM class_enrollments WHERE class_id = ? AND student_id = ?',
      classId,
      studentId,
    );
    if (!enrollment) {
      res.status(404).json({ error: 'Siswa tidak terdaftar pada kelas ini.' });
      return;
    }

    const rawNote = typeof req.body?.note === 'string' ? req.body.note : '';
    const note = rawNote.trim().slice(0, 1000);
    const nowIso = new Date().toISOString();

    await execute(
      `INSERT INTO class_report_notes (class_id, student_id, note, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(class_id, student_id) DO UPDATE SET
         note = excluded.note,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
      classId,
      studentId,
      note,
      req.user!.id,
      nowIso,
    );

    await emitToClass(classId, 'gradebook:updated', { action: 'note', studentId });
    res.json({ studentId, note, updatedAt: nowIso, message: 'Catatan rapor berhasil disimpan.' });
  }),
);

reportsRouter.get(
  '/reports/meta',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const terms = await queryAll<{
      id: number;
      name: string;
      start_date: string;
      end_date: string;
      is_active: number;
    }>(
      'SELECT id, name, start_date, end_date, is_active FROM academic_terms ORDER BY is_active DESC, start_date DESC',
    );
    const activeTerm = terms.find((t) => t.is_active === 1) || terms[0] || null;
    const requestedTermId = req.query.termId ? Number(req.query.termId) : null;
    const termId =
      requestedTermId && terms.some((t) => t.id === requestedTermId)
        ? requestedTermId
        : activeTerm?.id ?? null;

    let students: Array<{ id: number; identifier: string; full_name: string }> = [];

    if (user.role === 'student') {
      students = [{ id: user.id, identifier: user.identifier, full_name: user.fullName }];
    } else if (user.role === 'teacher') {
      if (termId !== null) {
        students = await queryAll<{ id: number; identifier: string; full_name: string }>(
          `SELECT DISTINCT u.id, u.identifier, u.full_name
           FROM class_enrollments ce
           JOIN classes c ON c.id = ce.class_id
           JOIN users u ON u.id = ce.student_id
           WHERE c.teacher_id = ? AND c.term_id = ? AND u.is_active = 1
           ORDER BY u.full_name ASC`,
          user.id,
          termId,
        );
      }
    } else {
      if (termId !== null) {
        students = await queryAll<{ id: number; identifier: string; full_name: string }>(
          `SELECT DISTINCT u.id, u.identifier, u.full_name
           FROM class_enrollments ce
           JOIN classes c ON c.id = ce.class_id
           JOIN users u ON u.id = ce.student_id
           WHERE c.term_id = ? AND u.is_active = 1
           ORDER BY u.full_name ASC`,
          termId,
        );
      }
      if (students.length === 0) {
        students = await queryAll<{ id: number; identifier: string; full_name: string }>(
          `SELECT id, identifier, full_name
           FROM users
           WHERE role = 'student' AND is_active = 1
           ORDER BY full_name ASC`,
        );
      }
    }

    res.json({
      terms,
      activeTermId: termId,
      students,
    });
  }),
);

reportsRouter.get(
  '/reports/semester',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const terms = await queryAll<{
      id: number;
      name: string;
      start_date: string;
      end_date: string;
      is_active: number;
    }>(
      'SELECT id, name, start_date, end_date, is_active FROM academic_terms ORDER BY is_active DESC, start_date DESC',
    );
    if (terms.length === 0) {
      res.json({
        term: null,
        student: null,
        generatedAt: new Date().toISOString(),
        summary: {
          totalSubjects: 0,
          gradedSubjects: 0,
          passedSubjects: 0,
          overallAverage: null,
          overallPredicate: null,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
          attendanceScore: null,
        },
        subjects: [],
      });
      return;
    }

    const reqTermId = req.query.termId ? Number(req.query.termId) : null;
    const term =
      (reqTermId && terms.find((t) => t.id === reqTermId)) ||
      terms.find((t) => t.is_active === 1) ||
      terms[0];

    let targetStudentId: number | null = null;
    if (user.role === 'student') {
      targetStudentId = user.id;
    } else if (req.query.studentId) {
      const parsed = Number(req.query.studentId);
      if (!Number.isInteger(parsed)) {
        res.status(400).json({ error: 'ID siswa tidak valid.' });
        return;
      }
      targetStudentId = parsed;
    } else {
      if (user.role === 'teacher') {
        const first = await queryOne<{ id: number }>(
          `SELECT u.id
           FROM class_enrollments ce
           JOIN classes c ON c.id = ce.class_id
           JOIN users u ON u.id = ce.student_id
           WHERE c.teacher_id = ? AND c.term_id = ? AND u.is_active = 1
           ORDER BY u.full_name ASC
           LIMIT 1`,
          user.id,
          term.id,
        );
        targetStudentId = first?.id ?? null;
      } else {
        const first = await queryOne<{ id: number }>(
          `SELECT u.id
           FROM class_enrollments ce
           JOIN classes c ON c.id = ce.class_id
           JOIN users u ON u.id = ce.student_id
           WHERE c.term_id = ? AND u.is_active = 1
           ORDER BY u.full_name ASC
           LIMIT 1`,
          term.id,
        );
        targetStudentId = first?.id ?? null;
      }
    }

    if (targetStudentId === null) {
      res.json({
        term,
        student: null,
        generatedAt: new Date().toISOString(),
        summary: {
          totalSubjects: 0,
          gradedSubjects: 0,
          passedSubjects: 0,
          overallAverage: null,
          overallPredicate: null,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
          attendanceScore: null,
        },
        subjects: [],
      });
      return;
    }

    if (user.role === 'teacher') {
      const teaches = await queryOne<{ id: number }>(
        `SELECT ce.id
         FROM class_enrollments ce
         JOIN classes c ON c.id = ce.class_id
         WHERE c.teacher_id = ? AND c.term_id = ? AND ce.student_id = ?
         LIMIT 1`,
        user.id,
        term.id,
        targetStudentId,
      );
      if (!teaches) {
        res.status(403).json({
          error: 'Anda tidak memiliki akses ke rapor siswa di luar kelas yang Anda ampu.',
        });
        return;
      }
    }

    const student = await queryOne<{
      id: number;
      identifier: string;
      full_name: string;
      email: string | null;
    }>(
      "SELECT id, identifier, full_name, email FROM users WHERE id = ? AND role = 'student'",
      targetStudentId,
    );
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    const enrolledClasses = await queryAll<{
      id: number;
      name: string;
      subject: string;
      teacher_id: number;
      teacher_name: string;
    }>(
      `SELECT c.id, c.name, c.subject, c.teacher_id, u.full_name AS teacher_name
       FROM class_enrollments ce
       JOIN classes c ON c.id = ce.class_id
       JOIN users u ON u.id = c.teacher_id
       WHERE ce.student_id = ? AND c.term_id = ?
       ORDER BY c.subject ASC, c.name ASC`,
      targetStudentId,
      term.id,
    );

    const subjects = [];
    let finalSum = 0;
    let gradedSubjects = 0;
    let passedSubjects = 0;
    let totalHadir = 0;
    let totalIzin = 0;
    let totalSakit = 0;
    let totalAlpha = 0;
    let totalRecorded = 0;

    for (const cls of enrolledClasses) {
      const gb = await computeClassGradebook(cls.id, {
        viewerRole: user.role,
        viewerId: user.id,
        onlyStudentId: targetStudentId,
      });
      const row = gb?.rows[0];
      if (!gb || !row) continue;

      if (row.finalScore !== null) {
        finalSum += row.finalScore;
        gradedSubjects++;
        if (row.passedKkm) passedSubjects++;
      }

      totalHadir += row.attendanceDetail.hadir;
      totalIzin += row.attendanceDetail.izin;
      totalSakit += row.attendanceDetail.sakit;
      totalAlpha += row.attendanceDetail.alpha;
      totalRecorded += row.attendanceDetail.recordedCount;

      subjects.push({
        classId: cls.id,
        className: cls.name,
        subject: cls.subject,
        teacherName: cls.teacher_name,
        kkm: gb.gradingConfig.kkm,
        gradingConfig: gb.gradingConfig,
        assignmentScore: row.assignmentScore,
        quizScore: row.quizScore,
        attendanceScore: row.attendanceScore,
        attendanceDetail: row.attendanceDetail,
        finalScore: row.finalScore,
        predicate: row.predicate,
        passedKkm: row.passedKkm,
        reportNote: row.reportNote,
        canEditNote: user.role === 'admin' || cls.teacher_id === user.id,
        totalAssignments: row.totalAssignments,
        submittedAssignments: row.submittedCount,
        totalQuizzes: row.totalQuizzes,
        completedQuizzes: row.completedQuizzes,
      });
    }

    const overallAverage = gradedSubjects > 0 ? round1(finalSum / gradedSubjects) : null;
    const overallPredicate = getPredicate(overallAverage, 75);
    const attendanceScore =
      totalRecorded > 0
        ? round1((totalHadir * 100 + (totalIzin + totalSakit) * 50) / totalRecorded)
        : null;

    res.json({
      term,
      student,
      generatedAt: new Date().toISOString(),
      summary: {
        totalSubjects: subjects.length,
        gradedSubjects,
        passedSubjects,
        overallAverage,
        overallPredicate,
        hadir: totalHadir,
        izin: totalIzin,
        sakit: totalSakit,
        alpha: totalAlpha,
        attendanceScore,
      },
      subjects,
    });
  }),
);
