import { queryAll, queryOne } from '../db/connection.js';

export type Predicate = 'A' | 'B' | 'C' | 'D';

export interface GradingConfig {
  weightAssignment: number;
  weightQuiz: number;
  weightAttendance: number;
  kkm: number;
}

export interface AttendanceDetail {
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  recordedCount: number;
  totalSessions: number;
}

export interface GradebookAssignmentScore {
  submitted: boolean;
  score: number | null;
  isLate: boolean;
  feedback: string;
}

export interface GradebookQuizScore {
  attempted: boolean;
  score: number | null;
  needsGrading: boolean;
  attemptsCount: number;
  hidden: boolean;
}

export interface GradebookRow {
  studentId: number;
  identifier: string;
  fullName: string;
  submittedCount: number;
  totalAssignments: number;
  completedQuizzes: number;
  totalQuizzes: number;
  assignmentScore: number | null;
  quizScore: number | null;
  attendanceScore: number | null;
  attendanceDetail: AttendanceDetail;
  finalScore: number | null;
  average: number | null;
  predicate: Predicate | null;
  passedKkm: boolean | null;
  reportNote: string;
  riskReasons: string[];
  scores: Record<number, GradebookAssignmentScore>;
  quizScores: Record<number, GradebookQuizScore>;
}

export interface AtRiskStudent {
  studentId: number;
  identifier: string;
  fullName: string;
  finalScore: number | null;
  attendanceScore: number | null;
  reasons: string[];
}

export interface ClassAnalytics {
  studentCount: number;
  gradedStudentCount: number;
  classAverage: number | null;
  passedCount: number;
  passRate: number;
  predicateCounts: Record<Predicate, number>;
  atRiskCount: number;
  atRiskStudents: AtRiskStudent[];
}

export interface ClassGradebookResult {
  class: {
    id: number;
    name: string;
    subject: string;
    teacher_id: number;
    term_id: number;
  };
  gradingConfig: GradingConfig;
  assignments: Array<{ id: number; title: string; due_at: string; max_score: number }>;
  quizzes: Array<{
    id: number;
    title: string;
    closes_at: string | null;
    duration_minutes: number;
    show_result_mode: string;
  }>;
  analytics: ClassAnalytics;
  rows: GradebookRow[];
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getPredicate(score: number | null, kkm: number): Predicate | null {
  if (score === null) return null;
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= kkm) return 'C';
  return 'D';
}

export function computeWeightedScore(
  components: Array<{ score: number | null; weight: number }>,
): number | null {
  let activeWeight = 0;
  let weightedSum = 0;
  for (const c of components) {
    if (c.score !== null && c.weight > 0) {
      activeWeight += c.weight;
      weightedSum += c.score * c.weight;
    }
  }
  if (activeWeight <= 0) return null;
  return round1(weightedSum / activeWeight);
}

