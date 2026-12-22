import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CardCornerMotif, CardTopSkyline, EditorialHeaderCard } from '../components/CalmOrnaments';
import { IconBell, IconCalendar, IconChevronRight } from '../components/Icons';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { useTimeAtmosphere } from '../context/TimeAtmosphereContext';
import { apiRequest } from '../lib/api';
import { consumePrefetchedDashboard } from '../lib/dashboardCache';
import { subscribeRealtime } from '../lib/realtime';
import {
  DAY_NAMES,
  formatDateId,
  formatDateTimeId,
  getAttendanceBadgeClass,
  getAttendanceLabel,
  getTodayDayOfWeek,
} from '../lib/format';

interface DashboardData {
  activeTerm: { id: number; name: string; start_date: string; end_date: string } | null;
  classes: Array<{
    id: number;
    name: string;
    subject: string;
    term_name: string;
    teacher_name: string;
    student_count: number;
    session_count: number;
    schedules: Array<{
      id: number;
      day_of_week: number;
      start_time: string;
      end_time: string;
      room: string;
    }>;
  }>;
  weeklySchedule: Array<{
    id: number;
    class_id: number;
    day_of_week: number;
    start_time: string;
    end_time: string;
    room: string;
    class_name: string;
    subject: string;
    teacher_name: string;
  }>;
  announcements: Array<{
    id: number;
    scope: 'school' | 'class';
    class_id: number | null;
    class_name: string | null;
    title: string;
    body: string;
    author_name: string;
    created_at: string;
  }>;
  openAttendanceSessions: Array<{
    id: number;
    class_id: number;
    meeting_number: number;
    title: string;
    session_date: string;
    attendance_closes_at: string | null;
    class_name: string;
    my_status?: string | null;
    marked_count?: number;
    total_students?: number;
  }>;
  upcomingAssignments: Array<{
    id: number;
    class_id: number;
    title: string;
    due_at: string;
    max_score: number;
    class_name: string;
    submission_id: number | null;
    is_late: number | null;
    score: number | null;
    revision_requested?: number | null;
    revision_note?: string | null;
  }>;
  ungradedSubmissions: Array<{
    submission_id: number;
    assignment_id: number;
    submitted_at: string;
    is_late: number;
    assignment_title: string;
    class_id: number;
    class_name: string;
    student_name: string;
    student_identifier: string;
  }>;
  upcomingQuizzes: Array<{
    id: number;
    class_id: number;
    title: string;
    class_name: string;
    duration_minutes?: number;
    max_attempts?: number;
    closes_at?: string | null;
    my_attempts_count?: number;
    active_attempt_id?: number | null;
    needs_grading_count?: number;
  }>;
  adminSummary: {
    total_students: number;
    total_teachers: number;
    total_classes: number;
    total_terms: number;
  } | null;
  importantNotifications: Array<{
    id: number;
    type: string;
    title: string;
    message: string;
    link_url: string;
    created_at: string;
  }>;
}

type AlertTone = 'teal' | 'amber' | 'red' | 'blue';

interface ImportantAlert {
  key: string;
  label: string;
  tone: AlertTone;
  to: string;
  notificationId?: number;
}

const ALERT_TONE_STYLES: Record<
  AlertTone,
  { backgroundColor: string; borderColor: string; color: string }
> = {
  teal: {
    backgroundColor: 'var(--teal-tint)',
    borderColor: 'var(--teal-border)',
    color: 'var(--teal)',
  },
  amber: {
    backgroundColor: 'var(--amber-bg)',
    borderColor: 'var(--amber-border)',
    color: 'var(--amber-text)',
  },
  red: {
    backgroundColor: 'var(--red-bg)',
    borderColor: 'var(--red-border)',
    color: 'var(--red-text)',
  },
  blue: {
    backgroundColor: 'var(--blue-bg)',
    borderColor: 'var(--blue-border)',
    color: 'var(--blue-text)',
  },
};

