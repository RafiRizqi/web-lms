import type { AssessmentKind, AssessmentQuestion, StudentAnswerEntry } from "@/lib/assessment";
import type { CategoryTone } from "@/lib/category";
import type { ContentType, DripMode } from "@/lib/drip";

export type { AssessmentKind, AssessmentQuestion, CategoryTone, ContentType, DripMode, StudentAnswerEntry };

export interface CategoryItem {
  id: string;
  name: string;
  description: string;
  tone: CategoryTone;
  coverBg: string;
  catColor: string;
  icon: string;
  createdBy: number | null;
  creatorName: string;
  courseCount: number;
}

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

// --- LEVEL 3: LESSON ---
export type LessonProgressStatus = "not_started" | "in_progress" | "completed";

export type MediaProtectionProvider =
  | "bunny"
  | "mux"
  | "cloudflare"
  | "private_vault"
  | "hls"
  | "youtube"
  | "vimeo"
  | "pdf_protected"
  | "embed"
  | "external";

export interface LessonMediaProtection {
  provider: MediaProtectionProvider;
  isSigned: boolean;
  isEncryptedHls: boolean;
  expiresAt: string | null;
  ttlSeconds: number | null;
}

export interface LessonItem {
  id: string;
  moduleId: string;
  sortOrder: number;
  title: string;
  duration: string;
  summary: string;
  contentType: ContentType;
  contentBody: string;
  mediaUrl: string;
  points: string[];
  tip: string;
  dripMode: DripMode;
  unlockAt: string | null;
  requirePrevious: boolean;
}

export interface SiswaLesson {
  id: string;
  moduleId: string;
  sortOrder: number;
  title: string;
  duration: string;
  summary: string;
  contentType: ContentType;
  contentBody: string;
  mediaUrl: string | null;
  mediaProtection?: LessonMediaProtection | null;
  points: string[];
  tip: string | null;
  dripMode: DripMode;
  unlockAt: string | null;
  requirePrevious: boolean;
  isLocked: boolean;
  lockedBySchedule: boolean;
  lockedByPrerequisite: boolean;
  lockReasons: string[];
  prerequisiteLessonId: string | null;
  prerequisiteLessonTitle: string | null;
  progressStatus: LessonProgressStatus;
  lastVideoSeconds: number;
  videoDurationSecs: number | null;
  completedAt: string | null;
}

// --- SISWA ---
export interface SiswaModule {
  id: string;
  sortOrder: number;
  title: string;
  description: string;
  dripMode: DripMode;
  unlockAt: string | null;
  requirePrevious: boolean;
  isLocked: boolean;
  lockReasons: string[];
  lessons: SiswaLesson[];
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
  lastLessonId: string | null;
  completedLessonIds: string[];
  inProgressLessonIds: string[];
  totalLessons: number;
  modules: SiswaModule[];
}

export interface SiswaSubmission {
  id: string;
  answer: string;
  answers: StudentAnswerEntry[];
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
  submittedAt: string;
  score: number | null;
  isPassed: boolean | null;
  feedback: string | null;
  gradedAt: string | null;
}

export interface SiswaAssignment {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: string;
  assessmentKind: AssessmentKind;
  passingGrade: number;
  allowedFileTypes: string;
  questions: AssessmentQuestion[];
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
  dismissedNotificationIds: string[];
}

// --- GURU ---
export interface GuruRosterItem {
  id: number;
  name: string;
  email: string;
  doneLessons: number;
  inProgressLessons: number;
  totalLessons: number;
  progress: number;
  submittedTasks: number;
  passedTasks: number;
  totalTasks: number;
  avgScore: number | null;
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
  lessonCount: number;
  modules: AdminModuleItem[];
  roster: GuruRosterItem[];
}

export interface GuruSubmissionItem {
  id: string;
  studentId: number;
  studentName: string;
  submittedAt: string;
  answer: string;
  answers: StudentAnswerEntry[];
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
  score: number | null;
  isPassed: boolean | null;
  feedback: string;
  gradedAt: string | null;
}

export interface GuruGradingTask {
  id: string;
  title: string;
  type: string;
  assessmentKind: AssessmentKind;
  passingGrade: number;
  allowedFileTypes: string;
  questions: AssessmentQuestion[];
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
  passedCount: number;
  submissions: GuruSubmissionItem[];
}

export interface GuruBootstrap {
  user: AuthUser;
  dateLabel: string;
  categories: CategoryItem[];
  classes: GuruClass[];
  gradingQueue: GuruGradingTask[];
  schedules: ScheduleItem[];
  announcements: AnnouncementItem[];
  discussions: DiscussionPostItem[];
  dismissedNotificationIds: string[];
}

// --- ADMIN ---
export interface AdminModuleItem {
  id: string;
  sortOrder: number;
  title: string;
  description: string;
  dripMode: DripMode;
  unlockAt: string | null;
  requirePrevious: boolean;
  lessons: LessonItem[];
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
  lessonCount: number;
  modules: AdminModuleItem[];
}

export interface AdminAssignmentItem {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: string;
  assessmentKind: AssessmentKind;
  passingGrade: number;
  description: string;
  dueLabel: string;
  creatorName: string;
  createdAt: string;
  submissionCount: number;
  pendingCount: number;
}

export interface AdminDiscussionItem extends DiscussionPostItem {
  courseTitle: string;
}

export interface AdminStats {
  totalUsers: number;
  adminCount: number;
  guruCount: number;
  siswaCount: number;
  totalCourses: number;
  totalModules: number;
  totalLessons: number;
  totalAssignments: number;
  totalSubmissions: number;
  totalSchedules: number;
  totalDiscussions: number;
}

export interface AdminBootstrap {
  user: AuthUser;
  dateLabel: string;
  stats: AdminStats;
  users: AuthUser[];
  categories: CategoryItem[];
  courses: AdminCourseItem[];
  assignments: AdminAssignmentItem[];
  schedules: ScheduleItem[];
  announcements: AnnouncementItem[];
  discussions: AdminDiscussionItem[];
  dismissedNotificationIds: string[];
}

export type BootstrapPayload = SiswaBootstrap | GuruBootstrap | AdminBootstrap;

export type ActiveView = "dasbor" | "kelas" | "tugas" | "jadwal" | "materi";
