export type Role = "admin" | "guru" | "siswa";

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
  name: string;
  fullName: string;
  title: string;
}

export interface ScheduleItem {
  id: string;
  courseId: string;
  courseTitle: string;
  day: string;
  month: string;
  title: string;
  timeLabel: string;
  type: string;
  tone: string;
}

export interface AnnouncementItem {
  id: number;
  courseId: string;
  courseTitle: string;
  authorName: string;
  message: string;
  createdAt: string;
}

export interface DiscussionReplyItem {
  id: string;
  postId: string;
  authorId: number | null;
  authorName: string;
  authorRole: Role;
  content: string;
  createdAt: string;
}

export interface DiscussionPostItem {
  id: string;
  courseId: string;
  authorId: number | null;
  authorName: string;
  authorRole: Role;
  title: string;
  content: string;
  isPinned: boolean;
  isResolved: boolean;
  createdAt: string;
  replies: DiscussionReplyItem[];
}

// --- SISWA ---
export interface SiswaModule {
  id: string;
  title: string;
  duration: string;
  summary: string;
  paragraphs: string[];
  points: string[];
  tip: string | null;
}

export interface SiswaCourse {
  id: string;
  title: string;
  category: string;
  coverBg: string;
  catColor: string;
  motifDesktop: string;
  motifMobile: string;
  icon: string;
  duration: string;
  description: string;
  instructor: string;
  lastModuleId: string | null;
  completedModuleIds: string[];
  modules: SiswaModule[];
}

export interface SiswaSubmission {
  id: string;
  answer: string;
  submittedAt: string;
  score: number | null;
  feedback: string | null;
  gradedAt: string | null;
}

export interface SiswaAssignment {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: string;
  description: string;
  dueLabel: string;
  createdAt: string;
  submission: SiswaSubmission | null;
}

export interface SiswaBootstrap {
  user: AuthUser;
  dateLabel: string;
  courses: SiswaCourse[];
  notes: Record<string, string>;
  assignments: SiswaAssignment[];
  schedules: ScheduleItem[];
  announcements: AnnouncementItem[];
  discussions: DiscussionPostItem[];
}

// --- GURU ---
export interface GuruRosterItem {
  id: number;
  name: string;
  email: string;
  doneModules: number;
  totalModules: number;
  progress: number;
  status: "Selesai" | "Aktif";
}

export interface GuruClass {
  id: string;
  title: string;
  category: string;
  coverBg: string;
  catColor: string;
  icon: string;
  duration: string;
  description: string;
  studentCount: number;
  avgProgress: number;
  moduleCount: number;
  modules: AdminModuleItem[];
  roster: GuruRosterItem[];
}

export interface GuruSubmissionItem {
  id: string;
  studentId: number;
  studentName: string;
  submittedAt: string;
  answer: string;
  score: number | null;
  feedback: string;
  gradedAt: string | null;
}

export interface GuruGradingTask {
  id: string;
  title: string;
  type: string;
  description: string;
  courseId: string;
  courseTitle: string;
  dueLabel: string;
  bg: string;
  iconDesktop: string;
  iconMobile: string;
  submitted: number;
  total: number;
  pendingCount: number;
  submissions: GuruSubmissionItem[];
}

export interface GuruBootstrap {
  user: AuthUser;
  dateLabel: string;
  classes: GuruClass[];
  gradingQueue: GuruGradingTask[];
  schedules: ScheduleItem[];
  announcements: AnnouncementItem[];
  discussions: DiscussionPostItem[];
}

// --- ADMIN ---
export interface AdminModuleItem {
  id: string;
  sortOrder: number;
  title: string;
  duration: string;
  summary: string;
  paragraphs: string[];
  points: string[];
  tip: string;
}

export interface AdminCourseItem {
  id: string;
  title: string;
  category: string;
  coverBg: string;
  catColor: string;
  icon: string;
  duration: string;
  description: string;
  teacherId: number;
  teacherName: string;
  teacherShortName: string;
  enrolledStudentIds: number[];
  studentCount: number;
  moduleCount: number;
  modules: AdminModuleItem[];
}

export interface AdminAssignmentItem {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: string;
  description: string;
  dueLabel: string;
  creatorName: string;
  createdAt: string;
  submissionCount: number;
  pendingCount: number;
}

export interface AdminStats {
  totalUsers: number;
  adminCount: number;
  guruCount: number;
  siswaCount: number;
  totalCourses: number;
  totalModules: number;
  totalAssignments: number;
  totalSubmissions: number;
  totalSchedules: number;
}

export interface AdminBootstrap {
  user: AuthUser;
  dateLabel: string;
  stats: AdminStats;
  users: AuthUser[];
  courses: AdminCourseItem[];
  assignments: AdminAssignmentItem[];
  schedules: ScheduleItem[];
  announcements: AnnouncementItem[];
}

export type BootstrapPayload = SiswaBootstrap | GuruBootstrap | AdminBootstrap;

export type ActiveView = "dasbor" | "kelas" | "tugas" | "jadwal" | "materi";
