import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BrandMark, IconCheck, IconPrinter } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatDateId } from '../lib/format';
import { subscribeRealtime } from '../lib/realtime';

type Predicate = 'A' | 'B' | 'C' | 'D';

interface TermOption {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: number;
}

interface StudentOption {
  id: number;
  identifier: string;
  full_name: string;
}

interface ReportSubject {
  classId: number;
  className: string;
  subject: string;
  teacherName: string;
  kkm: number;
  gradingConfig: {
    weightAssignment: number;
    weightQuiz: number;
    weightAttendance: number;
    kkm: number;
  };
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
  predicate: Predicate | null;
  passedKkm: boolean | null;
  reportNote: string;
  canEditNote: boolean;
  totalAssignments: number;
  submittedAssignments: number;
  totalQuizzes: number;
  completedQuizzes: number;
}

interface ReportPayload {
  term: TermOption | null;
  student: { id: number; identifier: string; full_name: string; email: string | null } | null;
  generatedAt: string;
  summary: {
    totalSubjects: number;
    gradedSubjects: number;
    passedSubjects: number;
    overallAverage: number | null;
    overallPredicate: Predicate | null;
    hadir: number;
    izin: number;
    sakit: number;
    alpha: number;
    attendanceScore: number | null;
  };
  subjects: ReportSubject[];
}

function getPredicateBadgeClass(predicate: Predicate | null): string {
  if (predicate === 'A') return 'rf-badge rf-badge-hadir';
  if (predicate === 'B') return 'rf-badge rf-badge-sakit';
  if (predicate === 'C') return 'rf-badge rf-badge-izin';
  if (predicate === 'D') return 'rf-badge rf-badge-alpha';
  return 'rf-badge rf-badge-neutral';
}

