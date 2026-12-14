import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { IconCheck, IconPlus, IconTrash } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { apiRequest } from '../lib/api';
import { DAY_NAMES, formatDateId } from '../lib/format';

interface TermItem {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: number;
  class_count: number;
}

interface SimpleUser {
  id: number;
  identifier: string;
  full_name: string;
  role: string;
  is_active: number;
}

interface ScheduleSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
}

interface ClassRow {
  id: number;
  term_id: number;
  term_name: string;
  name: string;
  subject: string;
  description: string;
  teacher_id: number;
  teacher_name: string;
  join_code: string | null;
  join_code_enabled: number;
  student_count: number;
  schedules: Array<{
    id: number;
    day_of_week: number;
    start_time: string;
    end_time: string;
    room: string;
  }>;
}

export function AdminAcademicPage() {
  const [terms, setTerms] = useState<TermItem[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [teachers, setTeachers] = useState<SimpleUser[]>([]);
  const [students, setStudents] = useState<SimpleUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Term modal
  const [termOpen, setTermOpen] = useState(false);
  const [termName, setTermName] = useState('');
  const [termStart, setTermStart] = useState('2027-01-04');
  const [termEnd, setTermEnd] = useState('2027-06-18');
  const [termActive, setTermActive] = useState(false);
  const [termErr, setTermErr] = useState('');
  const [termSaving, setTermSaving] = useState(false);

  // Class create/edit modal
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editClass, setEditClass] = useState<ClassRow | null>(null);
  const [clsTermId, setClsTermId] = useState('');
  const [clsName, setClsName] = useState('');
  const [clsSubject, setClsSubject] = useState('');
  const [clsDesc, setClsDesc] = useState('');
  const [clsTeacherId, setClsTeacherId] = useState('');
  const [clsSchedules, setClsSchedules] = useState<ScheduleSlot[]>([
    { dayOfWeek: 1, startTime: '08:00', endTime: '09:30', room: '' },
  ]);
  const [clsErr, setClsErr] = useState('');
  const [clsSaving, setClsSaving] = useState(false);

  // Enroll students modal
  const [enrollClass, setEnrollClass] = useState<ClassRow | null>(null);
  const [enrolledIds, setEnrolledIds] = useState<Set<number>>(new Set());
  const [initialEnrolledIds, setInitialEnrolledIds] = useState<Set<number>>(new Set());
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollSaving, setEnrollSaving] = useState(false);

  // Copy students modal
  const [copyTarget, setCopyTarget] = useState<ClassRow | null>(null);
  const [sourceClassId, setSourceClassId] = useState('');
  const [copySaving, setCopySaving] = useState(false);
  const [copyErr, setCopyErr] = useState('');

  // Confirm delete class
  const [deleteClassTarget, setDeleteClassTarget] = useState<ClassRow | null>(null);
  const [deletingClass, setDeletingClass] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [termsRes, classesRes, teachersRes, studentsRes] = await Promise.all([
        apiRequest<{ terms: TermItem[] }>('/admin/terms'),
        apiRequest<{ classes: ClassRow[] }>('/classes'),
        apiRequest<{ users: SimpleUser[] }>('/admin/users?role=teacher'),
        apiRequest<{ users: SimpleUser[] }>('/admin/users?role=student'),
      ]);
      setTerms(termsRes.terms);
      setClasses(classesRes.classes);
      setTeachers(teachersRes.users.filter((u) => u.is_active === 1));
      setStudents(studentsRes.users.filter((u) => u.is_active === 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data akademik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 5000);
  }

  async function handleCreateTerm(e: FormEvent) {
    e.preventDefault();
    setTermErr('');
    setTermSaving(true);
    try {
      await apiRequest('/admin/terms', {
        method: 'POST',
        body: {
          name: termName.trim(),
          startDate: termStart,
          endDate: termEnd,
          isActive: termActive,
        },
      });
      setTermOpen(false);
      setTermName('');
      await loadAll();
      flash('Tahun Ajaran/Semester baru berhasil dibuat.');
    } catch (err) {
      setTermErr(err instanceof Error ? err.message : 'Gagal membuat semester.');
    } finally {
      setTermSaving(false);
    }
  }

  async function handleActivateTerm(term: TermItem) {
    try {
      await apiRequest(`/admin/terms/${term.id}`, {
        method: 'PATCH',
        body: { isActive: true },
      });
      await loadAll();
      flash(`Semester "${term.name}" kini menjadi semester aktif.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan semester.');
    }
  }

  function openCreateClass() {
    setEditClass(null);
    const activeTerm = terms.find((t) => t.is_active === 1) || terms[0];
    setClsTermId(activeTerm ? String(activeTerm.id) : '');
    setClsTeacherId(teachers[0] ? String(teachers[0].id) : '');
    setClsName('');
    setClsSubject('');
    setClsDesc('');
    setClsSchedules([{ dayOfWeek: 1, startTime: '08:00', endTime: '09:30', room: '' }]);
    setClsErr('');
    setClassModalOpen(true);
  }

  function openEditClass(cls: ClassRow) {
    setEditClass(cls);
    setClsTermId(String(cls.term_id));
    setClsTeacherId(String(cls.teacher_id));
    setClsName(cls.name);
    setClsSubject(cls.subject);
    setClsDesc(cls.description || '');
    setClsSchedules(
      cls.schedules.length > 0
        ? cls.schedules.map((s) => ({
            dayOfWeek: s.day_of_week,
            startTime: s.start_time,
            endTime: s.end_time,
            room: s.room || '',
          }))
        : [{ dayOfWeek: 1, startTime: '08:00', endTime: '09:30', room: '' }],
    );
    setClsErr('');
    setClassModalOpen(true);
  }

  async function handleSaveClass(e: FormEvent) {
    e.preventDefault();
    setClsErr('');
    setClsSaving(true);
    try {
      const payload = {
        termId: Number(clsTermId),
        teacherId: Number(clsTeacherId),
        name: clsName.trim(),
        subject: clsSubject.trim(),
        description: clsDesc.trim(),
        schedules: clsSchedules,
      };
      if (editClass) {
        await apiRequest(`/admin/classes/${editClass.id}`, { method: 'PATCH', body: payload });
        flash(`Kelas "${clsName.trim()}" berhasil diperbarui.`);
      } else {
        await apiRequest('/admin/classes', { method: 'POST', body: payload });
        flash(`Kelas baru "${clsName.trim()}" berhasil dibuat.`);
      }
      setClassModalOpen(false);
      await loadAll();
    } catch (err) {
      setClsErr(err instanceof Error ? err.message : 'Gagal menyimpan kelas.');
    } finally {
      setClsSaving(false);
    }
  }

  async function confirmDeleteClass() {
    if (!deleteClassTarget) return;
    setDeletingClass(true);
    try {
      await apiRequest(`/admin/classes/${deleteClassTarget.id}`, { method: 'DELETE' });
      const deletedName = deleteClassTarget.name;
      setDeleteClassTarget(null);
      await loadAll();
      flash(`Kelas "${deletedName}" telah dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kelas.');
    } finally {
      setDeletingClass(false);
    }
  }

  async function openEnrollModal(cls: ClassRow) {
    setEnrollClass(cls);
    setEnrollLoading(true);
    try {
      const detail = await apiRequest<{ students: Array<{ id: number }> }>(`/classes/${cls.id}`);
      const ids = new Set(detail.students.map((s) => s.id));
      setEnrolledIds(new Set(ids));
      setInitialEnrolledIds(new Set(ids));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat anggota kelas.');
    } finally {
      setEnrollLoading(false);
    }
  }

  async function handleSaveEnrollment(e: FormEvent) {
    e.preventDefault();
    if (!enrollClass) return;
    setEnrollSaving(true);
    try {
      const toAdd = Array.from(enrolledIds).filter((id) => !initialEnrolledIds.has(id));
      const toRemove = Array.from(initialEnrolledIds).filter((id) => !enrolledIds.has(id));
      if (toAdd.length > 0) {
        await apiRequest(`/admin/classes/${enrollClass.id}/enroll`, {
          method: 'POST',
          body: { action: 'add', studentIds: toAdd },
        });
      }
      if (toRemove.length > 0) {
        await apiRequest(`/admin/classes/${enrollClass.id}/enroll`, {
          method: 'POST',
          body: { action: 'remove', studentIds: toRemove },
        });
      }
      setEnrollClass(null);
      await loadAll();
      flash(`Daftar siswa kelas "${enrollClass.name}" berhasil diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan anggota kelas.');
    } finally {
      setEnrollSaving(false);
    }
  }

  async function handleCopyStudents(e: FormEvent) {
    e.preventDefault();
    if (!copyTarget || !sourceClassId) return;
    setCopyErr('');
    setCopySaving(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/classes/${copyTarget.id}/copy-students`,
        {
          method: 'POST',
          body: { sourceClassId: Number(sourceClassId) },
        },
      );
      setCopyTarget(null);
      await loadAll();
      flash(res.message);
    } catch (err) {
      setCopyErr(err instanceof Error ? err.message : 'Gagal menyalin siswa.');
    } finally {
      setCopySaving(false);
    }
  }

  if (loading) return <LoadingState label="Memuat data semester dan kelas..." />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
          Semester & Kelas Mata Pelajaran
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Atur Tahun Ajaran/Semester, buat kelas mata pelajaran dengan jadwal rutin mingguan, dan kelola daftar siswa.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--teal-tint)',
            borderColor: 'var(--teal-border)',
            color: 'var(--teal)',
          }}
        >
          <IconCheck size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Section 1: Academic Terms */}
      <section aria-labelledby="terms-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="terms-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
            Tahun Ajaran / Semester ({terms.length})
          </h2>
          <button
            type="button"
            onClick={() => {
              setTermErr('');
              setTermOpen(true);
            }}
            className="rf-btn rf-btn-secondary rf-btn-sm"
          >
            <IconPlus size={15} />
            <span>Tambah Semester</span>
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {terms.map((t) => (
            <div key={t.id} className="rf-surface flex flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{t.name}</h3>
                  {t.is_active === 1 ? (
                    <span className="rf-badge rf-badge-hadir">Aktif</span>
                  ) : (
                    <span className="rf-badge rf-badge-neutral">Arsip</span>
                  )}
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {formatDateId(t.start_date)} s.d. {formatDateId(t.end_date)}
                </p>
                <p className="mt-2 font-mono-data text-xs text-slate-600">{t.class_count} kelas</p>
              </div>
              {t.is_active !== 1 && (
                <button
                  type="button"
                  onClick={() => void handleActivateTerm(t)}
                  className="rf-btn rf-btn-secondary rf-btn-sm mt-3 w-full"
                >
                  Jadikan Semester Aktif
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Classes */}
      <section aria-labelledby="admin-classes-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="admin-classes-heading" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
            Kelas Mata Pelajaran ({classes.length})
          </h2>
          <button
            type="button"
            disabled={terms.length === 0 || teachers.length === 0}
            onClick={openCreateClass}
            className="rf-btn rf-btn-primary rf-btn-sm"
          >
            <IconPlus size={15} />
            <span>Buat Kelas Baru</span>
          </button>
        </div>

        {classes.length === 0 ? (
          <EmptyState
            title="Belum ada kelas"
            description="Buat kelas mata pelajaran pertama dan tentukan guru pengampu beserta jadwal mingguan."
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabel daftar kelas mata pelajaran"
            className="rf-table-wrapper"
          >
            <table className="rf-table rf-table-stack">
              <caption>Daftar kelas mata pelajaran di RafiHub</caption>
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>Semester</th>
                  <th>Guru Pengampu</th>
                  <th>Jadwal</th>
                  <th>Siswa</th>
                  <th>Kode Kelas</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {classes.map((cls) => (
                  <tr key={cls.id}>
                    <th>
                      <Link to={`/kelas/${cls.id}`} className="hover:underline" style={{ color: 'var(--navy)' }}>
                        {cls.name}
                      </Link>
                      <div className="text-xs font-normal text-slate-500">{cls.subject}</div>
                    </th>
                    <td data-label="Semester">{cls.term_name}</td>
                    <td data-label="Guru">{cls.teacher_name}</td>
                    <td data-label="Jadwal">
                      {cls.schedules.length === 0 ? (
                        <span className="text-xs text-slate-500">-</span>
                      ) : (
                        <div className="space-y-0.5 font-mono-data text-xs">
                          {cls.schedules.map((s) => (
                            <div key={s.id}>
                              {DAY_NAMES[s.day_of_week]} {s.start_time}-{s.end_time}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td data-label="Siswa" className="font-mono-data">
                      {cls.student_count}
                    </td>
                    <td data-label="Kode Kelas" className="font-mono-data font-semibold">
                      {cls.join_code || '-'}
                    </td>
                    <td data-label="Aksi">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditClass(cls)}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => void openEnrollModal(cls)}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          Siswa
                        </button>
                        {classes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCopyTarget(cls);
                              const other = classes.find((c) => c.id !== cls.id);
                              setSourceClassId(other ? String(other.id) : '');
                              setCopyErr('');
                            }}
                            className="rf-btn rf-btn-secondary rf-btn-sm"
                          >
                            Salin Siswa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteClassTarget(cls)}
                          aria-label={`Hapus kelas ${cls.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <IconTrash size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL: Create Term */}
      <Modal
        open={termOpen}
        onClose={() => setTermOpen(false)}
        title="Tambah Tahun Ajaran / Semester"
      >
        <form onSubmit={handleCreateTerm} className="space-y-4">
          <div>
            <label htmlFor="t-name" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Nama Semester <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="t-name"
              type="text"
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              placeholder="Contoh: 2026/2027 Genap"
              className="w-full"
              required
              autoFocus
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="t-start" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tanggal Mulai
              </label>
              <input
                id="t-start"
                type="date"
                value={termStart}
                onChange={(e) => setTermStart(e.target.value)}
                className="w-full"
                required
              />
            </div>
            <div>
              <label htmlFor="t-end" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Tanggal Selesai
              </label>
              <input
                id="t-end"
                type="date"
                value={termEnd}
                onChange={(e) => setTermEnd(e.target.value)}
                className="w-full"
                required
              />
            </div>
          </div>
          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={termActive}
              onChange={(e) => setTermActive(e.target.checked)}
            />
            <span>Langsung tetapkan sebagai semester aktif</span>
          </label>
          {termErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {termErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTermOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={termSaving} className="rf-btn rf-btn-primary">
              {termSaving ? 'Menyimpan...' : 'Simpan Semester'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Create / Edit Class */}
      <Modal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title={editClass ? 'Ubah Kelas Mata Pelajaran' : 'Buat Kelas Mata Pelajaran'}
        maxWidthClass="w-[min(44rem,calc(100vw-2rem))]"
      >
        <form onSubmit={handleSaveClass} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-term" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Semester <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <select
                id="c-term"
                value={clsTermId}
                onChange={(e) => setClsTermId(e.target.value)}
                className="w-full"
                required
              >
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="c-teacher" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Guru Pengampu <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <select
                id="c-teacher"
                value={clsTeacherId}
                onChange={(e) => setClsTeacherId(e.target.value)}
                className="w-full"
                required
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} ({t.identifier})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Nama Kelas <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <input
                id="c-name"
                type="text"
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder="Contoh: Fisika - X IPA 1"
                className="w-full"
                required
              />
            </div>
            <div>
              <label htmlFor="c-subject" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Mata Pelajaran <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <input
                id="c-subject"
                type="text"
                value={clsSubject}
                onChange={(e) => setClsSubject(e.target.value)}
                placeholder="Contoh: Fisika"
                className="w-full"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="c-desc" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Deskripsi Singkat
            </label>
            <textarea
              id="c-desc"
              value={clsDesc}
              onChange={(e) => setClsDesc(e.target.value)}
              rows={2}
              className="w-full"
            />
          </div>

          {/* Weekly Schedules */}
          <fieldset className="space-y-2.5">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-semibold text-slate-800">Jadwal Rutin Mingguan</legend>
              <button
                type="button"
                onClick={() =>
                  setClsSchedules((prev) => [
                    ...prev,
                    { dayOfWeek: 3, startTime: '10:00', endTime: '11:30', room: '' },
                  ])
                }
                className="text-xs font-semibold underline"
                style={{ color: 'var(--teal)' }}
              >
                + Tambah Hari
              </button>
            </div>

            {clsSchedules.map((slot, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
                <select
                  aria-label={`Hari jadwal ${idx + 1}`}
                  value={slot.dayOfWeek}
                  onChange={(e) =>
                    setClsSchedules((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, dayOfWeek: Number(e.target.value) } : s,
                      ),
                    )
                  }
                  className="sm:col-span-3"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {DAY_NAMES[d]}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  aria-label={`Jam mulai jadwal ${idx + 1}`}
                  value={slot.startTime}
                  onChange={(e) =>
                    setClsSchedules((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s)),
                    )
                  }
                  className="sm:col-span-3"
                  required
                />
                <input
                  type="time"
                  aria-label={`Jam selesai jadwal ${idx + 1}`}
                  value={slot.endTime}
                  onChange={(e) =>
                    setClsSchedules((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s)),
                    )
                  }
                  className="sm:col-span-3"
                  required
                />
                <input
                  type="text"
                  aria-label={`Ruangan jadwal ${idx + 1}`}
                  value={slot.room}
                  onChange={(e) =>
                    setClsSchedules((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, room: e.target.value } : s)),
                    )
                  }
                  placeholder="Ruang"
                  className="sm:col-span-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    setClsSchedules((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label={`Hapus slot jadwal ${idx + 1}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 sm:col-span-1"
                >
                  <IconTrash size={15} />
                </button>
              </div>
            ))}
          </fieldset>

          {clsErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {clsErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setClassModalOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={clsSaving} className="rf-btn rf-btn-primary">
              {clsSaving ? 'Menyimpan...' : editClass ? 'Simpan Perubahan' : 'Buat Kelas'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Enroll Students */}
      <Modal
        open={enrollClass !== null}
        onClose={() => setEnrollClass(null)}
        title="Atur Daftar Siswa Kelas"
        subtitle={enrollClass ? enrollClass.name : ''}
      >
        {enrollLoading ? (
          <p className="py-6 text-center text-sm text-slate-600">Memuat daftar siswa...</p>
        ) : (
          <form onSubmit={handleSaveEnrollment} className="space-y-4">
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200">
              {students.map((st) => {
                const checked = enrolledIds.has(st.id);
                return (
                  <label
                    key={st.id}
                    className="flex min-h-[44px] items-center justify-between gap-3 px-3.5 py-2 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setEnrolledIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(st.id)) next.delete(st.id);
                            else next.add(st.id);
                            return next;
                          });
                        }}
                      />
                      <span className="text-sm font-medium text-slate-900">{st.full_name}</span>
                    </div>
                    <span className="font-mono-data text-xs text-slate-500">{st.identifier}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600">{enrolledIds.size} siswa dipilih</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEnrollClass(null)} className="rf-btn rf-btn-secondary">
                  Batal
                </button>
                <button type="submit" disabled={enrollSaving} className="rf-btn rf-btn-primary">
                  {enrollSaving ? 'Menyimpan...' : 'Simpan Anggota'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: Copy Students */}
      <Modal
        open={copyTarget !== null}
        onClose={() => setCopyTarget(null)}
        title="Salin Daftar Siswa dari Kelas Lain"
        subtitle={copyTarget ? `Tujuan: ${copyTarget.name}` : ''}
      >
        <form onSubmit={handleCopyStudents} className="space-y-4">
          <div>
            <label htmlFor="copy-src" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Pilih Kelas Sumber <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <select
              id="copy-src"
              value={sourceClassId}
              onChange={(e) => setSourceClassId(e.target.value)}
              className="w-full"
              required
            >
              {classes
                .filter((c) => c.id !== copyTarget?.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.student_count} siswa)
                  </option>
                ))}
            </select>
          </div>
          {copyErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {copyErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCopyTarget(null)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={copySaving} className="rf-btn rf-btn-primary">
              {copySaving ? 'Menyalin...' : 'Salin Siswa'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={deleteClassTarget !== null}
        title="Hapus Kelas Mata Pelajaran"
        description={
          deleteClassTarget
            ? `Hapus kelas "${deleteClassTarget.name}"? Seluruh pertemuan, materi, catatan absensi, tugas, dan nilai siswa di kelas ini juga akan ikut terhapus permanen.`
            : ''
        }
        confirmLabel="Ya, Hapus Kelas"
        busy={deletingClass}
        onCancel={() => setDeleteClassTarget(null)}
        onConfirm={() => void confirmDeleteClass()}
      />
    </div>
  );
}
