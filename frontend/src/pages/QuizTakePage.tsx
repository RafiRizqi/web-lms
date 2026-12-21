import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { IconCheck, IconChevronLeft, IconChevronRight } from '../components/Icons';
import { ErrorState, LoadingState } from '../components/StateViews';
import { apiRequest, getAuthenticatedFileUrl } from '../lib/api';

interface QuizOption {
  key: string;
  text: string;
}

interface RunnerQuestion {
  id: number;
  number: number;
  type: 'mcq' | 'essay';
  prompt: string;
  image_path: string | null;
  image_name: string | null;
  points: number;
  options: QuizOption[];
  selected_option: string | null;
  essay_text: string;
  correct_option?: string | null;
  explanation?: string;
  is_correct?: number | null;
  points_awarded?: number | null;
  feedback?: string;
}

interface AttemptPayload {
  serverNow: string;
  class: { id: number; name: string } | null;
  quiz: {
    id: number;
    class_id: number;
    title: string;
    description: string;
    duration_minutes: number;
    max_attempts: number;
    show_result_mode: 'immediate' | 'after_close';
    closes_at: string | null;
  };
  resultsReleased: boolean;
  attempt: {
    id: number;
    attempt_number: number;
    status: 'in_progress' | 'submitted' | 'graded';
    started_at: string;
    expires_at: string | null;
    submitted_at: string | null;
    needs_manual_grading: number;
    earned_points?: number;
    max_points?: number;
    total_score?: number | null;
  };
  questions: RunnerQuestion[];
}