export function RaporPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const [terms, setTerms] = useState<TermOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedTermId, setSelectedTermId] = useState<string>(searchParams.get('termId') || '');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    searchParams.get('studentId') || '',
  );
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Note modal
  const [noteTarget, setNoteTarget] = useState<ReportSubject | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteErr, setNoteErr] = useState('');

  const loadMeta = useCallback(async (termParam?: string) => {
    const query = termParam ? `?termId=${encodeURIComponent(termParam)}` : '';
    const res = await apiRequest<{
      terms: TermOption[];
      activeTermId: number | null;
      students: StudentOption[];
    }>(`/reports/meta${query}`);
    setTerms(res.terms);
    setStudents(res.students);
    return res;
  }, []);

  const loadReport = useCallback(async (termId?: string, studentId?: string, silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const qs = new URLSearchParams();
      if (termId) qs.set('termId', termId);
      if (isStaff && studentId) qs.set('studentId', studentId);
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';
      const res = await apiRequest<ReportPayload>(`/reports/semester${queryStr}`);
      setReport(res);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat rapor semester.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [isStaff]);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      setError('');
      try {
        const initTerm = searchParams.get('termId') || '';
        const initStudent = searchParams.get('studentId') || '';
        const meta = await loadMeta(initTerm || undefined);
        if (!active) return;

        const nextTerm = initTerm || (meta.activeTermId ? String(meta.activeTermId) : '');
        let nextStudent = initStudent;
        if (isStaff) {
          if (
            nextStudent &&
            !meta.students.some((s) => String(s.id) === nextStudent)
          ) {
            nextStudent = meta.students[0] ? String(meta.students[0].id) : '';
          } else if (!nextStudent && meta.students[0]) {
            nextStudent = String(meta.students[0].id);
          }
        }
        setSelectedTermId(nextTerm);
        setSelectedStudentId(nextStudent);
        await loadReport(nextTerm || undefined, nextStudent || undefined, true);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat data rapor.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const refresh = () => {
      void loadReport(selectedTermId || undefined, selectedStudentId || undefined, true);
    };
    const unsubs = [
      subscribeRealtime('gradebook:updated', refresh),
      subscribeRealtime('assignment:updated', refresh),
      subscribeRealtime('quiz:updated', refresh),
      subscribeRealtime('attendance:updated', refresh),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [selectedTermId, selectedStudentId, loadReport]);

  async function handleTermChange(nextTerm: string) {
    setSelectedTermId(nextTerm);
    setLoading(true);
    setError('');
    try {
      const meta = await loadMeta(nextTerm || undefined);
      let nextStudent = selectedStudentId;
      if (isStaff) {
        nextStudent = meta.students.some((s) => String(s.id) === nextStudent)
          ? nextStudent
          : meta.students[0]
            ? String(meta.students[0].id)
            : '';
        setSelectedStudentId(nextStudent);
      }
      const nextParams = new URLSearchParams();
      if (nextTerm) nextParams.set('termId', nextTerm);
      if (isStaff && nextStudent) nextParams.set('studentId', nextStudent);
      setSearchParams(nextParams, { replace: true });
      await loadReport(nextTerm || undefined, nextStudent || undefined, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti semester.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStudentChange(nextStudent: string) {
    setSelectedStudentId(nextStudent);
    const nextParams = new URLSearchParams();
    if (selectedTermId) nextParams.set('termId', selectedTermId);
    if (nextStudent) nextParams.set('studentId', nextStudent);
    setSearchParams(nextParams, { replace: true });
    await loadReport(selectedTermId || undefined, nextStudent || undefined);
  }

  function openNoteModal(subj: ReportSubject) {
    setNoteTarget(subj);
    setNoteDraft(subj.reportNote || '');
    setNoteErr('');
  }

  async function handleSaveNote(e: FormEvent) {
    e.preventDefault();
    if (!noteTarget || !report?.student) return;
    setNoteSaving(true);
    setNoteErr('');
    try {
      await apiRequest(`/classes/${noteTarget.classId}/report-notes/${report.student.id}`, {
        method: 'PUT',
        body: { note: noteDraft.trim() },
      });
      setNoteTarget(null);
      await loadReport(selectedTermId || undefined, selectedStudentId || undefined, true);
      setFeedbackBanner('Catatan rapor berhasil disimpan.');
      window.setTimeout(() => setFeedbackBanner(''), 4000);
    } catch (err) {
      setNoteErr(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setNoteSaving(false);
    }
  }

  if (loading) return <LoadingState label="Menyusun rapor digital..." />;
  if (error || !report) {
    return (
      <ErrorState
        message={error || 'Data rapor tidak tersedia.'}
        onRetry={() => void loadReport(selectedTermId || undefined, selectedStudentId || undefined)}
      />
    );
  }

  return (
    <div className="rf-enter space-y-6">
      {/* Toolbar (hidden when printing) */}
      <div className="rf-print-hide flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="rapor-term" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Semester
            </label>
            <select
              id="rapor-term"
              value={selectedTermId}
              onChange={(e) => void handleTermChange(e.target.value)}
              className="min-w-[180px]"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.is_active === 1 ? '(Aktif)' : ''}
                </option>
              ))}
            </select>
          </div>

          {isStaff && (
            <div>
              <label htmlFor="rapor-student" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Siswa
              </label>
              <select
                id="rapor-student"
                value={selectedStudentId}
                onChange={(e) => void handleStudentChange(e.target.value)}
                className="min-w-[220px]"
                disabled={students.length === 0}
              >
                {students.length === 0 ? (
                  <option value="">Tidak ada siswa</option>
                ) : (
                  students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.identifier})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={!report.student || report.subjects.length === 0}
          className="rf-btn rf-btn-primary rf-btn-sm"
        >
          <IconPrinter size={16} />
          <span>Cetak / Simpan PDF</span>
        </button>
      </div>

      {feedbackBanner && (
        <div
          role="status"
          aria-live="polite"
          className="rf-print-hide flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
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

      {!report.term ? (
        <EmptyState title="Belum ada semester aktif" />
      ) : !report.student ? (
        <EmptyState title="Belum ada data siswa pada semester ini" />
      ) : (
        <article className="rf-surface space-y-6 p-6 sm:p-8">
          {/* Official Report Header */}
          <div
            className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between"
            style={{ borderColor: 'var(--border-default)' }}
          >
            <div className="space-y-2">
              <BrandMark />
              <div className="pt-1">
                <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
                  Rapor Digital Semester
                </h1>
                <p className="text-sm font-medium" style={{ color: 'var(--teal)' }}>
                  {report.term.name}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:text-right">
              <dt className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Nama Siswa
              </dt>
              <dd className="font-bold" style={{ color: 'var(--navy)' }}>
                {report.student.full_name}
              </dd>
              <dt className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                NIS
              </dt>
              <dd className="font-mono-data font-semibold">{report.student.identifier}</dd>
              <dt className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Tanggal Cetak
              </dt>
              <dd className="font-mono-data text-xs">{formatDateId(report.generatedAt)}</dd>
            </dl>
          </div>

          {/* 4 KPI Summary Tiles */}
          <div className="rf-print-avoid grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border-default)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Rata-Rata Semester
              </p>
              <p className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                {report.summary.overallAverage ?? '-'}
              </p>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border-default)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Predikat Umum
              </p>
              <div className="mt-1.5">
                {report.summary.overallPredicate ? (
                  <span className={`${getPredicateBadgeClass(report.summary.overallPredicate)} text-sm px-3 py-1`}>
                    Predikat {report.summary.overallPredicate}
                  </span>
                ) : (
                  <span className="font-mono-data text-2xl font-bold text-slate-400">-</span>
                )}
              </div>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border-default)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Ketuntasan KKM
              </p>
              <p className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--teal)' }}>
                {report.summary.gradedSubjects > 0
                  ? `${report.summary.passedSubjects}/${report.summary.gradedSubjects}`
                  : '-'}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                dari {report.summary.totalSubjects} mapel
              </p>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border-default)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Kehadiran
              </p>
              <p className="font-mono-data mt-1 text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                {report.summary.attendanceScore !== null ? `${report.summary.attendanceScore}%` : '-'}
              </p>
              <p className="font-mono-data text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                H:{report.summary.hadir} I:{report.summary.izin} S:{report.summary.sakit} A:{report.summary.alpha}
              </p>
            </div>
          </div>

          {report.subjects.length === 0 ? (
            <EmptyState title="Siswa belum terdaftar pada kelas di semester ini" />
          ) : (
            <>
              {/* Horizontal Progress Bar Chart */}
              <section className="rf-print-avoid space-y-3" aria-labelledby="progress-chart-heading">
                <h2 id="progress-chart-heading" className="text-base font-bold" style={{ color: 'var(--navy)' }}>
                  Grafik Progres Nilai per Mata Pelajaran
                </h2>
                <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: 'var(--border-default)' }}>
                  {report.subjects.map((s) => {
                    const score = s.finalScore ?? 0;
                    const barColor =
                      s.finalScore === null
                        ? '#cbd5e1'
                        : s.passedKkm
                          ? 'var(--teal)'
                          : '#dc2626';
                    return (
                      <div key={s.classId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-semibold" style={{ color: 'var(--navy)' }}>
                            {s.subject} <span className="font-normal" style={{ color: 'var(--text-secondary)' }}>({s.className})</span>
                          </span>
                          <span className="font-mono-data shrink-0 font-bold">
                            {s.finalScore !== null ? s.finalScore : 'Belum dinilai'}
                          </span>
                        </div>
                        <div className="relative h-3 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: s.finalScore !== null ? `${Math.max(2, Math.min(100, score))}%` : '0%',
                              backgroundColor: barColor,
                            }}
                          />
                          <div
                            aria-hidden="true"
                            title={`KKM ${s.kkm}`}
                            className="absolute inset-y-0 w-0.5 bg-slate-800/70"
                            style={{ left: `${Math.max(0, Math.min(100, s.kkm))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <p className="pt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Garis vertikal menandakan batas KKM masing-masing mata pelajaran.
                  </p>
                </div>
              </section>

              {/* Subject Achievement Table */}
              <section className="space-y-3" aria-labelledby="subjects-table-heading">
                <h2 id="subjects-table-heading" className="text-base font-bold" style={{ color: 'var(--navy)' }}>
                  Capaian Hasil Belajar
                </h2>
                <div className="rf-table-wrapper">
                  <table className="rf-table">
                    <thead>
                      <tr>
                        <th>Mata Pelajaran</th>
                        <th>KKM</th>
                        <th>Tugas</th>
                        <th>Kuis</th>
                        <th>Hadir</th>
                        <th>Nilai Akhir</th>
                        <th>Predikat</th>
                        <th>Status</th>
                        <th>Catatan Guru</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.subjects.map((s) => (
                        <tr key={s.classId} className="rf-print-avoid">
                          <th>
                            <div>{s.subject}</div>
                            <div className="text-[11px] font-normal" style={{ color: 'var(--text-secondary)' }}>
                              {s.teacherName}
                            </div>
                          </th>
                          <td className="font-mono-data">{s.kkm}</td>
                          <td className="font-mono-data">{s.assignmentScore ?? '-'}</td>
                          <td className="font-mono-data">{s.quizScore ?? '-'}</td>
                          <td className="font-mono-data">
                            {s.attendanceScore !== null ? `${s.attendanceScore}%` : '-'}
                          </td>
                          <td className="font-mono-data font-bold" style={{ color: 'var(--navy)' }}>
                            {s.finalScore ?? '-'}
                          </td>
                          <td>
                            {s.predicate ? (
                              <span className={getPredicateBadgeClass(s.predicate)}>
                                {s.predicate}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </td>
                          <td>
                            {s.passedKkm === null ? (
                              <span className="text-xs text-slate-400">-</span>
                            ) : (
                              <span
                                className="text-xs font-semibold"
                                style={{ color: s.passedKkm ? 'var(--teal)' : 'var(--red-text)' }}
                              >
                                {s.passedKkm ? 'Tuntas' : 'Belum Tuntas'}
                              </span>
                            )}
                          </td>
                          <td className="max-w-[220px]">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                {s.reportNote || '-'}
                              </span>
                              {s.canEditNote && (
                                <button
                                  type="button"
                                  onClick={() => openNoteModal(s)}
                                  className="rf-print-hide shrink-0 text-xs font-semibold underline"
                                  style={{ color: 'var(--teal)' }}
                                >
                                  {s.reportNote ? 'Edit' : 'Isi'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Print-only signature footer */}
              <footer className="rf-print-avoid hidden grid-cols-2 gap-12 pt-10 text-sm print:grid">
                <div className="text-center">
                  <p>Mengetahui,</p>
                  <p className="font-semibold">Orang Tua / Wali Siswa</p>
                  <div className="mx-auto mt-16 w-48 border-b border-slate-500" />
                  <p className="mt-1 text-xs text-slate-600">( ........................................ )</p>
                </div>
                <div className="text-center">
                  <p>{formatDateId(report.generatedAt)}</p>
                  <p className="font-semibold">Wali Kelas / Guru</p>
                  <div className="mx-auto mt-16 w-48 border-b border-slate-500" />
                  <p className="mt-1 text-xs text-slate-600">( ........................................ )</p>
                </div>
              </footer>
            </>
          )}
        </article>
      )}

      {/* MODAL: Edit Subject Report Note */}
      <Modal
        open={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        title="Catatan Rapor Guru"
        subtitle={noteTarget ? `${noteTarget.subject} (${report.student?.full_name || ''})` : undefined}
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div>
            <label htmlFor="rapor-note" className="mb-1 block text-xs font-semibold text-slate-800">
              Catatan Perkembangan Siswa
            </label>
            <textarea
              id="rapor-note"
              rows={4}
              maxLength={1000}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Tulis apresiasi, evaluasi, atau saran belajar siswa..."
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