export async function computeClassGradebook(
  classId: number,
  options: {
    viewerRole: 'admin' | 'teacher' | 'student';
    viewerId: number;
    onlyStudentId?: number;
  },
): Promise<ClassGradebookResult | null> {
  const cls = await queryOne<{
    id: number;
    name: string;
    subject: string;
    teacher_id: number;
    term_id: number;
    weight_assignment: number | null;
    weight_quiz: number | null;
    weight_attendance: number | null;
    kkm: number | null;
  }>(
    `SELECT id, name, subject, teacher_id, term_id,
            weight_assignment, weight_quiz, weight_attendance, kkm
     FROM classes WHERE id = ?`,
    classId,
  );
  if (!cls) return null;

  const gradingConfig: GradingConfig = {
    weightAssignment:
      cls.weight_assignment === null || cls.weight_assignment === undefined
        ? 40
        : Number(cls.weight_assignment),
    weightQuiz:
      cls.weight_quiz === null || cls.weight_quiz === undefined ? 40 : Number(cls.weight_quiz),
    weightAttendance:
      cls.weight_attendance === null || cls.weight_attendance === undefined
        ? 20
        : Number(cls.weight_attendance),
    kkm: cls.kkm === null || cls.kkm === undefined ? 75 : Number(cls.kkm),
  };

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

  const sessions = await queryAll<{ id: number }>(
    'SELECT id FROM sessions WHERE class_id = ?',
    classId,
  );
  const totalSessions = sessions.length;

  const targetStudentId =
    options.onlyStudentId ?? (options.viewerRole === 'student' ? options.viewerId : undefined);
  const studentFilter = targetStudentId !== undefined ? 'AND u.id = ?' : '';
  const studentParams: (string | number)[] =
    targetStudentId !== undefined ? [classId, targetStudentId] : [classId];

  const students = await queryAll<{ id: number; identifier: string; full_name: string }>(
    `SELECT u.id, u.identifier, u.full_name
     FROM class_enrollments ce
     JOIN users u ON u.id = ce.student_id
     WHERE ce.class_id = ? ${studentFilter}
     ORDER BY u.full_name ASC`,
    ...studentParams,
  );

  const submissions = await queryAll<{
    assignment_id: number;
    student_id: number;
    score: number | null;
    is_late: number;
    feedback: string;
  }>(
    `SELECT sub.assignment_id, sub.student_id, sub.score, sub.is_late, sub.feedback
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

  const attendanceRecords = await queryAll<{
    student_id: number;
    status: 'hadir' | 'izin' | 'sakit' | 'alpha';
  }>(
    `SELECT ar.student_id, ar.status
     FROM attendance_records ar
     JOIN sessions s ON s.id = ar.session_id
     WHERE s.class_id = ?`,
    classId,
  );

  const reportNotes = await queryAll<{ student_id: number; note: string }>(
    'SELECT student_id, note FROM class_report_notes WHERE class_id = ?',
    classId,
  );

  const subMap = new Map<string, (typeof submissions)[number]>();
  for (const s of submissions) {
    subMap.set(`${s.student_id}:${s.assignment_id}`, s);
  }

  const quizMap = new Map<string, typeof quizAttempts>();
  for (const qa of quizAttempts) {
    const key = `${qa.student_id}:${qa.quiz_id}`;
    const list = quizMap.get(key) || [];
    list.push(qa);
    quizMap.set(key, list);
  }

  const attMap = new Map<number, { hadir: number; izin: number; sakit: number; alpha: number }>();
  for (const ar of attendanceRecords) {
    const entry = attMap.get(ar.student_id) || { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
    if (ar.status === 'hadir') entry.hadir++;
    else if (ar.status === 'izin') entry.izin++;
    else if (ar.status === 'sakit') entry.sakit++;
    else if (ar.status === 'alpha') entry.alpha++;
    attMap.set(ar.student_id, entry);
  }

  const noteMap = new Map<number, string>();
  for (const n of reportNotes) {
    noteMap.set(n.student_id, n.note || '');
  }

  const isStudentViewer = options.viewerRole === 'student';
  const nowMs = Date.now();

  const rows: GradebookRow[] = students.map((st) => {
    const scores: Record<number, GradebookAssignmentScore> = {};
    const quizScores: Record<number, GradebookQuizScore> = {};

    let assignNormSum = 0;
    let assignGradedCount = 0;
    let submittedCount = 0;
    let missedWork = 0;

    for (const a of assignments) {
      const found = subMap.get(`${st.id}:${a.id}`);
      if (found) {
        submittedCount++;
        if (found.score !== null) {
          const maxScore = Math.max(1, Number(a.max_score) || 100);
          const normalized = Math.max(0, Math.min(100, (Number(found.score) / maxScore) * 100));
          assignNormSum += normalized;
          assignGradedCount++;
        }
        scores[a.id] = {
          submitted: true,
          score: found.score !== null ? Number(found.score) : null,
          isLate: found.is_late === 1,
          feedback: found.feedback || '',
        };
      } else {
        if (a.due_at && new Date(a.due_at).getTime() < nowMs) {
          missedWork++;
        }
        scores[a.id] = {
          submitted: false,
          score: null,
          isLate: false,
          feedback: '',
        };
      }
    }

    let quizBestSum = 0;
    let quizGradedCount = 0;
    let completedQuizzes = 0;

    for (const q of quizzes) {
      const list = quizMap.get(`${st.id}:${q.id}`) || [];
      const hidden =
        isStudentViewer &&
        q.show_result_mode === 'after_close' &&
        !(q.closes_at && new Date(q.closes_at).getTime() <= nowMs);

      if (list.length === 0) {
        if (q.closes_at && new Date(q.closes_at).getTime() < nowMs) {
          missedWork++;
        }
        quizScores[q.id] = {
          attempted: false,
          score: null,
          needsGrading: false,
          attemptsCount: 0,
          hidden: false,
        };
        continue;
      }

      completedQuizzes++;
      const gradedAttempts = list.filter(
        (qa) => qa.total_score !== null && qa.needs_manual_grading === 0,
      );
      const bestScore =
        gradedAttempts.length > 0
          ? Math.max(...gradedAttempts.map((qa) => Number(qa.total_score)))
          : null;
      const needsGrading = list.some((qa) => qa.needs_manual_grading === 1);

      if (bestScore !== null && !hidden) {
        quizBestSum += Math.max(0, Math.min(100, bestScore));
        quizGradedCount++;
      }

      quizScores[q.id] = {
        attempted: true,
        score: hidden ? null : bestScore,
        needsGrading,
        attemptsCount: list.length,
        hidden,
      };
    }

    const attCounts = attMap.get(st.id) || { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
    const recordedCount = attCounts.hadir + attCounts.izin + attCounts.sakit + attCounts.alpha;
    const attendanceDetail: AttendanceDetail = {
      ...attCounts,
      recordedCount,
      totalSessions,
    };

    const assignmentScore = assignGradedCount > 0 ? round1(assignNormSum / assignGradedCount) : null;
    const quizScore = quizGradedCount > 0 ? round1(quizBestSum / quizGradedCount) : null;
    const attendanceScore =
      recordedCount > 0
        ? round1((attCounts.hadir * 100 + (attCounts.izin + attCounts.sakit) * 50) / recordedCount)
        : null;

    const finalScore = computeWeightedScore([
      { score: assignmentScore, weight: gradingConfig.weightAssignment },
      { score: quizScore, weight: gradingConfig.weightQuiz },
      { score: attendanceScore, weight: gradingConfig.weightAttendance },
    ]);

    const predicate = getPredicate(finalScore, gradingConfig.kkm);
    const passedKkm = finalScore === null ? null : finalScore >= gradingConfig.kkm;

    const riskReasons: string[] = [];
    if (finalScore !== null && finalScore < gradingConfig.kkm) {
      riskReasons.push(`Nilai di bawah KKM (${finalScore} < ${gradingConfig.kkm})`);
    }
    if (attendanceScore !== null && attendanceScore < 75) {
      riskReasons.push(`Kehadiran rendah (${attendanceScore}%)`);
    }
    if (missedWork >= 2) {
      riskReasons.push(`${missedWork} tugas/kuis terlewat`);
    }

    return {
      studentId: st.id,
      identifier: st.identifier,
      fullName: st.full_name,
      submittedCount,
      totalAssignments: assignments.length,
      completedQuizzes,
      totalQuizzes: quizzes.length,
      assignmentScore,
      quizScore,
      attendanceScore,
      attendanceDetail,
      finalScore,
      average: finalScore,
      predicate,
      passedKkm,
      reportNote: noteMap.get(st.id) || '',
      riskReasons,
      scores,
      quizScores,
    };
  });

  const predicateCounts: Record<Predicate, number> = { A: 0, B: 0, C: 0, D: 0 };
  let finalSum = 0;
  let gradedStudentCount = 0;
  let passedCount = 0;
  const atRiskStudents: AtRiskStudent[] = [];

  for (const r of rows) {
    if (r.finalScore !== null) {
      finalSum += r.finalScore;
      gradedStudentCount++;
      if (r.passedKkm) passedCount++;
      if (r.predicate) predicateCounts[r.predicate]++;
    }
    if (r.riskReasons.length > 0) {
      atRiskStudents.push({
        studentId: r.studentId,
        identifier: r.identifier,
        fullName: r.fullName,
        finalScore: r.finalScore,
        attendanceScore: r.attendanceScore,
        reasons: r.riskReasons,
      });
    }
  }

  const analytics: ClassAnalytics = {
    studentCount: rows.length,
    gradedStudentCount,
    classAverage: gradedStudentCount > 0 ? round1(finalSum / gradedStudentCount) : null,
    passedCount,
    passRate: gradedStudentCount > 0 ? Math.round((passedCount / gradedStudentCount) * 100) : 0,
    predicateCounts,
    atRiskCount: atRiskStudents.length,
    atRiskStudents,
  };

  return {
    class: {
      id: cls.id,
      name: cls.name,
      subject: cls.subject,
      teacher_id: cls.teacher_id,
      term_id: cls.term_id,
    },
    gradingConfig,
    assignments,
    quizzes,
    analytics,
    rows,
  };
}
