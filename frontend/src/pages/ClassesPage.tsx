import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { IconPlus } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { DAY_NAMES } from '../lib/format';

interface ClassItem {
  id: number;
  name: string;
  subject: string;
  description: string;
  term_name: string;
  term_active: number;
  teacher_name: string;
  join_code: string | null;
  join_code_enabled: number;
  student_count: number;
  session_count: number;
  schedules: Array<{
    id: number;
    day_of_week: number;
    start_time: string;
    end_time: string;
    room: string;
  }>;
}

export function ClassesPage() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');
  const [joining, setJoining] = useState(false);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ classes: ClassItem[] }>('/classes');
      setClasses(data.classes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar kelas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  async function handleJoin(e: FormEvent) {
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
      await loadClasses();
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Gagal bergabung ke kelas.');
    } finally {
      setJoining(false);
    }
  }

  const filtered = classes.filter((cls) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      cls.name.toLowerCase().includes(q) ||
      cls.subject.toLowerCase().includes(q) ||
      cls.teacher_name.toLowerCase().includes(q) ||
      cls.term_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
            Daftar Kelas
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {user?.role === 'student'
              ? 'Pilih kelas untuk membuka materi, mengisi absensi, dan mengumpulkan tugas.'
              : user?.role === 'teacher'
                ? 'Daftar kelas mata pelajaran yang Anda ampu.'
                : 'Seluruh kelas aktif dan arsip lintas semester.'}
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
              <span>Gabung via Kode</span>
            </button>
          )}
          {user?.role === 'admin' && (
            <Link to="/admin/akademik" className="rf-btn rf-btn-primary">
              Kelola Kelas
            </Link>
          )}
        </div>
      </div>

      <search>
        <form onSubmit={(e) => e.preventDefault()} className="max-w-md">
          <label htmlFor="class-search" className="visually-hidden">
            Cari nama kelas, mata pelajaran, atau guru
          </label>
          <input
            id="class-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama kelas, mata pelajaran, atau guru..."
            className="w-full"
          />
        </form>
      </search>

      {loading ? (
        <LoadingState label="Memuat daftar kelas..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadClasses} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query ? 'Kelas tidak ditemukan' : 'Belum ada kelas'}
          description={
            query
              ? `Tidak ada kelas yang cocok dengan kata kunci "${query}".`
              : 'Belum ada kelas yang tersedia untuk akun Anda.'
          }
          action={
            query ? (
              <button type="button" onClick={() => setQuery('')} className="rf-btn rf-btn-secondary">
                Hapus Pencarian
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((cls) => (
            <article key={cls.id} className="rf-surface flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
                    {cls.subject}
                  </span>
                  <span className="rf-badge rf-badge-neutral">{cls.term_name}</span>
                </div>
                <h2 className="mt-1.5 text-lg font-bold" style={{ color: 'var(--navy)' }}>
                  <Link to={`/kelas/${cls.id}`} className="hover:underline">
                    {cls.name}
                  </Link>
                </h2>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Pengampu: {cls.teacher_name}
                </p>
                {cls.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{cls.description}</p>
                )}

                {cls.schedules.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {cls.schedules.map((s) => (
                      <li
                        key={s.id}
                        className="font-mono-data rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {DAY_NAMES[s.day_of_week]} {s.start_time}-{s.end_time}
                        {s.room ? ` (${s.room})` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5"
                style={{ borderColor: 'var(--border-default)' }}
              >
                <div className="flex gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span className="tabular-nums">{cls.student_count} siswa</span>
                  <span className="tabular-nums">{cls.session_count} pertemuan</span>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/kelas/${cls.id}/nilai`} className="rf-btn rf-btn-secondary rf-btn-sm">
                    Rekap Nilai
                  </Link>
                  <Link to={`/kelas/${cls.id}`} className="rf-btn rf-btn-primary rf-btn-sm">
                    Buka Kelas
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Gabung Kelas via Kode"
        subtitle="Masukkan Kode Kelas dari Guru Anda untuk langsung masuk ke kelas."
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label htmlFor="classes-join-code" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Kode Kelas <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="classes-join-code"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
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
            <button type="button" onClick={() => setJoinOpen(false)} className="rf-btn rf-btn-secondary">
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
