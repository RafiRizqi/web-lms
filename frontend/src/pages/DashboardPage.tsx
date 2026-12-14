import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { IconCalendar, IconPlus } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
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
  adminSummary: {
    total_students: number;
    total_teachers: number;
    total_classes: number;
    total_terms: number;
  } | null;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Join class modal for students
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');
  const [joining, setJoining] = useState(false);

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
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const refresh = () => void loadDashboard(true);
    const unsubs = [
      subscribeRealtime('attendance:updated', refresh),
      subscribeRealtime('assignment:updated', refresh),
      subscribeRealtime('announcement:updated', refresh),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [loadDashboard]);

  async function handleJoinClass(e: FormEvent) {
    e.preventDefault();
    setJoinError('');
    setJoinSuccess('');
    setJoining(true);
    try {
      const res = await apiRequest<{ message: string }>('/classes/join', {
        method: 'POST',
        body: { code: joinCode.trim() },
      });
      setJoinSuccess(res.message);
      setJoinCode('');
      await loadDashboard();
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Gagal bergabung ke kelas.');
    } finally {
      setJoining(false);
    }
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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--teal)' }}>
            {data.activeTerm ? `Semester Aktif: ${data.activeTerm.name}` : 'Belum ada semester aktif'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: 'var(--navy)' }}>
            Halo, {user?.fullName}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {user?.role === 'student' &&
              'Periksa sesi absensi yang sedang dibuka, tenggat tugas, dan jadwal kelas pekan ini.'}
            {user?.role === 'teacher' &&
              'Pantau jadwal mengajar, sesi absensi aktif, dan antrean tugas siswa yang perlu dinilai.'}
            {user?.role === 'admin' &&
              'Kelola akun pengguna, tahun ajaran, pembagian kelas, dan pengumuman sekolah.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user?.role === 'student' && (
            <button
              type="button"
              onClick={() => {
                setJoinError('');
                setJoinSuccess('');
                setJoinOpen(true);
              }}
              className="rf-btn rf-btn-primary"
            >
              <IconPlus size={16} />
              <span>Gabung Kelas via Kode</span>
            </button>
          )}
          {user?.role === 'admin' && (
            <>
              <Link to="/admin/pengguna" className="rf-btn rf-btn-secondary">
                Kelola Pengguna
              </Link>
              <Link to="/admin/akademik" className="rf-btn rf-btn-primary">
                Kelola Semester & Kelas
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Role-specific primary focal section */}
      {user?.role === 'admin' && data.adminSummary && (
        <section aria-labelledby="admin-overview-heading" className="rf-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <h2 id="admin-overview-heading" className="text-base font-bold" style={{ color: 'var(--navy)' }}>
              Ringkasan Data Sekolah Saat Ini
            </h2>
            <Link to="/pengumuman" className="text-sm font-semibold underline" style={{ color: 'var(--teal)' }}>
              Terbitkan Pengumuman Sekolah
            </Link>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Siswa Aktif
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                {data.adminSummary.total_students}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Guru Aktif
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                {data.adminSummary.total_teachers}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Kelas Terdaftar
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                {data.adminSummary.total_classes}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Tahun Ajaran
              </dt>
              <dd className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                {data.adminSummary.total_terms}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* Open Attendance Alert Strip (High Priority for Student/Teacher) */}
      {data.openAttendanceSessions.length > 0 && (
        <section
          aria-labelledby="open-attendance-heading"
          className="rounded-[10px] border p-5"
          style={{
            backgroundColor: 'var(--teal-tint)',
            borderColor: 'var(--teal-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="open-attendance-heading" className="text-base font-bold" style={{ color: 'var(--teal)' }}>
              Sesi Absensi Sedang Dibuka ({data.openAttendanceSessions.length})
            </h2>
          </div>
          <ul className="mt-3 divide-y divide-teal-200/70">
            {data.openAttendanceSessions.map((sess) => (
              <li
                key={sess.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    {sess.class_name} - Pertemuan {sess.meeting_number}: {sess.title}
                  </p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {sess.attendance_closes_at
                      ? `Ditutup pada ${formatDateTimeId(sess.attendance_closes_at)}`
                      : `Tanggal ${formatDateId(sess.session_date)}`}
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
                        {sess.my_status ? 'Lihat Absensi' : 'Isi Absensi Sekarang'}
                      </Link>
                    </>
                  ) : (
                    <>
                      <span className="font-mono-data text-xs font-semibold text-slate-700">
                        {sess.marked_count ?? 0}/{sess.total_students ?? 0} siswa tercatat
                      </span>
                      <Link
                        to={`/kelas/${sess.class_id}?tab=absensi`}
                        className="rf-btn rf-btn-navy rf-btn-sm"
                      >
                        Kelola Absensi
                      </Link>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Main Two-Column Asymmetric Layout */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Primary Column (7 cols): Schedule + Classes */}
        <div className="space-y-8 lg:col-span-7">
          {/* Weekly Schedule */}
          <section aria-labelledby="schedule-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="schedule-heading"
                className="flex items-center gap-2 text-lg font-bold"
                style={{ color: 'var(--navy)' }}
              >
                <IconCalendar size={18} />
                <span>Jadwal Kelas Mingguan</span>
              </h2>
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Hari ini: {DAY_NAMES[today]}
              </span>
            </div>

            {activeDays.length === 0 ? (
              <EmptyState
                title="Belum ada jadwal mingguan"
                description="Jadwal akan tampil di sini setelah kelas Anda memiliki jam pelajaran rutin."
              />
            ) : (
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
            )}
          </section>

          {/* Active Classes */}
          <section aria-labelledby="classes-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="classes-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Kelas Aktif ({data.classes.length})
              </h2>
              <Link to="/kelas" className="text-sm font-semibold hover:underline" style={{ color: 'var(--teal)' }}>
                Lihat semua
              </Link>
            </div>

            {data.classes.length === 0 ? (
              <EmptyState
                title="Belum ada kelas yang diikuti"
                description={
                  user?.role === 'student'
                    ? 'Masukkan Kode Kelas dari Guru Anda atau tunggu Admin mendaftarkan Anda ke kelas.'
                    : 'Tambahkan kelas baru melalui menu Administrasi agar pembelajaran dapat dimulai.'
                }
              />
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2">
                {data.classes.slice(0, 6).map((cls) => (
                  <Link
                    key={cls.id}
                    to={`/kelas/${cls.id}`}
                    className="rf-surface group block p-4 transition-colors hover:border-[#0f766e]"
                  >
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
                      Pengampu: {cls.teacher_name}
                    </p>
                    <div
                      className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs"
                      style={{ borderColor: 'var(--border-default)', color: 'var(--text-secondary)' }}
                    >
                      <span className="tabular-nums">{cls.student_count} siswa</span>
                      <span className="tabular-nums">{cls.session_count} pertemuan</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (5 cols): Action Queue (Assignments / Grading) + Announcements */}
        <div className="space-y-8 lg:col-span-5">
          {user?.role === 'student' && (
            <section aria-labelledby="student-tasks-heading" className="space-y-3">
              <h2 id="student-tasks-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Tugas Anda
              </h2>
              {data.upcomingAssignments.length === 0 ? (
                <EmptyState
                  title="Belum ada tugas"
                  description="Tugas dari kelas yang Anda ikuti akan muncul di daftar ini."
                />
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
                          {task.score !== null ? (
                            <span className="rf-badge rf-badge-hadir font-mono-data">
                              Nilai {task.score}
                            </span>
                          ) : task.submission_id ? (
                            <span
                              className={
                                task.is_late ? 'rf-badge rf-badge-izin' : 'rf-badge rf-badge-sakit'
                              }
                            >
                              {task.is_late ? 'Dikumpulkan (Terlambat)' : 'Sudah Dikumpulkan'}
                            </span>
                          ) : isOverdue ? (
                            <span className="rf-badge rf-badge-alpha">Lewat Batas</span>
                          ) : (
                            <span className="rf-badge rf-badge-neutral">Belum Kumpul</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {task.class_name} | Tenggat: {formatDateTimeId(task.due_at)}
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
                Menunggu Penilaian ({data.ungradedSubmissions.length})
              </h2>
              {data.ungradedSubmissions.length === 0 ? (
                <EmptyState
                  title="Semua tugas sudah dinilai"
                  description="Tidak ada kiriman siswa yang menunggu penilaian saat ini."
                />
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
                          Dikirim {formatDateTimeId(sub.submitted_at)}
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
          <section aria-labelledby="announcements-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="announcements-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                Pengumuman Terbaru
              </h2>
              <Link
                to="/pengumuman"
                className="text-sm font-semibold hover:underline"
                style={{ color: 'var(--teal)' }}
              >
                Semua pengumuman
              </Link>
            </div>

            {data.announcements.length === 0 ? (
              <EmptyState
                title="Belum ada pengumuman"
                description="Pengumuman resmi sekolah maupun pengumuman kelas akan tampil di sini."
              />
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
                    <p className="mt-2 text-xs text-slate-500">Oleh {ann.author_name}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Join Class Modal for Student */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Gabung Kelas via Kode"
        subtitle="Masukkan 6 karakter Kode Kelas yang dibagikan oleh Guru Anda."
      >
        <form onSubmit={handleJoinClass} className="space-y-4">
          <div>
            <label htmlFor="join-code-input" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Kode Kelas <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="join-code-input"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Contoh: INF10A"
              className="font-mono-data w-full uppercase tracking-wider"
              required
              autoFocus
            />
          </div>

          {joinError && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {joinError}
            </p>
          )}
          {joinSuccess && (
            <p role="status" className="text-sm font-medium" style={{ color: 'var(--teal)' }}>
              {joinSuccess}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setJoinOpen(false)}
              className="rf-btn rf-btn-secondary"
            >
              Tutup
            </button>
            <button type="submit" disabled={joining} className="rf-btn rf-btn-primary">
              {joining ? 'Memproses...' : 'Gabung Kelas'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
