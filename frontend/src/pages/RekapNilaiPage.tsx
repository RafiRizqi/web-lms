import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EditorialHeaderCard } from '../components/CalmOrnaments';
import { IconCheck, IconDownload } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getAuthenticatedDownloadUrl } from '../lib/api';
import { formatDateId } from '../lib/format';
import { subscribeRealtime } from '../lib/realtime';

type Predicate = 'A' | 'B' | 'C' | 'D';

interface GradingConfig {
  weightAssignment: number;
  weightQuiz: number;
  weightAttendance: number;
  kkm: number;
}

interface GradebookPayload {
  class: { id: number; name: string; subject: string };
  gradingConfig: GradingConfig;
  assignments: Array<{ id: number; title: string; due_at: string; max_score: number }>;
  quizzes: Array<{
    id: number;
    title: string;
    closes_at: string | null;
    duration_minutes: number;
    show_result_mode: string;
  }>;
  analytics: {
    studentCount: number;
    gradedStudentCount: number;
    classAverage: number | null;
    passedCount: number;
    passRate: number;
    predicateCounts: Record<Predicate, number>;
    atRiskCount: number;
    atRiskStudents: Array<{
      studentId: number;
      identifier: string;
      fullName: string;
      finalScore: number | null;
      attendanceScore: number | null;
      reasons: string[];
    }>;
  };
  rows: Array<{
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
    attendanceDetail: {
      hadir: number;
      izin: number;
      sakit: number;
      alpha: number;
      recordedCount: number;
      totalSessions: number;
    };
    finalScore: number | null;
    average: number | null;
    predicate: Predicate | null;
    passedKkm: boolean | null;
    reportNote: string;
    riskReasons: string[];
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

function getPredicateBadgeClass(predicate: Predicate | null): string {
  if (predicate === 'A') return 'rf-badge rf-badge-hadir';
  if (predicate === 'B') return 'rf-badge rf-badge-sakit';
  if (predicate === 'C') return 'rf-badge rf-badge-izin';
  if (predicate === 'D') return 'rf-badge rf-badge-alpha';
  return 'rf-badge rf-badge-neutral';
}

const PREDICATE_BAR_COLORS: Record<Predicate, string> = {
  A: 'var(--teal)',
  B: '#2563eb',
  C: '#d97706',
  D: '#dc2626',
};

export function RekapNilaiPage() {
  const { id } = useParams();
  const classId = Number(id);
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'teacher';

  const [data, setData] = useState<GradebookPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Grading config modal
  const [configOpen, setConfigOpen] = useState(false);
  const [wAssign, setWAssign] = useState('40');
  const [wQuiz, setWQuiz] = useState('40');
  const [wAttend, setWAttend] = useState('20');
  const [kkmInput, setKkmInput] = useState('75');
  const [configSaving, setConfigSaving] = useState(false);
  const [configErr, setConfigErr] = useState('');

  // Report note modal
  const [noteTarget, setNoteTarget] = useState<{
    studentId: number;
    fullName: string;
    note: string;
  } | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteErr, setNoteErr] = useState('');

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
      subscribeRealtime('attendance:updated', refresh),
      subscribeRealtime('gradebook:updated', refresh),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [classId, loadGradebook]);