export function DashboardPage() {
  const { user, unreadNotifications, setUnreadNotifications } = useAuth();
  const { meta } = useTimeAtmosphere();
  const navigate = useNavigate();
  const [initialPrefetched] = useState<DashboardData | null>(() =>
    consumePrefetchedDashboard<DashboardData>(),
  );
  const [data, setData] = useState<DashboardData | null>(initialPrefetched);
  const [loading, setLoading] = useState(initialPrefetched === null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiRequest<DashboardData>('/dashboard');
      setData(res);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat beranda.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (initialPrefetched) {
      void loadDashboard(true);
    } else {
      void loadDashboard();
    }
  }, [initialPrefetched, loadDashboard]);

  useEffect(() => {
    const refresh = () => void loadDashboard(true);
    const unsubs = [
      subscribeRealtime('attendance:updated', refresh),
      subscribeRealtime('assignment:updated', refresh),
      subscribeRealtime('quiz:updated', refresh),
      subscribeRealtime('announcement:updated', refresh),
      subscribeRealtime('notification:new', refresh),
      subscribeRealtime('notification:updated', refresh),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [loadDashboard]);

  async function handleImportantAlertClick(item: ImportantAlert) {
    if (item.notificationId) {
      try {
        await apiRequest(`/notifications/${item.notificationId}/read`, { method: 'PATCH' });
        setUnreadNotifications(Math.max(0, unreadNotifications - 1));
        setData((prev) =>
          prev
            ? {
                ...prev,
                importantNotifications: prev.importantNotifications.filter(
                  (n) => n.id !== item.notificationId,
                ),
              }
            : prev,
        );
      } catch {
        // Navigate even if mark-read fails
      }
    }
    navigate(item.to);
  }

  if (loading) return <LoadingState label="Memuat jadwal dan ringkasan kelas..." />;
  if (error || !data) return <ErrorState message={error || 'Data tidak tersedia.'} onRetry={loadDashboard} />;

  const today = getTodayDayOfWeek();
  const scheduleByDay = new Map<number, DashboardData['weeklySchedule']>();
  for (const item of data.weeklySchedule) {
    const list = scheduleByDay.get(item.day_of_week) || [];
    list.push(item);
    scheduleByDay.set(item.day_of_week, list);
  }
  const activeDays = [1, 2, 3, 4, 5, 6, 7].filter((d) => (scheduleByDay.get(d)?.length || 0) > 0);

  const rawAlerts: ImportantAlert[] = [];
  const now = Date.now();
  const soonWindowMs = 48 * 60 * 60 * 1000;

  if (user?.role === 'student') {
    const unmarkedAttendance = data.openAttendanceSessions.filter((s) => !s.my_status);
    if (unmarkedAttendance.length > 0) {
      rawAlerts.push({
        key: 'att',
        tone: 'teal',
        label:
          unmarkedAttendance.length === 1
            ? `Absensi dibuka · ${unmarkedAttendance[0].class_name}`
            : `${unmarkedAttendance.length} absensi belum diisi`,
        to: `/kelas/${unmarkedAttendance[0].class_id}?tab=absensi`,
      });
    }

    const revisionTasks = data.upcomingAssignments.filter(
      (t) => t.revision_requested === 1,
    );
    if (revisionTasks.length > 0) {
      rawAlerts.push({
        key: 'revision',
        tone: 'amber',
        label:
          revisionTasks.length === 1
            ? `Perlu revisi · ${revisionTasks[0].title}`
            : `${revisionTasks.length} tugas perlu revisi`,
        to: `/kelas/${revisionTasks[0].class_id}?tab=tugas`,
      });
    }

    const overdueTasks = data.upcomingAssignments.filter(
      (t) => !t.submission_id && new Date(t.due_at).getTime() < now,
    );
    if (overdueTasks.length > 0) {
      rawAlerts.push({
        key: 'overdue',
        tone: 'red',
        label:
          overdueTasks.length === 1
            ? `Tugas lewat batas · ${overdueTasks[0].title}`
            : `${overdueTasks.length} tugas lewat batas`,
        to: `/kelas/${overdueTasks[0].class_id}?tab=tugas`,
      });
    }

    const dueSoonTasks = data.upcomingAssignments.filter((t) => {
      if (t.submission_id) return false;
      const dueMs = new Date(t.due_at).getTime();
      return dueMs >= now && dueMs - now <= soonWindowMs;
    });
    if (dueSoonTasks.length > 0) {
      rawAlerts.push({
        key: 'due-soon',
        tone: 'amber',
        label:
          dueSoonTasks.length === 1
            ? `Tenggat dekat · ${dueSoonTasks[0].title}`
            : `${dueSoonTasks.length} tugas tenggat dekat`,
        to: `/kelas/${dueSoonTasks[0].class_id}?tab=tugas`,
      });
    }

    const activeOrUnattemptedQuiz = (data.upcomingQuizzes || []).find(
      (q) =>
        Boolean(q.active_attempt_id) ||
        ((q.my_attempts_count ?? 0) === 0 &&
          (!q.closes_at || new Date(q.closes_at).getTime() > now)),
    );
    if (activeOrUnattemptedQuiz) {
      rawAlerts.push({
        key: 'quiz',
        tone: activeOrUnattemptedQuiz.active_attempt_id ? 'amber' : 'blue',
        label: activeOrUnattemptedQuiz.active_attempt_id
          ? `Lanjutkan kuis · ${activeOrUnattemptedQuiz.title}`
          : `Kuis tersedia · ${activeOrUnattemptedQuiz.title}`,
        to: activeOrUnattemptedQuiz.active_attempt_id
          ? `/kuis/${activeOrUnattemptedQuiz.id}/kerjakan`
          : `/kelas/${activeOrUnattemptedQuiz.class_id}?tab=kuis`,
      });
    }
  } else if (user?.role === 'teacher') {
    if (data.openAttendanceSessions.length > 0) {
      rawAlerts.push({
        key: 'att',
        tone: 'teal',
        label: `${data.openAttendanceSessions.length} absensi dibuka`,
        to: `/kelas/${data.openAttendanceSessions[0].class_id}?tab=absensi`,
      });
    }
    if (data.ungradedSubmissions.length > 0) {
      rawAlerts.push({
        key: 'ungraded',
        tone: 'amber',
        label: `${data.ungradedSubmissions.length} tugas perlu dinilai`,
        to: `/kelas/${data.ungradedSubmissions[0].class_id}?tab=tugas`,
      });
    }
    const pendingQuizGrading = (data.upcomingQuizzes || []).filter(
      (q) => (q.needs_grading_count ?? 0) > 0,
    );
    if (pendingQuizGrading.length > 0) {
      const totalEssay = pendingQuizGrading.reduce(
        (sum, q) => sum + Number(q.needs_grading_count ?? 0),
        0,
      );
      rawAlerts.push({
        key: 'quiz-grade',
        tone: 'amber',
        label: `${totalEssay} esai kuis perlu dinilai`,
        to: `/kelas/${pendingQuizGrading[0].class_id}?tab=kuis`,
      });
    }
  } else if (user?.role === 'admin') {
    if (!data.activeTerm) {
      rawAlerts.push({
        key: 'no-term',
        tone: 'amber',
        label: 'Semester aktif belum diatur',
        to: '/admin/akademik',
      });
    }
  }

  for (const n of data.importantNotifications || []) {
    if (rawAlerts.length >= 2) break;
    if (n.type === 'attendance_open' && rawAlerts.some((a) => a.key === 'att')) continue;
    if (
      n.type === 'assignment_new' &&
      rawAlerts.some((a) => a.key === 'overdue' || a.key === 'due-soon')
    ) {
      continue;
    }
    if (n.type === 'quiz_new' && rawAlerts.some((a) => a.key === 'quiz')) {
      continue;
    }
    if (n.type === 'assignment_revision' && rawAlerts.some((a) => a.key === 'revision')) {
      continue;
    }
    rawAlerts.push({
      key: `notif-${n.id}`,
      tone:
        n.type === 'grade_posted' || n.type === 'quiz_graded'
          ? 'teal'
          : n.type === 'assignment_revision'
            ? 'amber'
            : 'blue',
      label: n.title,
      to: n.link_url || '/',
      notificationId: n.id,
    });
  }

  const importantAlerts = rawAlerts.slice(0, 2);

  return (
    <div className="rf-enter space-y-8">
      {/* Header */}
      <EditorialHeaderCard variant="arcs" use3D>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--teal)' }}>
              {data.activeTerm ? data.activeTerm.name : 'Belum ada semester aktif'}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: 'var(--navy)' }}>
              {meta.greeting}, {user?.fullName}
            </h1>
          </div>

          {(importantAlerts.length > 0 || user?.role === 'admin') && (
            <div className="flex flex-wrap items-center gap-2">
              {importantAlerts.map((item) => {
                const pillClass =
                  'inline-flex min-h-[40px] max-w-full sm:max-w-[300px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-transform hover:-translate-y-0.5';
                const pillStyle = ALERT_TONE_STYLES[item.tone];
                const content = (
                  <>
                    <IconBell size={14} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                    <IconChevronRight size={14} className="shrink-0 opacity-75" />
                  </>
                );
                return item.notificationId ? (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => void handleImportantAlertClick(item)}
                    className={pillClass}
                    style={pillStyle}
                    title={item.label}
                  >
                    {content}
                  </button>
                ) : (
                  <Link
                    key={item.key}
                    to={item.to}
                    className={pillClass}
                    style={pillStyle}
                    title={item.label}
                  >
                    {content}
                  </Link>
                );
              })}

              {user?.role === 'admin' && (
                <>
                  <Link to="/admin/pengguna" className="rf-btn rf-btn-secondary">
                    Pengguna
                  </Link>
                  <Link to="/admin/akademik" className="rf-btn rf-btn-primary">
                    Semester & Kelas
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </EditorialHeaderCard>

      {/* Role-specific primary focal section */}
      {user?.role === 'admin' && data.adminSummary && (
        <div className="relative">
          <CardTopSkyline align="right" />
          <section
            aria-labelledby="admin-overview-heading"
            className="rf-surface group relative overflow-hidden p-5"
          >
          <CardCornerMotif tone="navy" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <h2 id="admin-overview-heading" className="text-base font-bold" style={{ color: 'var(--navy)' }}>
              Ringkasan
            </h2>
            <Link to="/pengumuman" className="text-sm font-semibold underline" style={{ color: 'var(--teal)' }}>
              Buat Pengumuman
            </Link>
          </div>
          <dl className="rf-stagger relative z-10 mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Siswa
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                <AnimatedNumber value={data.adminSummary.total_students} />
              </dd>
              <span className="mt-1.5 block h-1 w-8 rounded-full" style={{ backgroundColor: 'var(--teal)' }} />
            </div>
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Guru
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                <AnimatedNumber value={data.adminSummary.total_teachers} />
              </dd>
              <span className="mt-1.5 block h-1 w-8 rounded-full" style={{ backgroundColor: 'var(--navy)' }} />
            </div>
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Kelas
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                <AnimatedNumber value={data.adminSummary.total_classes} />
              </dd>
              <span className="mt-1.5 block h-1 w-8 rounded-full bg-amber-600" />
            </div>
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Semester
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                <AnimatedNumber value={data.adminSummary.total_terms} />
              </dd>
              <span className="mt-1.5 block h-1 w-8 rounded-full bg-slate-400" />
            </div>
          </dl>
          </section>
        </div>
      )}

      {/* Open Attendance Alert Strip (High Priority for Student/Teacher) */}
      {data.openAttendanceSessions.length > 0 && (
        <div className="relative">
          {!(user?.role === 'admin' && data.adminSummary) && <CardTopSkyline align="right" />}
          <section
            aria-labelledby="open-attendance-heading"
            className="group relative overflow-hidden rounded-[10px] border p-5"
            style={{
              backgroundColor: 'var(--teal-tint)',
              borderColor: 'var(--teal-border)',
            }}
          >
          <CardCornerMotif tone="teal" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <h2 id="open-attendance-heading" className="text-base font-bold" style={{ color: 'var(--teal)' }}>
              Absensi Dibuka ({data.openAttendanceSessions.length})
            </h2>
          </div>
          <ul className="relative z-10 mt-3 divide-y divide-teal-200/70">
            {data.openAttendanceSessions.map((sess) => (
              <li
                key={sess.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    {sess.class_name} · Pertemuan {sess.meeting_number}: {sess.title}
                  </p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {sess.attendance_closes_at
                      ? `Ditutup ${formatDateTimeId(sess.attendance_closes_at)}`
                      : formatDateId(sess.session_date)}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {user?.role === 'student' ? (
                    <>
                      {sess.my_status && (
                        <span className={getAttendanceBadgeClass(sess.my_status)}>
                          {getAttendanceLabel(sess.my_status)}
                        </span>
                      )}
                      <Link
                        to={`/kelas/${sess.class_id}?tab=absensi`}
                        className="rf-btn rf-btn-primary rf-btn-sm"
                      >
                        {sess.my_status ? 'Lihat' : 'Isi Absensi'}
                      </Link>
                    </>
                  ) : (
                    <>
                      <span className="font-mono-data text-xs font-semibold text-slate-700">
                        {sess.marked_count ?? 0}/{sess.total_students ?? 0} siswa
                      </span>
                      <Link
                        to={`/kelas/${sess.class_id}?tab=absensi`}
                        className="rf-btn rf-btn-navy rf-btn-sm"
                      >
                        Kelola
                      </Link>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          </section>
        </div>
      )}

      {/* Main Two-Column Asymmetric Layout */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Primary Column (7 cols): Schedule + Classes */}
        <div className="space-y-8 lg:col-span-7">
          {/* Weekly Schedule */}
          <section aria-labelledby="schedule-heading" className="space-y-3">
            <h2
              id="schedule-heading"
              className="flex items-center gap-2 text-lg font-bold"
              style={{ color: 'var(--navy)' }}
            >
              <IconCalendar size={18} />
              <span>Jadwal Mingguan</span>
            </h2>

            {activeDays.length === 0 ? (
              <EmptyState title="Belum ada jadwal" />
            ) : (
              <div className="relative">
                {!(user?.role === 'admin' && data.adminSummary) && data.openAttendanceSessions.length === 0 && (
                  <CardTopSkyline align="right" />
                )}
                <div className="rf-surface divide-y divide-slate-200">
                {activeDays.map((day) => {
                  const isToday = day === today;
                  const items = scheduleByDay.get(day) || [];
                  return (
                    <div
                      key={day}
                      className={`grid gap-3 px-4 py-3.5 sm:grid-cols-12 ${
                        isToday ? 'bg-[#f4f8fc]' : ''
                      }`}
                    >
                      <div className="sm:col-span-3">
                        <span
                          className="text-sm font-bold"
                          style={{ color: isToday ? 'var(--teal)' : 'var(--navy)' }}
                        >
                          {DAY_NAMES[day]}
                        </span>
                        {isToday && (
                          <span className="ml-2 rf-badge rf-badge-hadir">Hari Ini</span>
                        )}
                      </div>
                      <ul className="space-y-2 sm:col-span-9">
                        {items.map((slot) => (
                          <li
                            key={slot.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/kelas/${slot.class_id}`}
                                className="font-semibold text-slate-900 hover:underline"
                              >
                                {slot.class_name}
                              </Link>
                              <span className="ml-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                                {slot.room || slot.teacher_name}
                              </span>
                            </div>
                            <span className="font-mono-data text-xs font-semibold text-slate-700">
                              {slot.start_time} - {slot.end_time}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                </div>
              </div>
            )}
          </section>

          {/* Active Classes */}
          <section aria-labelledby="classes-heading" className="rf-scroll-reveal space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="classes-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Kelas ({data.classes.length})
              </h2>
              <Link to="/kelas" className="text-sm font-semibold hover:underline" style={{ color: 'var(--teal)' }}>
                Semua
              </Link>
            </div>

            {data.classes.length === 0 ? (
              <EmptyState
                title="Belum ada kelas"
                description={
                  user?.role === 'student'
                    ? 'Gabung lewat menu Kelas.'
                    : user?.role === 'admin'
                      ? 'Buat kelas di menu Akademik.'
                      : undefined
                }
              />
            ) : (
              <div className="rf-stagger grid gap-3.5 sm:grid-cols-2">
                {data.classes.slice(0, 6).map((cls, idx) => {
                  const tones = ['navy', 'teal', 'amber'] as const;
                  const tone = tones[idx % tones.length];
                  return (
                    <Link
                      key={cls.id}
                      to={`/kelas/${cls.id}`}
                      className={`rf-surface rf-card-interactive rf-card-accent-${tone} group relative block overflow-hidden p-4 hover:border-[#0f766e]`}
                    >
                      <CardCornerMotif tone={tone} />
                      <div className="relative z-10">
                        <p className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
                          {cls.subject}
                        </p>
                        <h3
                          className="mt-1 text-base font-bold group-hover:underline"
                          style={{ color: 'var(--navy)' }}
                        >
                          {cls.name}
                        </h3>
                        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {cls.teacher_name}
                        </p>
                        <div
                          className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs"
                          style={{ borderColor: 'var(--border-default)', color: 'var(--text-secondary)' }}
                        >
                          <span className="tabular-nums">{cls.student_count} siswa</span>
                          <span className="tabular-nums">{cls.session_count} pertemuan</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (5 cols): Action Queue (Assignments / Grading) + Announcements */}
        <div className="space-y-8 lg:col-span-5">
          {user?.role === 'student' && (
            <section aria-labelledby="student-tasks-heading" className="space-y-3">
              <h2 id="student-tasks-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Tugas
              </h2>
              {data.upcomingAssignments.length === 0 ? (
                <EmptyState title="Belum ada tugas" />
              ) : (
                <ul className="rf-surface divide-y divide-slate-200">
                  {data.upcomingAssignments.map((task) => {
                    const isOverdue = !task.submission_id && new Date(task.due_at).getTime() < Date.now();
                    return (
                      <li key={task.id} className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/kelas/${task.class_id}?tab=tugas`}
                            className="text-sm font-bold text-slate-900 hover:underline"
                          >
                            {task.title}
                          </Link>
                          {task.revision_requested === 1 ? (
                            <span className="rf-badge rf-badge-izin">Perlu Revisi</span>
                          ) : task.score !== null ? (
                            <span className="rf-badge rf-badge-hadir font-mono-data">
                              Nilai {task.score}
                            </span>
                          ) : task.submission_id ? (
                            <span
                              className={
                                task.is_late ? 'rf-badge rf-badge-izin' : 'rf-badge rf-badge-sakit'
                              }
                            >
                              {task.is_late ? 'Terlambat' : 'Dikumpulkan'}
                            </span>
                          ) : isOverdue ? (
                            <span className="rf-badge rf-badge-alpha">Lewat Batas</span>
                          ) : (
                            <span className="rf-badge rf-badge-neutral">Belum Kumpul</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {task.class_name} · Batas {formatDateTimeId(task.due_at)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {user?.role === 'teacher' && (
            <section aria-labelledby="grading-queue-heading" className="space-y-3">
              <h2 id="grading-queue-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Perlu Dinilai ({data.ungradedSubmissions.length})
              </h2>
              {data.ungradedSubmissions.length === 0 ? (
                <EmptyState title="Semua tugas sudah dinilai" />
              ) : (
                <ul className="rf-surface divide-y divide-slate-200">
                  {data.ungradedSubmissions.map((sub) => (
                    <li key={sub.submission_id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{sub.student_name}</p>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {sub.assignment_title} ({sub.class_name})
                          </p>
                        </div>
                        {sub.is_late === 1 && (
                          <span className="rf-badge rf-badge-izin">Terlambat</span>
                        )}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                          {formatDateTimeId(sub.submitted_at)}
                        </span>
                        <Link
                          to={`/kelas/${sub.class_id}?tab=tugas`}
                          className="text-xs font-semibold hover:underline"
                          style={{ color: 'var(--teal)' }}
                        >
                          Beri Nilai
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Announcements */}
          <section aria-labelledby="announcements-heading" className="rf-scroll-reveal space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="announcements-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Pengumuman
              </h2>
              <Link
                to="/pengumuman"
                className="text-sm font-semibold hover:underline"
                style={{ color: 'var(--teal)' }}
              >
                Semua
              </Link>
            </div>

            {data.announcements.length === 0 ? (
              <EmptyState title="Belum ada pengumuman" />
            ) : (
              <ul className="rf-surface divide-y divide-slate-200">
                {data.announcements.map((ann) => (
                  <li key={ann.id} className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          ann.scope === 'school'
                            ? 'rf-badge rf-badge-sakit'
                            : 'rf-badge rf-badge-neutral'
                        }
                      >
                        {ann.scope === 'school' ? 'Sekolah' : ann.class_name || 'Kelas'}
                      </span>
                      <span className="text-xs text-slate-500">{formatDateId(ann.created_at)}</span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-900">{ann.title}</h3>
                    <p className="mt-1 line-clamp-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                      {ann.body}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">{ann.author_name}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
