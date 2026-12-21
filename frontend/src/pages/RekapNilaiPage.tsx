import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EditorialHeaderCard } from '../components/CalmOrnaments';
import { IconDownload } from '../components/Icons';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getAuthenticatedDownloadUrl } from '../lib/api';
import { formatDateId } from '../lib/format';
import { subscribeRealtime } from '../lib/realtime';

interface GradebookPayload {
  class: { id: number; name: string; subject: string };
  assignments: Array<{ id: number; title: string; due_at: string; max_score: number }>;
  quizzes: Array<{
    id: number;
    title: string;
    closes_at: string | null;
    duration_minutes: number;
    show_result_mode: string;
  }>;
  rows: Array<{
    studentId: number;
    identifier: string;
    fullName: string;
    submittedCount: number;
    totalAssignments: number;
    average: number | null;
    scores: Record<
      number,
      { submitted: boolean; score: number | null; isLate: boolean; feedback: string }
    >;
    quizScores: Record<
      number,
      {
        attempted: boolean;
        score: number | null;
        needsGrading: boolean;
        attemptsCount: number;
        hidden: boolean;
      }
    >;
  }>;
}

export function RekapNilaiPage() {
  const { id } = useParams();
  const classId = Number(id);
  const { user } = useAuth();
  const [data, setData] = useState<GradebookPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadGradebook = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiRequest<GradebookPayload>(`/classes/${classId}/gradebook`);
      setData(res);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat rekap nilai.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [classId]);

  useEffect(() => {
    if (Number.isInteger(classId)) {
      void loadGradebook();
    }
  }, [classId, loadGradebook]);

  useEffect(() => {
    if (!Number.isInteger(classId)) return;
    const refresh = (payload: Record<string, unknown>) => {
      if (payload.classId === undefined || Number(payload.classId) === classId) {
        void loadGradebook(true);
      }
    };
    const unsubs = [
      subscribeRealtime('assignment:updated', refresh),
      subscribeRealtime('quiz:updated', refresh),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [classId, loadGradebook]);

  if (loading) return <LoadingState label="Memuat rekap nilai kelas..." />;
  if (error || !data) return <ErrorState message={error || 'Data tidak tersedia.'} onRetry={loadGradebook} />;

  return (
    <div className="rf-enter space-y-6">
      <nav aria-label="Breadcrumb" className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        <Link to="/kelas" className="hover:underline">
          Kelas
        </Link>
        <span className="mx-1.5">/</span>
        <Link to={`/kelas/${data.class.id}`} className="hover:underline">
          {data.class.name}
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-900">Rekap Nilai</span>
      </nav>

      <EditorialHeaderCard variant="steps">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
              {data.class.subject}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
              Rekap Nilai · {data.class.name}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link to={`/kelas/${data.class.id}`} className="rf-btn rf-btn-secondary rf-btn-sm">
              Kembali
            </Link>
            {user?.role !== 'student' && (
              <a
                href={getAuthenticatedDownloadUrl(`/classes/${data.class.id}/gradebook/export.csv`)}
                className="rf-btn rf-btn-primary rf-btn-sm"
              >
                <IconDownload size={16} />
                <span>Ekspor CSV</span>
              </a>
            )}
          </div>
        </div>
      </EditorialHeaderCard>

      {data.assignments.length === 0 && data.quizzes.length === 0 ? (
        <EmptyState
          title="Belum ada tugas atau kuis"
          action={
            <Link to={`/kelas/${data.class.id}?tab=tugas`} className="rf-btn rf-btn-primary">
              Buka Tugas
            </Link>
          }
        />
      ) : data.rows.length === 0 ? (
        <EmptyState title="Belum ada siswa" />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label={`Tabel rekap nilai ${data.class.name}`}
          className="rf-table-wrapper"
        >
          <table className="rf-table">
            <caption>Rekap nilai tugas dan kuis pada kelas {data.class.name}</caption>
            <thead>
              <tr>
                <th>Siswa</th>
                <th>NIS</th>
                {data.assignments.map((a) => (
                  <th key={`a-${a.id}`}>
                    <div className="max-w-[180px] truncate" title={a.title}>
                      {a.title}
                    </div>
                    <div className="text-[11px] font-normal text-slate-500">
                      {formatDateId(a.due_at)} (maks {a.max_score})
                    </div>
                  </th>
                ))}
                {data.quizzes.map((q) => (
                  <th key={`q-${q.id}`}>
                    <div className="flex items-center gap-1.5">
                      <span className="rf-badge rf-badge-sakit">Kuis</span>
                      <span className="max-w-[160px] truncate" title={q.title}>
                        {q.title}
                      </span>
                    </div>
                    <div className="text-[11px] font-normal text-slate-500">
                      {q.duration_minutes > 0 ? `${q.duration_minutes} mnt` : 'Tanpa timer'} (maks 100)
                    </div>
                  </th>
                ))}
                <th>Rata-Rata</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.studentId}>
                  <th>{row.fullName}</th>
                  <td className="font-mono-data">{row.identifier}</td>
                  {data.assignments.map((a) => {
                    const cell = row.scores[a.id];
                    return (
                      <td key={`a-${a.id}`} className="font-mono-data">
                        {!cell || !cell.submitted ? (
                          <span className="text-xs text-slate-500">Belum kumpul</span>
                        ) : cell.score === null ? (
                          <span className="rf-badge rf-badge-neutral">
                            {cell.isLate ? 'Menunggu (Telat)' : 'Menunggu'}
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">{cell.score}</span>
                            {cell.isLate && <span className="rf-badge rf-badge-izin">Telat</span>}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  {data.quizzes.map((q) => {
                    const cell = row.quizScores?.[q.id];
                    return (
                      <td key={`q-${q.id}`} className="font-mono-data">
                        {!cell || !cell.attempted ? (
                          <span className="text-xs text-slate-500">Belum</span>
                        ) : cell.hidden ? (
                          <span className="rf-badge rf-badge-neutral">Disembunyikan</span>
                        ) : cell.needsGrading ? (
                          <span className="rf-badge rf-badge-izin">Menunggu</span>
                        ) : cell.score !== null ? (
                          <span className="font-bold text-slate-900">{cell.score}</span>
                        ) : (
                          <span className="text-xs text-slate-500">-</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="font-mono-data">
                    {row.average !== null ? (
                      <span className="rf-badge rf-badge-hadir font-bold">{row.average}</span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