  function showNotice(msg: string) {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner(''), 4500);
  }

  function openConfigModal() {
    if (!data) return;
    setWAssign(String(data.gradingConfig.weightAssignment));
    setWQuiz(String(data.gradingConfig.weightQuiz));
    setWAttend(String(data.gradingConfig.weightAttendance));
    setKkmInput(String(data.gradingConfig.kkm));
    setConfigErr('');
    setConfigOpen(true);
  }

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    const wa = Math.round(Number(wAssign));
    const wq = Math.round(Number(wQuiz));
    const wat = Math.round(Number(wAttend));
    const kkmVal = Math.round(Number(kkmInput));
    if (wa + wq + wat !== 100) {
      setConfigErr(`Total bobot harus tepat 100% (saat ini ${wa + wq + wat}%).`);
      return;
    }
    setConfigSaving(true);
    setConfigErr('');
    try {
      await apiRequest(`/classes/${classId}/grading-config`, {
        method: 'PATCH',
        body: {
          weightAssignment: wa,
          weightQuiz: wq,
          weightAttendance: wat,
          kkm: kkmVal,
        },
      });
      setConfigOpen(false);
      await loadGradebook(true);
      showNotice('Bobot nilai dan KKM berhasil diperbarui.');
    } catch (err) {
      setConfigErr(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setConfigSaving(false);
    }
  }

  function openNoteModal(studentId: number, fullName: string, currentNote: string) {
    setNoteTarget({ studentId, fullName, note: currentNote });
    setNoteDraft(currentNote);
    setNoteErr('');
  }

  async function handleSaveNote(e: FormEvent) {
    e.preventDefault();
    if (!noteTarget) return;
    setNoteSaving(true);
    setNoteErr('');
    try {
      await apiRequest(`/classes/${classId}/report-notes/${noteTarget.studentId}`, {
        method: 'PUT',
        body: { note: noteDraft.trim() },
      });
      setNoteTarget(null);
      await loadGradebook(true);
      showNotice('Catatan rapor siswa berhasil disimpan.');
    } catch (err) {
      setNoteErr(err instanceof Error ? err.message : 'Gagal menyimpan catatan rapor.');
    } finally {
      setNoteSaving(false);
    }
  }

  if (loading) return <LoadingState label="Memuat rekap nilai kelas..." />;
  if (error || !data) {
    return <ErrorState message={error || 'Data tidak tersedia.'} onRetry={loadGradebook} />;
  }

  const totalWeightInput =
    (Number.isFinite(Number(wAssign)) ? Math.round(Number(wAssign)) : 0) +
    (Number.isFinite(Number(wQuiz)) ? Math.round(Number(wQuiz)) : 0) +
    (Number.isFinite(Number(wAttend)) ? Math.round(Number(wAttend)) : 0);

  const hasAnyItem =
    data.assignments.length > 0 ||
    data.quizzes.length > 0 ||
    data.rows.some((r) => r.attendanceDetail.recordedCount > 0);

  const maxPredicateCount = Math.max(
    1,
    data.analytics.predicateCounts.A,
    data.analytics.predicateCounts.B,
    data.analytics.predicateCounts.C,
    data.analytics.predicateCounts.D,
  );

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
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
              {data.class.subject}
            </p>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
              Rekap Nilai · {data.class.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="font-mono-data inline-flex items-center rounded-md border px-2.5 py-1 font-semibold"
                style={{
                  backgroundColor: 'var(--teal-tint)',
                  borderColor: 'var(--teal-border)',
                  color: 'var(--teal)',
                }}
              >
                Tugas {data.gradingConfig.weightAssignment}% · Kuis {data.gradingConfig.weightQuiz}% · Kehadiran {data.gradingConfig.weightAttendance}% · KKM {data.gradingConfig.kkm}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link to={`/kelas/${data.class.id}`} className="rf-btn rf-btn-secondary rf-btn-sm">
              Kembali
            </Link>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={openConfigModal}
                  className="rf-btn rf-btn-secondary rf-btn-sm"
                >
                  Atur Bobot & KKM
                </button>
                <a
                  href={getAuthenticatedDownloadUrl(`/classes/${data.class.id}/gradebook/export.csv`)}
                  className="rf-btn rf-btn-primary rf-btn-sm"
                >
                  <IconDownload size={16} />
                  <span>Ekspor CSV</span>
                </a>
              </>
            )}
          </div>
        </div>
      </EditorialHeaderCard>

      {feedbackBanner && (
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
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Analitik Kelas */}
      {canManage && data.rows.length > 0 && (
        <section className="grid gap-4 lg:grid-cols-12" aria-labelledby="analytics-heading">
          <div className="rf-surface space-y-4 p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h2 id="analytics-heading" className="text-base font-bold" style={{ color: 'var(--navy)' }}>
                Analitik Kelas
              </h2>
              <span className="font-mono-data text-xs" style={{ color: 'var(--text-secondary)' }}>
                {data.analytics.gradedStudentCount}/{data.analytics.studentCount} siswa bernilai
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Rata-Rata Kelas
                </p>
                <p className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                  {data.analytics.classAverage ?? '-'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Ketuntasan KKM
                </p>
                <p className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--teal)' }}>
                  {data.analytics.gradedStudentCount > 0 ? `${data.analytics.passRate}%` : '-'}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {data.analytics.passedCount}/{data.analytics.gradedStudentCount} tuntas
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Perlu Perhatian
                </p>
                <p
                  className="font-mono-data mt-1 text-2xl font-bold"
                  style={{ color: data.analytics.atRiskCount > 0 ? 'var(--red-text)' : 'var(--teal)' }}
                >
                  {data.analytics.atRiskCount}
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-default)' }}>
              <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Distribusi Predikat
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(['A', 'B', 'C', 'D'] as Predicate[]).map((pred) => {
                  const count = data.analytics.predicateCounts[pred];
                  const pct = Math.round((count / maxPredicateCount) * 100);
                  return (
                    <div key={pred} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold" style={{ color: 'var(--navy)' }}>
                          Predikat {pred}
                        </span>
                        <span className="font-mono-data font-semibold">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: count > 0 ? `${Math.max(10, pct)}%` : '0%',
                            backgroundColor: PREDICATE_BAR_COLORS[pred],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            className="rf-surface space-y-3 p-5 lg:col-span-5"
            style={
              data.analytics.atRiskCount > 0
                ? { borderColor: 'var(--amber-border)' }
                : undefined
            }
          >
            <h2 className="text-base font-bold" style={{ color: 'var(--navy)' }}>
              Siswa Perlu Perhatian ({data.analytics.atRiskCount})
            </h2>
            {data.analytics.atRiskCount === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Semua siswa berada di atas ambang KKM dan kehadiran aman.
              </p>
            ) : (
              <ul className="max-h-52 space-y-2.5 overflow-y-auto pr-1">
                {data.analytics.atRiskStudents.map((st) => (
                  <li
                    key={st.studentId}
                    className="rounded-lg border p-3 text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--amber-bg)',
                      borderColor: 'var(--amber-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/rapor?studentId=${st.studentId}`}
                        className="font-bold hover:underline"
                        style={{ color: 'var(--navy)' }}
                      >
                        {st.fullName}
                      </Link>
                      <span className="font-mono-data font-semibold" style={{ color: 'var(--amber-text)' }}>
                        {st.finalScore !== null ? st.finalScore : '-'}
                      </span>
                    </div>
                    <p style={{ color: 'var(--amber-text)' }}>{st.reasons.join(' · ')}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {!hasAnyItem ? (
        <EmptyState
          title="Belum ada tugas, kuis, atau absensi"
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
            <caption>Rekap nilai berbobot tugas, kuis, dan kehadiran pada kelas {data.class.name}</caption>
            <thead>
              <tr>
                <th>Siswa</th>
                <th>NIS</th>
                {data.assignments.map((a) => (
                  <th key={`a-${a.id}`}>
                    <div className="max-w-[160px] truncate" title={a.title}>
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
                      <span className="max-w-[150px] truncate" title={q.title}>
                        {q.title}
                      </span>
                    </div>
                    <div className="text-[11px] font-normal text-slate-500">
                      {q.duration_minutes > 0 ? `${q.duration_minutes} mnt` : 'Tanpa timer'} (maks 100)
                    </div>
                  </th>
                ))}
                <th>Tugas</th>
                <th>Kuis</th>
                <th>Hadir</th>
                <th>Nilai Akhir</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.studentId}>
                  <th>
                    {canManage ? (
                      <Link
                        to={`/rapor?studentId=${row.studentId}`}
                        className="hover:underline"
                        style={{ color: 'var(--navy)' }}
                      >
                        {row.fullName}
                      </Link>
                    ) : (
                      row.fullName
                    )}
                  </th>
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
                  <td className="font-mono-data">{row.assignmentScore ?? '-'}</td>
                  <td className="font-mono-data">{row.quizScore ?? '-'}</td>
                  <td className="font-mono-data">
                    {row.attendanceScore !== null ? `${row.attendanceScore}%` : '-'}
                  </td>
                  <td className="font-mono-data">
                    {row.finalScore !== null ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">{row.finalScore}</span>
                        <span className={getPredicateBadgeClass(row.predicate)}>
                          {row.predicate}
                        </span>
                        <span
                          className="text-[10px] font-semibold"
                          style={{
                            color: row.passedKkm ? 'var(--teal)' : 'var(--red-text)',
                          }}
                        >
                          {row.passedKkm ? 'Tuntas' : 'Belum'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="max-w-[200px]">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="line-clamp-2 text-xs"
                        style={{ color: 'var(--text-secondary)' }}
                        title={row.reportNote || undefined}
                      >
                        {row.reportNote || '-'}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openNoteModal(row.studentId, row.fullName, row.reportNote)}
                          className="shrink-0 text-xs font-semibold underline"
                          style={{ color: 'var(--teal)' }}
                        >
                          {row.reportNote ? 'Edit' : 'Isi'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: Grading Weights & KKM */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title="Atur Bobot Nilai & KKM"
        subtitle={data.class.name}
      >
        <form onSubmit={handleSaveConfig} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="cfg-assign" className="mb-1 block text-xs font-semibold text-slate-800">
                Bobot Tugas (%)
              </label>
              <input
                id="cfg-assign"
                type="number"
                min={0}
                max={100}
                value={wAssign}
                onChange={(e) => setWAssign(e.target.value)}
                className="w-full font-mono-data"
                required
              />
            </div>
            <div>
              <label htmlFor="cfg-quiz" className="mb-1 block text-xs font-semibold text-slate-800">
                Bobot Kuis (%)
              </label>
              <input
                id="cfg-quiz"
                type="number"
                min={0}
                max={100}
                value={wQuiz}
                onChange={(e) => setWQuiz(e.target.value)}
                className="w-full font-mono-data"
                required
              />
            </div>
            <div>
              <label htmlFor="cfg-attend" className="mb-1 block text-xs font-semibold text-slate-800">
                Bobot Kehadiran (%)
              </label>
              <input
                id="cfg-attend"
                type="number"
                min={0}
                max={100}
                value={wAttend}
                onChange={(e) => setWAttend(e.target.value)}
                className="w-full font-mono-data"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
            style={
              totalWeightInput === 100
                ? {
                    backgroundColor: 'var(--teal-tint)',
                    borderColor: 'var(--teal-border)',
                    color: 'var(--teal)',
                  }
                : {
                    backgroundColor: 'var(--red-bg)',
                    borderColor: 'var(--red-border)',
                    color: 'var(--red-text)',
                  }
            }
          >
            <span className="font-semibold">Total bobot</span>
            <span className="font-mono-data font-bold">{totalWeightInput}%</span>
          </div>

          <div>
            <label htmlFor="cfg-kkm" className="mb-1 block text-xs font-semibold text-slate-800">
              KKM (Nilai Minimum Ketuntasan)
            </label>
            <input
              id="cfg-kkm"
              type="number"
              min={0}
              max={100}
              value={kkmInput}
              onChange={(e) => setKkmInput(e.target.value)}
              className="w-full font-mono-data"
              required
            />
          </div>

          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Jika salah satu komponen belum memiliki nilai, bobot komponen lainnya akan dinormalisasi otomatis.
          </p>

          {configErr && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {configErr}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="rf-btn rf-btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={configSaving} className="rf-btn rf-btn-primary">
              {configSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Edit Student Report Note */}
      <Modal
        open={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        title="Catatan Rapor Guru"
        subtitle={noteTarget?.fullName}
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div>
            <label htmlFor="rn-text" className="mb-1 block text-xs font-semibold text-slate-800">
              Catatan Perkembangan Siswa (maks 1000 karakter)
            </label>
            <textarea
              id="rn-text"
              rows={4}
              maxLength={1000}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Contoh: Sangat aktif berdiskusi dan konsisten mengumpulkan tugas tepat waktu."
              className="w-full"
              autoFocus
            />
          </div>

          {noteErr && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {noteErr}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNoteTarget(null)}
              className="rf-btn rf-btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={noteSaving} className="rf-btn rf-btn-primary">
              {noteSaving ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