interface LocalAnswer {
  selectedOption: string | null;
  essayText: string;
}

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function QuizTakePage() {
  const { id } = useParams();
  const quizId = Number(id);

  const [data, setData] = useState<AttemptPayload | null>(null);
  const [answers, setAnswers] = useState<Record<number, LocalAnswer>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const clockOffsetRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);
  const pendingRef = useRef<Map<number, LocalAnswer>>(new Map());
  const autoSubmittedRef = useRef(false);
  const answersRef = useRef<Record<number, LocalAnswer>>({});
  answersRef.current = answers;

  const loadAttempt = useCallback(async (attemptId: number) => {
    const res = await apiRequest<AttemptPayload>(`/quiz-attempts/${attemptId}`);
    clockOffsetRef.current = new Date(res.serverNow).getTime() - Date.now();
    setData(res);
    const initial: Record<number, LocalAnswer> = {};
    for (const q of res.questions) {
      initial[q.id] = {
        selectedOption: q.selected_option,
        essayText: q.essay_text || '',
      };
    }
    setAnswers(initial);
    if (res.attempt.status === 'in_progress' && res.attempt.expires_at) {
      const serverNow = Date.now() + clockOffsetRef.current;
      setRemainingMs(Math.max(0, new Date(res.attempt.expires_at).getTime() - serverNow));
    } else {
      setRemainingMs(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!Number.isInteger(quizId)) {
        setError('ID kuis tidak valid.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const started = await apiRequest<{ attemptId: number }>(`/quizzes/${quizId}/start`, {
          method: 'POST',
        });
        if (!active) return;
        await loadAttempt(started.attemptId);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memulai kuis.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void init();
    return () => {
      active = false;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [quizId, loadAttempt]);

  const flushAnswers = useCallback(async (attemptId: number) => {
    if (pendingRef.current.size === 0) return;
    const batch = Array.from(pendingRef.current.entries()).map(([questionId, val]) => ({
      questionId,
      selectedOption: val.selectedOption,
      essayText: val.essayText,
    }));
    pendingRef.current.clear();
    setSaveState('saving');
    try {
      await apiRequest(`/quiz-attempts/${attemptId}/answers`, {
        method: 'PUT',
        body: { answers: batch },
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }, []);

  const handleSubmit = useCallback(async (isTimeout = false) => {
    if (!data || submitting) return;
    if (isTimeout && autoSubmittedRef.current) return;
    if (isTimeout) autoSubmittedRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingRef.current.clear();
    setSubmitting(true);
    setConfirmSubmitOpen(false);
    try {
      const payloadAnswers = data.questions.map((q) => ({
        questionId: q.id,
        selectedOption: answersRef.current[q.id]?.selectedOption ?? null,
        essayText: answersRef.current[q.id]?.essayText ?? '',
      }));
      await apiRequest(`/quiz-attempts/${data.attempt.id}/submit`, {
        method: 'POST',
        body: { answers: payloadAnswers },
      });
      await loadAttempt(data.attempt.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengumpulkan kuis.');
    } finally {
      setSubmitting(false);
    }
  }, [data, submitting, loadAttempt]);

  useEffect(() => {
    if (!data || data.attempt.status !== 'in_progress' || !data.attempt.expires_at) return;
    const expiresMs = new Date(data.attempt.expires_at).getTime();
    const timer = window.setInterval(() => {
      const serverNow = Date.now() + clockOffsetRef.current;
      const left = Math.max(0, expiresMs - serverNow);
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        void handleSubmit(true);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [data, handleSubmit]);

  function updateAnswer(questionId: number, patch: Partial<LocalAnswer>) {
    if (!data || data.attempt.status !== 'in_progress') return;
    const prev = answersRef.current[questionId] || { selectedOption: null, essayText: '' };
    const nextVal: LocalAnswer = { ...prev, ...patch };
    setAnswers((cur) => ({ ...cur, [questionId]: nextVal }));
    pendingRef.current.set(questionId, nextVal);
    setSaveState('saving');

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushAnswers(data.attempt.id);
    }, 600);
  }

  if (loading) {
    return <LoadingState label="Menyiapkan lembar kuis..." />;
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <ErrorState
          message={error || 'Data kuis tidak tersedia.'}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  const isFinished = data.attempt.status !== 'in_progress';
  const totalQuestions = data.questions.length;
  const currentQuestion = data.questions[currentIdx] || data.questions[0];

  const isAnswered = (q: RunnerQuestion) => {
    const a = answers[q.id];
    if (!a) return false;
    return q.type === 'mcq' ? Boolean(a.selectedOption) : a.essayText.trim().length > 0;
  };

  const answeredCount = data.questions.filter(isAnswered).length;
  const unansweredCount = totalQuestions - answeredCount;

  // Timer badge styling
  const isCritical = remainingMs !== null && remainingMs <= 30_000;
  const isWarning = remainingMs !== null && !isCritical && remainingMs <= 120_000;

  if (isFinished) {
    return (
      <div className="rf-enter mx-auto max-w-3xl space-y-6">
        <div
          className="rf-surface p-6 text-center space-y-3"
          style={{ borderColor: 'var(--teal-border)' }}
        >
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--teal-tint)', color: 'var(--teal)' }}
          >
            <IconCheck size={24} />
          </div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--navy)' }}>
            Kuis Selesai Dikumpulkan
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {data.quiz.title}
          </p>

          {data.resultsReleased ? (
            <div className="pt-2 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--teal)' }}>
                {data.attempt.needs_manual_grading === 1
                  ? 'Skor Sementara (Esai Menunggu Nilai Guru)'
                  : 'Nilai Akhir'}
              </p>
              <p className="font-mono-data text-4xl font-bold" style={{ color: 'var(--navy)' }}>
                {data.attempt.total_score ?? 0}
                <span className="text-lg font-medium text-slate-500"> / 100</span>
              </p>
              <p className="font-mono-data text-xs text-slate-600">
                Poin: {data.attempt.earned_points ?? 0} / {data.attempt.max_points ?? 0}
              </p>
            </div>
          ) : (
            <p className="mx-auto max-w-md text-sm text-slate-700">
              Nilai dan pembahasan akan ditampilkan setelah waktu tutup kuis berakhir.
            </p>
          )}

          <div className="pt-4">
            <Link
              to={`/kelas/${data.quiz.class_id}?tab=kuis`}
              className="rf-btn rf-btn-primary"
            >
              Kembali ke Kelas
            </Link>
          </div>
        </div>

        {data.resultsReleased && (
          <div className="space-y-3">
            <h2 className="text-base font-bold" style={{ color: 'var(--navy)' }}>
              Ulasan Jawaban
            </h2>
            {data.questions.map((q) => (
              <article key={q.id} className="rf-surface p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-data text-xs font-bold text-slate-700">
                    Soal #{q.number}
                  </span>
                  {q.type === 'mcq' ? (
                    <span
                      className={
                        q.is_correct === 1 ? 'rf-badge rf-badge-hadir' : 'rf-badge rf-badge-alpha'
                      }
                    >
                      {q.is_correct === 1 ? 'Benar' : 'Salah'} ({q.points_awarded ?? 0}/{q.points})
                    </span>
                  ) : (
                    <span className="rf-badge rf-badge-neutral font-mono-data">
                      {q.points_awarded !== null && q.points_awarded !== undefined
                        ? `${q.points_awarded}/${q.points} poin`
                        : 'Menunggu nilai'}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm font-medium text-slate-900">{q.prompt}</p>
                {q.type === 'mcq' ? (
                  <p className="text-xs text-slate-600">
                    Jawaban Anda: <strong className="font-mono-data">{q.selected_option || '-'}</strong> · Kunci:{' '}
                    <strong className="font-mono-data">{q.correct_option}</strong>
                  </p>
                ) : (
                  <p className="rounded bg-slate-50 p-2.5 text-xs text-slate-700 whitespace-pre-wrap">
                    {q.essay_text || '(kosong)'}
                  </p>
                )}
                {q.explanation && (
                  <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                    Pembahasan: {q.explanation}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rf-enter mx-auto max-w-5xl space-y-5">
      {/* Top Distraction-Free Header */}
      <header className="rf-surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <Link
            to={`/kelas/${data.quiz.class_id}?tab=kuis`}
            className="text-xs font-semibold hover:underline"
            style={{ color: 'var(--teal)' }}
          >
            {data.class?.name || 'Kembali ke Kelas'}
          </Link>
          <h1 className="truncate text-lg font-bold" style={{ color: 'var(--navy)' }}>
            {data.quiz.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium" aria-live="polite" style={{ color: 'var(--text-secondary)' }}>
            {saveState === 'saving'
              ? 'Menyimpan...'
              : saveState === 'saved'
                ? 'Tersimpan'
                : saveState === 'error'
                  ? 'Gagal simpan otomatis'
                  : `${answeredCount}/${totalQuestions} dijawab`}
          </span>

          {remainingMs !== null && (
            <span
              className="font-mono-data rounded-lg border px-3 py-1.5 text-sm font-bold"
              style={
                isCritical
                  ? {
                      backgroundColor: 'var(--red-bg)',
                      borderColor: 'var(--red-border)',
                      color: 'var(--red-text)',
                    }
                  : isWarning
                    ? {
                        backgroundColor: 'var(--amber-bg)',
                        borderColor: 'var(--amber-border)',
                        color: 'var(--amber-text)',
                      }
                    : {
                        backgroundColor: 'var(--teal-tint)',
                        borderColor: 'var(--teal-border)',
                        color: 'var(--teal)',
                      }
              }
            >
              {formatRemaining(remainingMs)}
            </span>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmSubmitOpen(true)}
            className="rf-btn rf-btn-primary rf-btn-sm"
          >
            {submitting ? 'Mengumpulkan...' : 'Selesai & Kumpul'}
          </button>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Question Card */}
        <section className="rf-surface space-y-5 p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-default)' }}>
            <span className="font-mono-data text-sm font-bold" style={{ color: 'var(--navy)' }}>
              Soal {currentQuestion.number} dari {totalQuestions}
            </span>
            <span className="rf-badge rf-badge-neutral font-mono-data">
              {currentQuestion.type === 'mcq' ? 'Pilihan Ganda' : 'Esai'} · {currentQuestion.points} poin
            </span>
          </div>

          <p className="whitespace-pre-wrap text-base font-medium leading-relaxed text-slate-900">
            {currentQuestion.prompt}
          </p>

          {currentQuestion.image_path && (
            <img
              src={getAuthenticatedFileUrl(currentQuestion.image_path)}
              alt={currentQuestion.image_name || `Gambar soal ${currentQuestion.number}`}
              className="max-h-72 rounded-lg border border-slate-200 object-contain"
            />
          )}

          {currentQuestion.type === 'mcq' ? (
            <div className="space-y-2.5" role="radiogroup" aria-label={`Opsi soal ${currentQuestion.number}`}>
              {currentQuestion.options.map((opt) => {
                const selected = answers[currentQuestion.id]?.selectedOption === opt.key;
                return (
                  <label
                    key={opt.key}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors"
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--teal-tint)',
                            borderColor: 'var(--teal)',
                          }
                        : {
                            borderColor: 'var(--border-default)',
                          }
                    }
                  >
                    <input
                      type="radio"
                      name={`q-${currentQuestion.id}`}
                      checked={selected}
                      onChange={() => updateAnswer(currentQuestion.id, { selectedOption: opt.key })}
                      className="mt-1 h-4 w-4 shrink-0"
                    />
                    <span className="font-mono-data text-sm font-bold" style={{ color: 'var(--navy)' }}>
                      {opt.key}.
                    </span>
                    <span className="flex-1 text-sm text-slate-900">{opt.text}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <div>
              <label
                htmlFor={`essay-${currentQuestion.id}`}
                className="mb-1.5 block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Tulis jawaban Anda
              </label>
              <textarea
                id={`essay-${currentQuestion.id}`}
                rows={7}
                value={answers[currentQuestion.id]?.essayText || ''}
                onChange={(e) =>
                  updateAnswer(currentQuestion.id, { essayText: e.target.value })
                }
                placeholder="Ketik jawaban uraian lengkap di sini..."
                className="w-full"
              />
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--border-default)' }}>
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="rf-btn rf-btn-secondary rf-btn-sm"
            >
              <IconChevronLeft size={16} />
              <span>Sebelumnya</span>
            </button>

            {currentIdx < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(totalQuestions - 1, i + 1))}
                className="rf-btn rf-btn-navy rf-btn-sm"
              >
                <span>Berikutnya</span>
                <IconChevronRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(true)}
                className="rf-btn rf-btn-primary rf-btn-sm"
              >
                Kumpulkan Kuis
              </button>
            )}
          </div>
        </section>

        {/* Question Palette */}
        <aside className="rf-surface h-fit space-y-3 p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold" style={{ color: 'var(--navy)' }}>
              Navigasi Soal
            </h2>
            <span className="font-mono-data text-xs" style={{ color: 'var(--text-secondary)' }}>
              {answeredCount}/{totalQuestions}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {data.questions.map((q, idx) => {
              const active = idx === currentIdx;
              const answered = isAnswered(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Buka soal ${q.number}${answered ? ' (sudah dijawab)' : ''}`}
                  className="font-mono-data flex h-10 w-full items-center justify-center rounded-lg border text-sm font-bold transition-transform hover:-translate-y-0.5"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--navy)',
                          borderColor: 'var(--navy)',
                          color: '#ffffff',
                        }
                      : answered
                        ? {
                            backgroundColor: 'var(--teal-tint)',
                            borderColor: 'var(--teal-border)',
                            color: 'var(--teal)',
                          }
                        : {
                            borderColor: 'var(--border-default)',
                            color: 'var(--text-secondary)',
                          }
                  }
                >
                  {q.number}
                </button>
              );
            })}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Jawaban tersimpan otomatis. Kuis otomatis terkirim saat waktu habis.
          </p>
        </aside>
      </div>

      <ConfirmModal
        open={confirmSubmitOpen}
        title="Kumpulkan Kuis Sekarang?"
        description={
          unansweredCount > 0
            ? `Masih ada ${unansweredCount} soal belum dijawab. Yakin ingin mengumpulkan sekarang?`
            : 'Seluruh soal sudah dijawab. Setelah dikumpulkan, jawaban tidak dapat diubah lagi.'
        }
        confirmLabel="Ya, Kumpulkan"
        busy={submitting}
        onCancel={() => setConfirmSubmitOpen(false)}
        onConfirm={() => void handleSubmit(false)}
      />
    </div>
  );
}
