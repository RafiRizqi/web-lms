import { execDDL, getDatabaseMode, getSqliteTableColumns, queryOne } from './connection.js';

const POSTGRES_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    identifier TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    email TEXT,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS academic_terms (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS classes (
    id SERIAL PRIMARY KEY,
    term_id INTEGER NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    join_code TEXT UNIQUE,
    join_code_enabled INTEGER NOT NULL DEFAULT 1,
    weight_assignment INTEGER NOT NULL DEFAULT 40,
    weight_quiz INTEGER NOT NULL DEFAULT 40,
    weight_attendance INTEGER NOT NULL DEFAULT 20,
    kkm INTEGER NOT NULL DEFAULT 75,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `ALTER TABLE classes ADD COLUMN IF NOT EXISTS weight_assignment INTEGER NOT NULL DEFAULT 40`,
  `ALTER TABLE classes ADD COLUMN IF NOT EXISTS weight_quiz INTEGER NOT NULL DEFAULT 40`,
  `ALTER TABLE classes ADD COLUMN IF NOT EXISTS weight_attendance INTEGER NOT NULL DEFAULT 20`,
  `ALTER TABLE classes ADD COLUMN IF NOT EXISTS kkm INTEGER NOT NULL DEFAULT 75`,
  `CREATE TABLE IF NOT EXISTS class_schedules (
    id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    room TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS class_enrollments (
    id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enrolled_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    UNIQUE(class_id, student_id)
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    meeting_number INTEGER NOT NULL,
    title TEXT NOT NULL,
    session_date TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    attendance_open INTEGER NOT NULL DEFAULT 0,
    attendance_closes_at TEXT,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS materials (
    id SERIAL PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    file_name TEXT,
    file_mime TEXT,
    external_url TEXT,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS attendance_records (
    id SERIAL PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('hadir', 'izin', 'sakit', 'alpha')),
    note TEXT NOT NULL DEFAULT '',
    attachment_path TEXT,
    attachment_name TEXT,
    marked_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    marked_via TEXT NOT NULL CHECK (marked_via IN ('self', 'teacher')),
    updated_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    UNIQUE(session_id, student_id)
  )`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    instructions TEXT NOT NULL DEFAULT '',
    attachment_path TEXT,
    attachment_name TEXT,
    due_at TEXT NOT NULL,
    max_score INTEGER NOT NULL DEFAULT 100,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS submissions (
    id SERIAL PRIMARY KEY,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text_answer TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    file_name TEXT,
    submitted_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    is_late INTEGER NOT NULL DEFAULT 0,
    score DOUBLE PRECISION,
    feedback TEXT NOT NULL DEFAULT '',
    revision_requested INTEGER NOT NULL DEFAULT 0,
    revision_note TEXT NOT NULL DEFAULT '',
    revision_count INTEGER NOT NULL DEFAULT 0,
    graded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    graded_at TEXT,
    UNIQUE(assignment_id, student_id)
  )`,
  `ALTER TABLE submissions ADD COLUMN IF NOT EXISTS revision_requested INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE submissions ADD COLUMN IF NOT EXISTS revision_note TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE submissions ADD COLUMN IF NOT EXISTS revision_count INTEGER NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    scope TEXT NOT NULL CHECK (scope IN ('school', 'class')),
    class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS comments (
    id SERIAL PRIMARY KEY,
    target_type TEXT NOT NULL CHECK (target_type IN ('material', 'assignment')),
    target_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('assignment_new', 'assignment_revision', 'attendance_open', 'grade_posted', 'announcement', 'comment', 'quiz_new', 'quiz_graded')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_url TEXT NOT NULL DEFAULT '/',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check`,
  `ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN ('assignment_new', 'assignment_revision', 'attendance_open', 'grade_posted', 'announcement', 'comment', 'quiz_new', 'quiz_graded'))`,
  `CREATE TABLE IF NOT EXISTS quizzes (
    id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    max_attempts INTEGER NOT NULL DEFAULT 1,
    shuffle_questions INTEGER NOT NULL DEFAULT 0,
    shuffle_options INTEGER NOT NULL DEFAULT 0,
    show_result_mode TEXT NOT NULL DEFAULT 'immediate' CHECK (show_result_mode IN ('immediate', 'after_close')),
    opens_at TEXT,
    closes_at TEXT,
    is_published INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_questions (
    id SERIAL PRIMARY KEY,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    order_index INTEGER NOT NULL DEFAULT 1,
    type TEXT NOT NULL CHECK (type IN ('mcq', 'essay')),
    prompt TEXT NOT NULL,
    image_path TEXT,
    image_name TEXT,
    options_json TEXT NOT NULL DEFAULT '[]',
    correct_option TEXT,
    points DOUBLE PRECISION NOT NULL DEFAULT 10,
    explanation TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id SERIAL PRIMARY KEY,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'graded')),
    question_order_json TEXT NOT NULL DEFAULT '[]',
    option_order_json TEXT NOT NULL DEFAULT '{}',
    started_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    expires_at TEXT,
    submitted_at TEXT,
    earned_points DOUBLE PRECISION NOT NULL DEFAULT 0,
    max_points DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_score DOUBLE PRECISION,
    needs_manual_grading INTEGER NOT NULL DEFAULT 0,
    graded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    graded_at TEXT,
    UNIQUE(quiz_id, student_id, attempt_number)
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_answers (
    id SERIAL PRIMARY KEY,
    attempt_id INTEGER NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
    selected_option TEXT,
    essay_text TEXT NOT NULL DEFAULT '',
    is_correct INTEGER,
    points_awarded DOUBLE PRECISION,
    feedback TEXT NOT NULL DEFAULT '',
    UNIQUE(attempt_id, question_id)
  )`,
  `CREATE TABLE IF NOT EXISTS class_report_notes (
    id SERIAL PRIMARY KEY,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note TEXT NOT NULL DEFAULT '',
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    UNIQUE(class_id, student_id)
  )`,
  `CREATE TABLE IF NOT EXISTS material_completions (
    id SERIAL PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    completed_at TEXT NOT NULL DEFAULT to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    UNIQUE(material_id, student_id)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_identifier_lower ON users (LOWER(identifier))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_classes_join_code_lower ON classes (LOWER(join_code)) WHERE join_code IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_classes_term ON classes(term_id)`,
  `CREATE INDEX IF NOT EXISTS idx_classes_teacher ON classes(teacher_id)`,
  `CREATE INDEX IF NOT EXISTS idx_enrollments_student ON class_enrollments(student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_class ON sessions(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_materials_session ON materials(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance_records(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_class ON assignments(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read)`,
  `CREATE INDEX IF NOT EXISTS idx_quizzes_class ON quizzes(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, order_index)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_student ON quiz_attempts(quiz_id, student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_answers_attempt ON quiz_answers(attempt_id)`,
  `CREATE INDEX IF NOT EXISTS idx_report_notes_class ON class_report_notes(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_material_completions_material ON material_completions(material_id)`,
];

const SQLITE_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    identifier TEXT NOT NULL UNIQUE COLLATE NOCASE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    email TEXT,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS academic_terms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    term_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    teacher_id INTEGER NOT NULL,
    join_code TEXT UNIQUE COLLATE NOCASE,
    join_code_enabled INTEGER NOT NULL DEFAULT 1,
    weight_assignment INTEGER NOT NULL DEFAULT 40,
    weight_quiz INTEGER NOT NULL DEFAULT 40,
    weight_attendance INTEGER NOT NULL DEFAULT 20,
    kkm INTEGER NOT NULL DEFAULT 75,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (term_id) REFERENCES academic_terms(id) ON DELETE RESTRICT,
    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS class_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    room TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS class_enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(class_id, student_id),
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    meeting_number INTEGER NOT NULL,
    title TEXT NOT NULL,
    session_date TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    attendance_open INTEGER NOT NULL DEFAULT 0,
    attendance_closes_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    file_name TEXT,
    file_mime TEXT,
    external_url TEXT,
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS attendance_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('hadir', 'izin', 'sakit', 'alpha')),
    note TEXT NOT NULL DEFAULT '',
    attachment_path TEXT,
    attachment_name TEXT,
    marked_by INTEGER NOT NULL,
    marked_via TEXT NOT NULL CHECK (marked_via IN ('self', 'teacher')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(session_id, student_id),
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    session_id INTEGER,
    title TEXT NOT NULL,
    instructions TEXT NOT NULL DEFAULT '',
    attachment_path TEXT,
    attachment_name TEXT,
    due_at TEXT NOT NULL,
    max_score INTEGER NOT NULL DEFAULT 100,
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    text_answer TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    file_name TEXT,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
    is_late INTEGER NOT NULL DEFAULT 0,
    score REAL,
    feedback TEXT NOT NULL DEFAULT '',
    revision_requested INTEGER NOT NULL DEFAULT 0,
    revision_note TEXT NOT NULL DEFAULT '',
    revision_count INTEGER NOT NULL DEFAULT 0,
    graded_by INTEGER,
    graded_at TEXT,
    UNIQUE(assignment_id, student_id),
    FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope TEXT NOT NULL CHECK (scope IN ('school', 'class')),
    class_id INTEGER,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_type TEXT NOT NULL CHECK (target_type IN ('material', 'assignment')),
    target_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('assignment_new', 'assignment_revision', 'attendance_open', 'grade_posted', 'announcement', 'comment', 'quiz_new', 'quiz_graded')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_url TEXT NOT NULL DEFAULT '/',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    session_id INTEGER,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    max_attempts INTEGER NOT NULL DEFAULT 1,
    shuffle_questions INTEGER NOT NULL DEFAULT 0,
    shuffle_options INTEGER NOT NULL DEFAULT 0,
    show_result_mode TEXT NOT NULL DEFAULT 'immediate' CHECK (show_result_mode IN ('immediate', 'after_close')),
    opens_at TEXT,
    closes_at TEXT,
    is_published INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    order_index INTEGER NOT NULL DEFAULT 1,
    type TEXT NOT NULL CHECK (type IN ('mcq', 'essay')),
    prompt TEXT NOT NULL,
    image_path TEXT,
    image_name TEXT,
    options_json TEXT NOT NULL DEFAULT '[]',
    correct_option TEXT,
    points REAL NOT NULL DEFAULT 10,
    explanation TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'graded')),
    question_order_json TEXT NOT NULL DEFAULT '[]',
    option_order_json TEXT NOT NULL DEFAULT '{}',
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT,
    submitted_at TEXT,
    earned_points REAL NOT NULL DEFAULT 0,
    max_points REAL NOT NULL DEFAULT 0,
    total_score REAL,
    needs_manual_grading INTEGER NOT NULL DEFAULT 0,
    graded_by INTEGER,
    graded_at TEXT,
    UNIQUE(quiz_id, student_id, attempt_number),
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    selected_option TEXT,
    essay_text TEXT NOT NULL DEFAULT '',
    is_correct INTEGER,
    points_awarded REAL,
    feedback TEXT NOT NULL DEFAULT '',
    UNIQUE(attempt_id, question_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES quiz_questions(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS class_report_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    updated_by INTEGER,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(class_id, student_id),
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS material_completions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(material_id, student_id),
    FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_classes_term ON classes(term_id)`,
  `CREATE INDEX IF NOT EXISTS idx_classes_teacher ON classes(teacher_id)`,
  `CREATE INDEX IF NOT EXISTS idx_enrollments_student ON class_enrollments(student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_class ON sessions(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_materials_session ON materials(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance_records(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_class ON assignments(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read)`,
  `CREATE INDEX IF NOT EXISTS idx_quizzes_class ON quizzes(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, order_index)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_student ON quiz_attempts(quiz_id, student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_answers_attempt ON quiz_answers(attempt_id)`,
  `CREATE INDEX IF NOT EXISTS idx_report_notes_class ON class_report_notes(class_id)`,
  `CREATE INDEX IF NOT EXISTS idx_material_completions_material ON material_completions(material_id)`,
];

export async function initializeSchema(): Promise<void> {
  if (getDatabaseMode() === 'neon-postgres') {
    await execDDL(POSTGRES_DDL);
    return;
  }

  await execDDL(SQLITE_DDL);
  const cols = await getSqliteTableColumns('users');
  if (!cols.includes('token_version')) {
    await execDDL(['ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1']);
  }
  const classCols = await getSqliteTableColumns('classes');
  const classMigrations: string[] = [];
  if (!classCols.includes('weight_assignment')) {
    classMigrations.push('ALTER TABLE classes ADD COLUMN weight_assignment INTEGER NOT NULL DEFAULT 40');
  }
  if (!classCols.includes('weight_quiz')) {
    classMigrations.push('ALTER TABLE classes ADD COLUMN weight_quiz INTEGER NOT NULL DEFAULT 40');
  }
  if (!classCols.includes('weight_attendance')) {
    classMigrations.push('ALTER TABLE classes ADD COLUMN weight_attendance INTEGER NOT NULL DEFAULT 20');
  }
  if (!classCols.includes('kkm')) {
    classMigrations.push('ALTER TABLE classes ADD COLUMN kkm INTEGER NOT NULL DEFAULT 75');
  }
  if (classMigrations.length > 0) {
    await execDDL(classMigrations);
  }
  const subCols = await getSqliteTableColumns('submissions');
  const subMigrations: string[] = [];
  if (!subCols.includes('revision_requested')) {
    subMigrations.push('ALTER TABLE submissions ADD COLUMN revision_requested INTEGER NOT NULL DEFAULT 0');
  }
  if (!subCols.includes('revision_note')) {
    subMigrations.push("ALTER TABLE submissions ADD COLUMN revision_note TEXT NOT NULL DEFAULT ''");
  }
  if (!subCols.includes('revision_count')) {
    subMigrations.push('ALTER TABLE submissions ADD COLUMN revision_count INTEGER NOT NULL DEFAULT 0');
  }
  if (subMigrations.length > 0) {
    await execDDL(subMigrations);
  }
  const notifTable = await queryOne<{ sql: string | null }>(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'notifications'",
  );
  if (notifTable?.sql && !notifTable.sql.includes('assignment_revision')) {
    await execDDL([
      `CREATE TABLE notifications_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('assignment_new', 'assignment_revision', 'attendance_open', 'grade_posted', 'announcement', 'comment', 'quiz_new', 'quiz_graded')),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        link_url TEXT NOT NULL DEFAULT '/',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `INSERT INTO notifications_new (id, user_id, type, title, message, link_url, is_read, created_at)
       SELECT id, user_id, type, title, message, link_url, is_read, created_at FROM notifications`,
      `DROP TABLE notifications`,
      `ALTER TABLE notifications_new RENAME TO notifications`,
      `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read)`,
    ]);
  }
}
